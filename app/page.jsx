import '@/app/homepage.css'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import DemoUploader from '@/components/DemoUploader'

export const metadata = {
  title: 'PackAI — AI Travel Wardrobe Planner',
  description: 'Upload your clothes, get a day-by-day outfit plan for your trip.',
}

export default async function HomePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/trips')

  return (
    <main className="home">

      {/* ── Nav ── */}
      <nav className="nav">
        <span className="nav-logo">✦ PackAI</span>
        <div className="nav-right">
          <Link href="/login" className="nav-link">Sign in</Link>
          <Link href="/login" className="nav-cta">Get started free</Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <section className="hero">
        <div className="hero-grid" aria-hidden="true">
          {Array.from({ length: 24 }).map((_, i) => (
            <div key={i} className="grid-cell" style={{ animationDelay: `${i * 0.15}s` }} />
          ))}
        </div>

        <div className="float-tags" aria-hidden="true">
          {['Smart Casual', '☀️ 31°C', '🏖 Beach', 'Linen Shirt', '🍽 Dinner', '↩ Rewear', '✦ Day 3', '🌧 Rain', 'Formal', '🗺 Sightseeing'].map((tag, i) => (
            <span key={i} className="float-tag" style={{
              top:  `${10 + (i * 8.5) % 75}%`,
              left: `${5  + (i * 13)  % 88}%`,
              animationDelay: `${i * 0.7}s`,
              animationDuration: `${6 + (i % 4)}s`,
            }}>
              {tag}
            </span>
          ))}
        </div>

        <div className="hero-content">
          <div className="hero-eyebrow">
            <span className="eyebrow-dot" />
            No account needed to try
          </div>
          <h1 className="hero-headline">
            <span className="word" style={{ animationDelay: '0s' }}>Pack</span>
            <span className="word accent" style={{ animationDelay: '0.1s' }}>smarter.</span>
            <br />
            <span className="word" style={{ animationDelay: '0.2s' }}>Travel</span>
            <span className="word" style={{ animationDelay: '0.3s' }}>lighter.</span>
          </h1>
          <p className="hero-sub">
            AI reads your wardrobe. Plans outfits for your trips. Flags what's missing.<br />
            Drop a photo below — see it work in seconds.
          </p>
          <div className="hero-scroll">
            <span className="scroll-line" />
            Try the demo
          </div>
        </div>
      </section>

      {/* ── Marquee ── */}
      <div className="marquee-wrap" aria-hidden="true">
        <div className="marquee-track">
          {['Weather-aware', '✦', 'Day-by-day plans', '✦', 'Gap analysis', '✦', 'Outfit rewear', '✦', 'AI-powered', '✦', 'Weather-aware', '✦', 'Day-by-day plans', '✦', 'Gap analysis', '✦', 'Outfit rewear', '✦', 'AI-powered', '✦'].map((item, i) => (
            <span key={i} className="marquee-item">{item}</span>
          ))}
        </div>
      </div>

      {/* ── Demo Section ── */}
      <section className="demo-section">
        <div className="demo-inner">
          <div className="demo-header">
            <span className="demo-label">Live demo</span>
            <h2 className="demo-title">Drop a clothing photo.<br />Watch AI analyse it.</h2>
            <p className="demo-desc">Real AI. Real results. No account needed.</p>
          </div>
          <DemoUploader />
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="steps-section">
        <p className="steps-eyebrow">How it works</p>
        <div className="steps-grid">
          {[
            { n: '01', icon: '✈️', title: 'Create your trip', body: 'Add destination, dates and daily activities. We pull a live weather forecast for every day.' },
            { n: '02', icon: '📸', title: 'Upload your packing candidates', body: "Photo each item you're considering. AI tags type, colour, formality and activity suitability instantly." },
            { n: '03', icon: '✦',  title: 'Get your plan', body: 'Day-by-day outfits matched to weather and activities. Gap analysis tells you what to buy before you go.' },
          ].map(step => (
            <div key={step.n} className="step-card">
              <div className="step-top">
                <span className="step-num">{step.n}</span>
                <span className="step-icon">{step.icon}</span>
              </div>
              <h3 className="step-title">{step.title}</h3>
              <p className="step-body">{step.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Final CTA ── */}
      <section className="final-cta">
        <div className="final-inner">
          <h2 className="final-headline">Your next trip,<br /><em>perfectly packed.</em></h2>
          <Link href="/login" className="final-btn">Start planning free →</Link>
          <p className="final-note">Free to use · No credit card · Takes 2 minutes</p>
        </div>
      </section>

    </main>
  )
}