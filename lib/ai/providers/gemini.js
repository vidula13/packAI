import { GoogleGenerativeAI } from '@google/generative-ai'
import { SYSTEM_PROMPT, validateAndSanitise } from '../shared'

const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)

export async function tagClothing(base64Image, mediaType) {
  // Gemini's API takes images as "inline data" parts
  // alongside text parts in the same content array
  const model = client.getGenerativeModel({
    model: 'gemini-3-flash-preview',  // Flash is fast, cheap, and handles vision well
    systemInstruction: SYSTEM_PROMPT,
  })

  const result = await model.generateContent([
    {
      inlineData: {
        mimeType: mediaType,
        data: base64Image
      }
    },
    'Analyse this clothing item and return the JSON object. JSON only, no other text.'
  ])

  const raw = result.response.text().trim()
  return validateAndSanitise(raw)
}