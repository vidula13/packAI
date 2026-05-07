import Anthropic from '@anthropic-ai/sdk'
import OpenAI from 'openai'
import { GoogleGenerativeAI } from '@google/generative-ai'
import Groq from 'groq-sdk'

// ─── Provider implementations ─────────────────────────────────────────────────
// Each takes the same prompt string and returns raw text.
// Text-only — no vision needed for outfit planning.

async function runClaude(prompt) {
  const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
  const message = await client.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }]
  })
  return message.content[0].text.trim()
}

async function runOpenAI(prompt) {
  const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  const response = await client.chat.completions.create({
    model: 'gpt-4o',
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }]
  })
  return response.choices[0].message.content.trim()
}

async function runGemini(prompt) {
  const client = new GoogleGenerativeAI(process.env.GEMINI_API_KEY)
  const model = client.getGenerativeModel({ model: 'gemini-3-flash-preview' })
  const result = await model.generateContent(prompt)
  return result.response.text().trim()
}

async function runGroq(prompt) {
  const client = new Groq({ apiKey: process.env.GROQ_API_KEY })
  const response = await client.chat.completions.create({
    model: 'llama-3.3-70b-versatile', // Groq's best text model — strong at structured JSON output
    max_tokens: 4096,
    messages: [{ role: 'user', content: prompt }]
  })
  return response.choices[0].message.content.trim()
}

// ─── Fallback chain ───────────────────────────────────────────────────────────
const PROVIDERS = [
  // { name: 'claude',  fn: runClaude  },
  // { name: 'openai',  fn: runOpenAI  },
  { name: 'gemini',  fn: runGemini  },
  { name: 'groq',    fn: runGroq    },
]

const RETRYABLE_PATTERNS = [
  /rate.?limit/i,
  /too many requests/i,
  /overloaded/i,
  /quota/i,
  /capacity/i,
  /unavailable/i,
  /credit balance/i,  // Anthropic low credits
  /insufficient/i,
]

function isRetryable(error) {
  const status = error.status || error.statusCode
  if ([429, 529, 503, 502].includes(status)) return true
  const message = error.message || ''
  return RETRYABLE_PATTERNS.some(p => p.test(message))
}

export async function generatePlanWithFallback(prompt) {
  const errors = []

  for (const provider of PROVIDERS) {
    try {
      console.log(`[PlanGen] Trying provider: ${provider.name}`)
      const raw = await provider.fn(prompt)
      console.log(`[PlanGen] Success with: ${provider.name}`)
      return { raw, provider: provider.name }
    } catch (error) {
      console.warn(`[PlanGen] ${provider.name} failed:`, error.message)
      errors.push({ provider: provider.name, error: error.message })
      if (!isRetryable(error)) continue // try next anyway for plan generation
    }
  }

  const summary = errors.map(e => `${e.provider}: ${e.error}`).join(' | ')
  throw new Error(`All providers failed. ${summary}`)
}