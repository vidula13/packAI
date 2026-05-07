import OpenAI from 'openai'
import { SYSTEM_PROMPT, validateAndSanitise } from '../shared'

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

export async function tagClothing(base64Image, mediaType) {
  // OpenAI vision expects a data URL format: "data:image/jpeg;base64,<data>"
  const dataUrl = `data:${mediaType};base64,${base64Image}`

  const response = await client.chat.completions.create({
    model: 'gpt-4o',           // gpt-4o has the best vision capabilities
    max_tokens: 1024,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          { type: 'image_url', image_url: { url: dataUrl, detail: 'low' } },
          // detail: 'low' is cheaper and faster — sufficient for clothing analysis
          // 'high' would be needed for reading fine text or detailed diagrams
          { type: 'text', text: 'Analyse this clothing item and return the JSON object. JSON only, no other text.' }
        ]
      }
    ]
  })

  const raw = response.choices[0].message.content.trim()
  return validateAndSanitise(raw)
}