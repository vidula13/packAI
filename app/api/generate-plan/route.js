import { createClient } from '@/lib/supabase/server'
import { generatePlanWithFallback } from '@/lib/ai/generatePlan'
import { checkRateLimit } from '@/lib/rateLimit'

function buildPrompt(trip, clothingItems, weather) {
  const wardrobeText = clothingItems.map(item => (
    `ID:${item.id} | ${item.clothing_type} | colors: ${item.colors?.join(', ')} | ` +
    `formality: ${item.formality} | weather: ${item.suitable_weather?.join(', ')} | ` +
    `activities: ${item.suitable_activities?.join(', ')} | can_rewear: ${item.can_rewear}`
  )).join('\n')

  const weatherText = weather.map(d => (
    `${d.date}: ${d.condition}, high ${d.max}°C, low ${d.min}°C, rain ${d.rain}%` +
    `${d.source === 'climate_average' ? ' (historical avg)' : ''}`
  )).join('\n')

  const activitiesByDay = trip.activities.reduce((map, act) => {
    const key = act.date
    if (!map[key]) map[key] = []
    map[key].push(act)
    return map
  }, {})

  const activitiesText = Object.entries(activitiesByDay).map(([date, acts]) => {
    const actList = acts.map(a => a.custom ? `${a.type} (${a.custom})` : a.type).join(', ')
    return `${date}: ${actList}`
  }).join('\n')

  return `You are an expert travel stylist planning a capsule wardrobe for a trip.

TRIP DETAILS:
- Destination: ${trip.destination}
- Dates: ${trip.start_date} to ${trip.end_date}
- Trip type: ${trip.trip_type}

WEATHER FORECAST:
${weatherText}

ACTIVITIES PER DAY:
${activitiesText}

AVAILABLE CLOTHING (use exact IDs in your response):
${wardrobeText}

YOUR TASK:
Create a day-by-day outfit plan. For each activity on each day, assign an outfit from the available clothing.

RULES:
1. Match outfit formality to activity
2. Match clothing to weather
3. Rewear items strategically — never repeat the exact same combination
4. If no perfect match exists, pick the closest and note the gap
5. Travel days — prioritise comfort and practicality
6. Every outfit must use at least 2 items
7. Do not invent items that do not exist in the wardrobe

OUTPUT FORMAT:
Return ONLY a valid JSON array. No markdown, no backticks.

[
  {
    "date": "YYYY-MM-DD",
    "day_number": 1,
    "activity": "activity type",
    "custom_note": null,
    "clothing_item_ids": ["id1", "id2"],
    "styling_note": "how to wear these together",
    "weather_note": "why this works for the weather",
    "rewear_note": null,
    "gap_flag": null
  }
]

JSON only.`
}

function parsePlanResponse(raw) {
  try { return JSON.parse(raw) }
  catch {
    const cleaned = raw.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/, '').trim()
    return JSON.parse(cleaned)
  }
}

function validatePlan(plan, clothingItems) {
  const validIds = new Set(clothingItems.map(item => item.id))
  return plan.map(outfit => ({
    ...outfit,
    clothing_item_ids: (outfit.clothing_item_ids || []).filter(id => validIds.has(id)),
    styling_note: outfit.styling_note || '',
    weather_note: outfit.weather_note || '',
    rewear_note:  outfit.rewear_note  || null,
    gap_flag:     outfit.gap_flag     || null,
    custom_note:  outfit.custom_note  || null,
  }))
}

export async function POST(request) {
  try {
    const { tripId } = await request.json()
    if (!tripId) return Response.json({ message: 'tripId is required' }, { status: 400 })

    const supabase = await createClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) return Response.json({ message: 'Unauthorised' }, { status: 401 })
    
    const verifiedUserId = user.id
 
    // ── Rate limit check ──────────────────────────────────────────────────────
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
      .from('trips').select('*').eq('id', tripId).eq('user_id', user.id).single()

    if (tripError || !trip) return Response.json({ message: 'Trip not found' }, { status: 404 })
    if (!trip.weather?.length) return Response.json({ message: 'Weather data missing.' }, { status: 422 })
    if (!trip.activities?.length) return Response.json({ message: 'No activities found.' }, { status: 422 })

    const { data: clothingItems } = await supabase
      .from('clothing_items').select('*').eq('trip_id', tripId).eq('user_id', user.id)

    if (!clothingItems?.length) return Response.json({ message: 'No clothing items found.' }, { status: 422 })

    let raw, providerUsed
    try {
      const result = await generatePlanWithFallback(buildPrompt(trip, clothingItems, trip.weather))
      raw = result.raw
      providerUsed = result.provider
    } catch {
      return Response.json({ message: 'AI unavailable. Please try again shortly.' }, { status: 503 })
    }

    let plan
    try {
      plan = validatePlan(parsePlanResponse(raw), clothingItems)
    } catch {
      return Response.json({ message: 'Unexpected AI format. Please try again.' }, { status: 422 })
    }

    // Archive current plan before overwriting
    const previousPlan = trip.outfit_plan?.length > 0 ? trip.outfit_plan : null

    const { error: saveError } = await supabase
      .from('trips')
      .update({
        outfit_plan:          plan,
        outfit_plan_previous: previousPlan,
        plan_generated_at:    new Date().toISOString(),
        plan_provider:        providerUsed,
        gap_analysis:         null, // stale after regeneration
      })
      .eq('id', tripId)

    if (saveError) return Response.json({ message: 'Failed to save plan' }, { status: 500 })

    return Response.json({ plan, provider: providerUsed }, { status: 200 })

  } catch (error) {
    console.error('Generate plan error:', error)
    return Response.json({ message: 'Something went wrong' }, { status: 500 })
  }
}