import { createClient } from '@/lib/supabase/server'
import { generatePlanWithFallback } from '@/lib/ai/generatePlan'
import { checkRateLimit } from '@/lib/rateLimit'

// ─── Prompt Builder ────────────────────────────────────────────────────────────
function buildGapPrompt(trip, clothingItems, plan) {
  // Collect all gap flags from the plan
  const gapFlags = plan
    .filter(o => o.gap_flag)
    .map(o => `Day ${o.day_number} (${o.activity}): ${o.gap_flag}`)
    .join('\n')

  // Days with no gaps — useful context for the packing score
  const totalOutfits = plan.length
  const outfitsWithGaps = plan.filter(o => o.gap_flag).length
  const coveredOutfits = totalOutfits - outfitsWithGaps

  const wardrobeText = clothingItems.map(item =>
    `${item.clothing_type} | colors: ${item.colors?.join(', ')} | formality: ${item.formality}`
  ).join('\n')

  return `You are a travel stylist reviewing a packing plan and identifying what's missing.

TRIP: ${trip.destination} (${trip.start_date} to ${trip.end_date}, ${trip.trip_type})

CURRENT WARDROBE:
${wardrobeText}

GAPS IDENTIFIED IN THE OUTFIT PLAN:
${gapFlags || 'No gaps identified — wardrobe fully covers the trip.'}

COVERAGE: ${coveredOutfits} of ${totalOutfits} outfits are fully covered.

YOUR TASK:
Analyse the gaps and produce a structured packing gap report.

RULES:
1. Only suggest items that are genuinely missing — never suggest what the user already has
2. Be specific — "a lightweight navy waterproof jacket" not just "a jacket"
3. Prioritise by severity — high means the gap significantly impacts the trip, low means nice to have
4. Where possible, suggest one item that solves multiple gaps (versatile pieces)
5. Keep suggestions realistic for the destination and trip type
6. Calculate a packing score out of 10 based on coverage

OUTPUT FORMAT:
Return ONLY a valid JSON object. No markdown, no backticks, no explanation.

{
  "packing_score": 8,
  "score_note": "1 sentence summary of overall coverage",
  "gaps": [
    {
      "severity": "high | medium | low",
      "title": "short gap title e.g. No rain protection",
      "description": "what's missing and why it matters for this trip",
      "suggestion": "specific item recommendation e.g. a packable waterproof jacket in a neutral color",
      "affects_days": [1, 4, 7]
    }
  ],
  "rewear_opportunities": [
    "1-2 sentences about items in the wardrobe that could be styled more versatilely"
  ],
  "well_covered": "1 sentence about what the wardrobe does well"
}

JSON only.`
}

// ─── Parser ────────────────────────────────────────────────────────────────────
function parseGapResponse(raw) {
  try {
    return JSON.parse(raw)
  } catch {
    const cleaned = raw
      .replace(/^```(?:json)?\n?/i, '')
      .replace(/\n?```$/, '')
      .trim()
    return JSON.parse(cleaned)
  }
}

// ─── Route Handler ─────────────────────────────────────────────────────────────
export async function POST(request) {
  try {
    const { tripId } = await request.json()
    if (!tripId) {
      return Response.json({ message: 'tripId is required' }, { status: 400 })
    }

    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return Response.json({ message: 'Unauthorised' }, { status: 401 })
    }

    const verifiedUserId = user.id
    const rateCheck = await checkRateLimit(verifiedUserId, 'tag-clothing')
    if (!rateCheck.allowed) {
      return Response.json(
        { message: rateCheck.message },
        {
          status: 429,
          headers: {
            'X-RateLimit-Limit':     String(rateCheck.limit),
            'X-RateLimit-Used':      String(rateCheck.used),
            'X-RateLimit-Remaining': '0',
          }
        }
      )
    }

    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .select('*')
      .eq('id', tripId)
      .eq('user_id', user.id)
      .single()

    if (tripError || !trip) {
      return Response.json({ message: 'Trip not found' }, { status: 404 })
    }

    if (!trip.outfit_plan?.length) {
      return Response.json(
        { message: 'Generate an outfit plan first before running gap analysis.' },
        { status: 422 }
      )
    }

    const { data: clothingItems } = await supabase
      .from('clothing_items')
      .select('*')
      .eq('trip_id', tripId)
      .eq('user_id', user.id)

    // ── Run with fallback chain ──
    const prompt = buildGapPrompt(trip, clothingItems || [], trip.outfit_plan)

    let raw
    try {
      const result = await generatePlanWithFallback(prompt)
      raw = result.raw
    } catch (aiError) {
      console.error('Gap analysis AI failed:', aiError)
      return Response.json(
        { message: 'AI analysis failed. Please try again.' },
        { status: 503 }
      )
    }

    // ── Parse ──
    let analysis
    try {
      analysis = parseGapResponse(raw)
    } catch (parseError) {
      console.error('Gap parse error:', parseError)
      return Response.json(
        { message: 'AI returned unexpected format. Please try again.' },
        { status: 422 }
      )
    }

    // ── Save to DB ──
    const { error: saveError } = await supabase
      .from('trips')
      .update({ gap_analysis: analysis })
      .eq('id', tripId)

    if (saveError) {
      console.error('Gap save error:', saveError)
      return Response.json({ message: 'Failed to save analysis' }, { status: 500 })
    }

    return Response.json({ analysis }, { status: 200 })

  } catch (error) {
    console.error('Gap analysis error:', error)
    return Response.json({ message: 'Something went wrong' }, { status: 500 })
  }
}