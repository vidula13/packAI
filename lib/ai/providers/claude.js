import Anthropic from '@anthropic-ai/sdk'
import { SYSTEM_PROMPT, validateAndSanitise } from '../shared'

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function tagClothing(base64Image, mediaType) {
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    messages: [{
      role: 'user',
      content: [
        {
          type: 'image',
          source: { type: 'base64', media_type: mediaType, data: base64Image }
        },
        {
          type: 'text',
          text: 'Analyse this clothing item and return the JSON object. JSON only, no other text.'
        }
      ]
    }]
  })

  const raw = message.content[0].text.trim()
  return validateAndSanitise(raw)
}