import { tagClothingWithFallback } from '@/lib/ai/withFallback'

const ipRequests = new Map()

function checkDemoLimit(ip) {
  const now = Date.now()
  const windowMs = 60 * 60 * 1000
  const limit = 3
  const entry = ipRequests.get(ip) || { count: 0, resetAt: now + windowMs }

  if (now > entry.resetAt) {
    entry.count = 0
    entry.resetAt = now + windowMs
  }

  if (entry.count >= limit) {
    return { allowed: false, message: 'Demo limit reached. Create a free account for unlimited access.' }
  }

  entry.count += 1
  ipRequests.set(ip, entry)

  if (ipRequests.size > 1000) {
    for (const [key, val] of ipRequests.entries()) {
      if (now > val.resetAt) ipRequests.delete(key)
    }
  }

  return { allowed: true, remaining: limit - entry.count }
}

export async function POST(request) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || request.headers.get('x-real-ip')
      || 'unknown'

    const limitCheck = checkDemoLimit(ip)
    if (!limitCheck.allowed) {
      return Response.json({ message: limitCheck.message }, { status: 429 })
    }

    const body = await request.json()
    const { photoBase64, mediaType } = body

    if (!photoBase64 || !mediaType) {
      return Response.json({ message: 'Missing image data' }, { status: 400 })
    }

    const validTypes = ['image/jpeg', 'image/png', 'image/webp']
    if (!validTypes.includes(mediaType)) {
      return Response.json({ message: 'Invalid image type' }, { status: 400 })
    }

    // ── Fallback chain — Claude → OpenAI → Gemini → Groq ──
    let result
    try {
      const { result: tagResult } = await tagClothingWithFallback(photoBase64, mediaType)
      result = tagResult
    } catch (err) {
      if (err.code === 'NOT_CLOTHING') {
        return Response.json(
          { message: "This doesn't appear to be a clothing item. Try a photo of a shirt, dress, or shoes." },
          { status: 422 }
        )
      }
      console.error('Demo all providers failed:', err)
      return Response.json(
        { message: 'AI analysis is temporarily unavailable. Please try again shortly.' },
        { status: 503 }
      )
    }

    return Response.json({
      ...result,
      photo_url: `data:${mediaType};base64,${photoBase64}`,
      remaining: limitCheck.remaining,
    }, { status: 200 })

  } catch (error) {
    console.error('Demo tag error:', error)
    return Response.json({ message: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}