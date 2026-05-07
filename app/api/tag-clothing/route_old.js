import Anthropic from '@anthropic-ai/sdk'
import { createClient } from '@/lib/supabase/server'
import { GoogleGenAI } from "@google/genai";

// Initialise Anthropic client once at module level.
// Why not inside the handler? Because each request would create a new instance,
// wasting memory and skipping connection reuse. Module-level is the standard pattern.

// const ai = new Anthropic({
//   apiKey: process.env.ANTHROPIC_API_KEY
// })

const ai = new GoogleGenAI({ apiKey: "GEMINI_API_KEY" });

// The JSON schema we want Claude to fill in for every clothing item.
// Defining it as a constant here serves two purposes:
// 1. We can inject it into the prompt so Claude knows exactly what to return
// 2. We can use it to validate Claude's response before saving to DB
const CLOTHING_SCHEMA = {
  clothing_type: "string — e.g. 'dress', 'shirt', 't-shirt', 'shorts', 'trousers', 'swimwear', 'shoes', 'sandals', 'jacket', 'cardigan'",
  colors: "array of strings — e.g. ['navy', 'white'] — be specific, not just 'blue'",
  formality: "one of exactly: 'casual', 'smart-casual', 'formal'",
  suitable_weather: "array — include all that apply from: ['hot', 'warm', 'mild', 'cool', 'rainy']",
  suitable_activities: "array — include all that apply from: ['beach', 'pool', 'dinner', 'sightseeing', 'hiking', 'shopping', 'snorkelling', 'nightlife']",
  can_rewear: "boolean — true if this item is versatile enough to wear in multiple different outfits",
  ai_description: "1-2 sentence plain English description of the item and how it might work in a travel wardrobe"
}

// The system prompt defines Claude's role and output contract.
// We keep it strict about JSON — no markdown, no explanation, just data.
// Why so strict? Because we're programmatically parsing the response.
// Any extra text like "Here is the analysis:" breaks JSON.parse().
const SYSTEM_PROMPT = `You are a fashion analyst specialising in travel wardrobes.
You will be given a photo of a single clothing item or accessory.
Analyse it and return ONLY a valid JSON object matching this schema exactly:

${JSON.stringify(CLOTHING_SCHEMA, null, 2)}

Rules:
- Return ONLY the JSON object. No markdown, no backticks, no explanation text.
- Be specific about colors — "cobalt blue" not just "blue"
- For clothing_type, use singular lowercase nouns
- If the image doesn't show clothing (e.g. it's a person's face or a room), return { "error": "not_clothing" }
- If the image is unclear or too dark, still make your best assessment`

export async function POST(request) {
  try {
    // ─── 1. Parse and validate the request body ──────────────────────────────
    const body = await request.json()
    const { photoUrl, filePath, userId, tripId } = body

    if (!photoUrl || !filePath || !userId) {
      return Response.json(
        { message: 'Missing required fields: photoUrl, filePath, userId' },
        { status: 400 }
      )
    }

    // ─── 2. Verify the user is authenticated ─────────────────────────────────
    // IMPORTANT: Never trust userId from the request body alone.
    // A malicious user could send someone else's userId and save data under
    // their account. Always verify the session server-side and use THAT userId.
    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()

    if (authError || !user) {
      return Response.json({ message: 'Unauthorised' }, { status: 401 })
    }

    // Use the verified server-side userId, not the one from the request
    const verifiedUserId = user.id

    // ─── 3. Fetch the image and convert to base64 ─────────────────────────────
    // Why base64 instead of passing the URL directly to Claude?
    // Claude CAN accept image URLs, but:
    // - It makes an outbound request to fetch the image (slower, can fail)
    // - Supabase storage URLs can have auth issues depending on bucket settings
    // - Base64 is reliable: the image data travels with the request
    //
    // The tradeoff is slightly larger request payload, but for clothing photos
    // (typically 200KB-2MB) this is negligible.
    const imageResponse = await fetch(photoUrl)
    if (!imageResponse.ok) {
      return Response.json(
        { message: 'Could not fetch uploaded image' },
        { status: 422 }
      )
    }

    const imageBuffer = await imageResponse.arrayBuffer()
    const base64Image = Buffer.from(imageBuffer).toString('base64')

    // Detect media type from the response headers
    // Fall back to jpeg if content-type is missing (common with some storage providers)
    const contentType = imageResponse.headers.get('content-type') || 'image/jpeg'
    // Ensure it's a supported type — Claude Vision supports jpeg, png, gif, webp
    const mediaType = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'].includes(contentType)
      ? contentType
      : 'image/jpeg'

    // ─── 4. Call Claude Vision ────────────────────────────────────────────────
    // We use claude-sonnet-4-20250514 specifically because:
    // - It has strong vision capabilities for clothing analysis
    // - It's significantly cheaper than Opus for this structured extraction task
    // - Haiku is too small — it tends to miss subtle details like fabric type
    //   and struggles with the strict JSON-only output requirement
    const message = await ai.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024, // Plenty for a JSON response — our schema is ~200 tokens
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: mediaType,
                data: base64Image,
              }
            },
            {
              // The text prompt accompanies the image.
              // Repeating the JSON requirement here reinforces the output format —
              // Claude is less likely to add conversational text when reminded inline.
              type: 'text',
              text: 'Analyse this clothing item and return the JSON object as specified. Remember: JSON only, no other text.'
            }
          ]
        }
      ]
    })

    // ─── 5. Parse Claude's response ───────────────────────────────────────────
    const rawResponse = message.content[0].text.trim()

    let taggedData
    try {
      taggedData = JSON.parse(rawResponse)
    } catch (parseError) {
      // Claude occasionally wraps JSON in markdown backticks despite instructions.
      // This regex strips ```json ... ``` or ``` ... ``` wrappers as a safety net.
      const cleaned = rawResponse.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/,'').trim()
      try {
        taggedData = JSON.parse(cleaned)
      } catch {
        console.error('Claude response was not valid JSON:', rawResponse)
        return Response.json(
          { message: 'AI returned unexpected format. Please try again.' },
          { status: 422 }
        )
      }
    }

    // ─── 6. Handle non-clothing images ───────────────────────────────────────
    if (taggedData.error === 'not_clothing') {
      return Response.json(
        { message: 'This image doesn\'t appear to show a clothing item.' },
        { status: 422 }
      )
    }

    // ─── 7. Sanitise the data before saving ──────────────────────────────────
    // Claude is usually reliable but we defensively sanitise:
    // - Ensure arrays are actually arrays (Claude might return a string accidentally)
    // - Ensure formality is one of our valid values
    // - Trim whitespace from strings
    const validFormalities = ['casual', 'smart-casual', 'formal']
    const sanitised = {
      clothing_type: (taggedData.clothing_type || 'unknown').toLowerCase().trim(),
      colors: Array.isArray(taggedData.colors) ? taggedData.colors : [taggedData.colors].filter(Boolean),
      formality: validFormalities.includes(taggedData.formality) ? taggedData.formality : 'casual',
      suitable_weather: Array.isArray(taggedData.suitable_weather) ? taggedData.suitable_weather : [],
      suitable_activities: Array.isArray(taggedData.suitable_activities) ? taggedData.suitable_activities : [],
      can_rewear: taggedData.can_rewear === true,
      ai_description: (taggedData.ai_description || '').trim(),
    }

    // ─── 8. Save to Supabase ──────────────────────────────────────────────────
    // We use the SERVICE ROLE key here via the server client.
    // Why? Because we need to insert a row on behalf of the user.
    // The anon key + RLS would also work (user is authenticated),
    // but service role gives us cleaner error messages if something goes wrong.
    const { data: savedItem, error: dbError } = await supabase
      .from('clothing_items')
      .insert({
        user_id: verifiedUserId, // always use server-verified userId
        trip_id: tripId || null,
        photo_url: photoUrl,
        photo_path: filePath,
        ...sanitised,
        user_verified: false, // starts unverified, user can correct tags
      })
      .select()  // return the full inserted row (including generated id, created_at)
      .single()  // we inserted one row, expect one row back

    if (dbError) {
      console.error('Supabase insert error:', dbError)
      return Response.json(
        { message: 'Failed to save item. Please try again.' },
        { status: 500 }
      )
    }

    // ─── 9. Return the saved item ─────────────────────────────────────────────
    // We return the full DB row (not just taggedData) because:
    // - It includes the real `id` generated by Postgres (needed for updates/deletes)
    // - It includes `created_at` timestamp
    // - It's the source of truth — what's in the DB is what we show in the UI
    return Response.json(savedItem, { status: 201 })

  } catch (error) {
    // Catch-all for unexpected errors (network failures, Anthropic API down, etc.)
    // We log the full error server-side but return a safe message to the client
    // — never expose raw error messages to users (they can leak implementation details)
    console.error('Tag clothing error:', error)
    return Response.json(
      { message: 'Something went wrong. Please try again.' },
      { status: 500 }
    )
  }
}