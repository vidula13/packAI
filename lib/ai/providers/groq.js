import Groq from 'groq-sdk'
import { SYSTEM_PROMPT, validateAndSanitise } from '../shared'

const client = new Groq({ apiKey: process.env.GROQ_API_KEY })

// Groq runs open-source models on custom inference hardware.
// It's dramatically faster than Claude/GPT and has a generous free tier.
// We use llava-v1.5-7b — the same LLaVA model you tried locally,
// but running on Groq's hardware instead of your laptop.
const GROQ_MODEL = 'llava-v1.5-7b-4096-preview'

export async function tagClothing(base64Image, mediaType) {
  // Groq follows the OpenAI API format closely —
  // if you've seen the OpenAI provider, this looks familiar.
  // The key difference is the model name and base URL (handled by the SDK).
  const dataUrl = `data:${mediaType};base64,${base64Image}`

  const response = await client.chat.completions.create({
    model: GROQ_MODEL,
    max_tokens: 1024,
    messages: [
      { role: 'system', content: SYSTEM_PROMPT },
      {
        role: 'user',
        content: [
          {
            type: 'image_url',
            image_url: {
              url: dataUrl,
            }
          },
          {
            type: 'text',
            text: 'Analyse this clothing item and return the JSON object. JSON only, no other text.'
          }
        ]
      }
    ]
  })

  const raw = response.choices[0].message.content.trim()
  return validateAndSanitise(raw)
}