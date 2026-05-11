import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import DemoUploader from '@/components/DemoUploader'

export const metadata = {
  title: 'PackAI — AI Travel Wardrobe Planner',
  description: 'Upload your clothes, get a day-by-day outfit plan for your trip. AI-powered, weather-aware.',
}

export default async function HomePage() {
  // Logged in users go straight to their trips
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user) redirect('/trips')

  return (
    <main style={{ minHeight: '100vh', background: 'var(--sand)' }}>

      {/* ── Nav ── */}
      <nav style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.25rem 2rem',
        background: 'var(--white)',
        borderBottom: '1px solid var(--sand-dark)',
      }}>
        <span style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: '1.25rem',
          fontWeight: 600,
          color: 'var(--clay)',
        }}>
          ✦ PackAI
        </span>
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <Link href="/login" style={{
            fontSize: '0.875rem',
            color: 'var(--ink-muted)',
            textDecoration: 'none',
          }}>
            Sign in
          </Link>
          <Link href="/login" style={{
            padding: '0.5rem 1.1rem',
            background: 'var(--clay)',
            color: 'white',
            borderRadius: '8px',
            textDecoration: 'none',
            fontSize: '0.875rem',
            fontWeight: 500,
            fontFamily: "'DM Sans', sans-serif",
          }}>
            Get started free
          </Link>
        </div>
      </nav>

      {/* ── Hero ── */}
      <div style={{
        maxWidth: '680px',
        margin: '0 auto',
        padding: '4rem 2rem 2rem',
        textAlign: 'center',
      }}>
        <div style={{
          display: 'inline-block',
          padding: '0.3rem 0.875rem',
          background: 'var(--sand-dark)',
          borderRadius: '999px',
          fontSize: '0.78rem',
          color: 'var(--clay-dark)',
          fontWeight: 500,
          marginBottom: '1.5rem',
          letterSpacing: '0.03em',
        }}>
          No account needed to try
        </div>

        <h1 style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: 'clamp(2rem, 5vw, 3rem)',
          fontWeight: 600,
          color: 'var(--ink)',
          lineHeight: 1.15,
          marginBottom: '1rem',
        }}>
          Pack smarter.<br />
          <span style={{ color: 'var(--clay)', fontStyle: 'italic' }}>Never overpack again.</span>
        </h1>

        <p style={{
          fontSize: '1rem',
          color: 'var(--ink-muted)',
          lineHeight: 1.7,
          maxWidth: '480px',
          margin: '0 auto 2.5rem',
        }}>
          Upload photos of your clothes. Tell us where you're going.
          Get a day-by-day outfit plan with weather forecasts and gap analysis — all AI-powered.
        </p>

        {/* ── Live Demo ── */}
        <DemoUploader />
      </div>

      {/* ── How it works ── */}
      <div style={{
        maxWidth: '680px',
        margin: '0 auto',
        padding: '3rem 2rem',
      }}>
        <p style={{
          textAlign: 'center',
          fontSize: '0.72rem',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
          color: 'var(--ink-muted)',
          fontWeight: 500,
          marginBottom: '2rem',
        }}>
          How it works
        </p>

        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '1.5rem',
        }}>
          {[
            { step: '01', icon: '📸', title: 'Upload your clothes', desc: 'Photo each item you\'re considering. AI tags them instantly.' },
            { step: '02', icon: '✈️', title: 'Create your trip', desc: 'Add destination, dates, and planned activities.' },
            { step: '03', icon: '✦', title: 'Get your plan', desc: 'Day-by-day outfits, weather-matched and gap-analysed.' },
          ].map(item => (
            <div key={item.step} style={{
              background: 'var(--white)',
              border: '1px solid var(--sand-dark)',
              borderRadius: '12px',
              padding: '1.5rem',
              textAlign: 'left',
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '0.875rem',
              }}>
                <span style={{ fontSize: '1.5rem' }}>{item.icon}</span>
                <span style={{
                  fontSize: '0.68rem',
                  color: 'var(--clay)',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                }}>
                  {item.step}
                </span>
              </div>
              <p style={{
                fontFamily: "'Playfair Display', serif",
                fontSize: '0.95rem',
                fontWeight: 600,
                color: 'var(--ink)',
                marginBottom: '0.4rem',
              }}>
                {item.title}
              </p>
              <p style={{
                fontSize: '0.82rem',
                color: 'var(--ink-muted)',
                lineHeight: 1.5,
              }}>
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* ── Footer CTA ── */}
      <div style={{
        textAlign: 'center',
        padding: '2rem 2rem 4rem',
      }}>
        <Link href="/login" style={{
          display: 'inline-block',
          padding: '0.875rem 2rem',
          background: 'var(--clay)',
          color: 'white',
          borderRadius: '12px',
          textDecoration: 'none',
          fontSize: '0.95rem',
          fontWeight: 500,
          fontFamily: "'DM Sans', sans-serif",
        }}>
          Start planning your trip →
        </Link>
        <p style={{
          marginTop: '0.75rem',
          fontSize: '0.78rem',
          color: 'var(--ink-muted)',
        }}>
          Free to use · No credit card required
        </p>
      </div>

    </main>
  )
}