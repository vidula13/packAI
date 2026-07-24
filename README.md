# PackAI

**AI-powered wardrobe and packing planner for travel.** Catalog your wardrobe, create a trip, and get an AI-generated packing plan matched to your destination's weather — built from clothes you actually own, with gaps flagged before you leave.

🔗 **Live:** [pack-ai.vercel.app
](https://pack-ai.vercel.app)

[![1784925036940](image/README/1784925036940.png)
](https://pack-ai.vercel.app)

<!-- TODO: add a screenshot or short GIF of the trip/plan view here -->

---

## How it works

1. **Catalog your wardrobe** — upload photos of clothing items; a vision model tags each item with structured attributes (type, color, category).
2. **Create a trip** — set a destination and dates; the app fetches live weather for it.
3. **Generate a plan** — an LLM builds a packing list from your wardrobe, the weather, and trip context, and flags gaps (things you need but don't own).
4. **Iterate** — regenerate or adjust the plan as needed.

## Architecture

- **Frontend:** Next.js 16 (App Router), React 19, Tailwind CSS, and a custom component library built from scratch (no external UI kit).
- **Auth & data:** Supabase (Postgres + Auth).
- **AI:** two independent capabilities — photo tagging (vision) and plan generation (text) — each with its own configurable multi-provider fallback chain across OpenAI, Anthropic Claude, Google Gemini, and Groq. Providers are tried in priority order; retryable failures (rate limits, overload, service unavailable) cascade to the next provider automatically.
- **Rate limiting:** per-user, per-action daily quotas (Supabase-backed) — independent from, and in addition to, provider-level fallback.

```
User → Next.js API route → checkRateLimit() → provider fallback chain → validated result
                                                (OpenAI → Gemini → Groq → Claude, configurable)
```

## Key engineering decisions

**Why a fallback chain instead of a single provider?**
Hit real production failures in the first weeks of building this — provider rate limits (`429`s) and an Anthropic credit-balance exhaustion mid-build. Each AI capability now tries providers in a configurable priority order (a single array — reorder or disable a provider in one line) and cascades only on errors worth retrying. Errors that every provider would reject identically (e.g. an uploaded image that genuinely isn't clothing) fail fast instead of burning through the whole chain.

**Why separate fallback chains for tagging vs. generation, instead of one shared chain?**
Vision tagging and text generation have different latency, cost, and quality tradeoffs per provider, so each capability's provider priority is tuned independently rather than forcing one order for both.

**Why app-level rate limiting on top of provider fallback?**
Provider fallback protects against *provider* failures. Per-user daily quotas protect against *cost* — without them, a single user could exhaust API budget by hammering the most expensive endpoints. The limiter fails open on DB errors, favoring availability over strict enforcement.

**Why a custom component library instead of a UI kit?**
Solo 4-week build with a specific visual direction; a from-scratch library kept the design consistent across every surface without fighting a kit's defaults.

## Tech stack

Next.js 16 · React 19 · Tailwind CSS · Supabase (Postgres + Auth) · OpenAI · Anthropic Claude · Google Gemini · Groq

## Running locally

```bash
git clone https://github.com/vidula13/packAI.git
cd packAI
npm install
```

Add a `.env.local`:

```
OPENAI_API_KEY=
ANTHROPIC_API_KEY=
GEMINI_API_KEY=
GROQ_API_KEY=
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Status

Actively developed. Current focus: retrieval-augmented personalization (wardrobe/trip memory) and an evaluation harness for provider output quality.
