import { tagClothing as claudeTag } from './providers/claude'
import { tagClothing as openaiTag } from './providers/openai'
import { tagClothing as geminiTag } from './providers/gemini'
import { tagClothing as groqTag } from './providers/groq'

// Provider chain — tried in order, left to right.
// To change priority, just reorder this array.
// To disable a provider, remove it from the array.
const PROVIDERS = [
  // { name: 'claude', fn: claudeTag },
  { name: 'openai', fn: openaiTag },
  { name: 'gemini', fn: geminiTag },
  { name: 'groq', fn: groqTag },
]

// HTTP status codes that indicate we should try the next provider.
// These are transient errors — a different provider might succeed.
const RETRYABLE_STATUS_CODES = [
  429,  // Rate limited — the main reason we built this
  529,  // Anthropic-specific "overloaded"
  503,  // Service unavailable
  502,  // Bad gateway
]

// Error message patterns that indicate rate limiting or overload
// (some SDKs throw errors with messages instead of HTTP status codes)
const RETRYABLE_PATTERNS = [
  /rate.?limit/i,
  /too many requests/i,
  /overloaded/i,
  /quota/i,
  /capacity/i,
  /unavailable/i,
]

function isRetryable(error) {
  // Check HTTP status code if available
  const status = error.status || error.statusCode || error.code
  if (RETRYABLE_STATUS_CODES.includes(status)) return true

  // Check error message
  const message = error.message || ''
  if (RETRYABLE_PATTERNS.some(pattern => pattern.test(message))) return true

  return false
}

// The main export — wraps all providers in a fallback chain.
// Callers just call tagClothingWithFallback() and get a result.
// They never need to know which provider succeeded.
//
// Returns: { result, provider } where provider is the name of who succeeded
// Throws: if ALL providers fail (with details of each failure)
export async function tagClothingWithFallback(base64Image, mediaType) {
  const errors = []

  for (const provider of PROVIDERS) {
    try {
      console.log(`[AI] Trying provider: ${provider.name}`)
      const result = await provider.fn(base64Image, mediaType)

      // Success — log which provider won and return
      console.log(`[AI] Success with provider: ${provider.name}`)
      return { result, provider: provider.name }

    } catch (error) {
      // NOT_CLOTHING errors should not trigger fallback —
      // all providers would give the same answer.
      // Fail immediately and let the API route handle it.
      if (error.code === 'NOT_CLOTHING') throw error

      const shouldFallback = isRetryable(error)
      console.warn(
        `[AI] Provider ${provider.name} failed:`,
        error.message,
        shouldFallback ? '→ trying next provider' : '→ non-retryable, stopping'
      )

      errors.push({ provider: provider.name, error: error.message })

      // Non-retryable errors (auth failures, bad requests, etc.)
      // won't be fixed by trying a different provider — stop immediately.
      // Example: if your Claude API key is wrong, trying GPT won't help
      // with the Claude failure, but GPT itself might still work.
      // So we only stop early for truly fatal errors like invalid image format.
      if (!shouldFallback) {
        // Still try next provider — but log it as non-retryable
        // Only hard-stop for errors that indicate bad input data
        const isBadInput = /invalid.*(image|input|request)/i.test(error.message)
        if (isBadInput) break
      }
    }
  }

  // All providers failed — throw a detailed error for debugging
  const errorSummary = errors.map(e => `${e.provider}: ${e.error}`).join(' | ')
  const finalError = new Error(`All AI providers failed. ${errorSummary}`)
  finalError.providers = errors
  throw finalError
}