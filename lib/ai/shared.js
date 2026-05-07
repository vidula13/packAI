// Shared across all providers so the prompt and output contract
// are identical regardless of which model runs.
// If you tweak the prompt here, all three providers get the update automatically.

export const SYSTEM_PROMPT = `You are a fashion analyst specialising in travel wardrobes.
You will be given a photo of a single clothing item or accessory.
Analyse it and return ONLY a valid JSON object matching this schema exactly:

{
  "clothing_type": "string — e.g. 'dress', 'shirt', 't-shirt', 'shorts', 'trousers', 'swimwear', 'shoes', 'sandals', 'jacket', 'cardigan'",
  "colors": "array of strings — e.g. ['navy', 'white'] — be specific, not just 'blue'",
  "formality": "one of exactly: 'casual', 'smart-casual', 'formal'",
  "suitable_weather": "array — include all that apply from: ['hot', 'warm', 'mild', 'cool', 'rainy']",
  "suitable_activities": "array — include all that apply from: ['beach', 'pool', 'dinner', 'sightseeing', 'hiking', 'shopping', 'snorkelling', 'nightlife']",
  "can_rewear": "boolean — true if this item is versatile enough to wear in multiple different outfits",
  "ai_description": "1-2 sentence plain English description of the item and how it might work in a travel wardrobe"
}

Rules:
- Return ONLY the JSON object. No markdown, no backticks, no explanation text.
- Be specific about colors — 'cobalt blue' not just 'blue'
- For clothing_type, use singular lowercase nouns
- If the image doesn't show clothing, return { "error": "not_clothing" }
- If the image is unclear, still make your best assessment`

// Parses Claude/GPT/Gemini's raw text response into a clean JS object.
// Every provider's response goes through this same function.
export function validateAndSanitise(raw) {
  // Step 1: Parse JSON — strip markdown backticks if present as a safety net
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch {
    const cleaned = raw.replace(/^```(?:json)?\n?/i, '').replace(/\n?```$/, '').trim()
    parsed = JSON.parse(cleaned) // throws if still invalid — caller catches this
  }

  // Step 2: Check for the "not clothing" signal
  if (parsed.error === 'not_clothing') {
    const err = new Error('not_clothing')
    err.code = 'NOT_CLOTHING'
    throw err
  }

  // Step 3: Sanitise — enforce types and valid values
  const validFormalities = ['casual', 'smart-casual', 'formal']

  return {
    clothing_type: (parsed.clothing_type || 'unknown').toLowerCase().trim(),
    colors: Array.isArray(parsed.colors)
      ? parsed.colors
      : [parsed.colors].filter(Boolean),
    formality: validFormalities.includes(parsed.formality)
      ? parsed.formality
      : 'casual',
    suitable_weather: Array.isArray(parsed.suitable_weather)
      ? parsed.suitable_weather
      : [],
    suitable_activities: Array.isArray(parsed.suitable_activities)
      ? parsed.suitable_activities
      : [],
    can_rewear: parsed.can_rewear === true,
    ai_description: (parsed.ai_description || '').trim(),
  }
}