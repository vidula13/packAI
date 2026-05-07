'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'

// This component is invisible — it just triggers the weather fetch in the background.
// Why a separate component instead of doing it in the Server Component?
// The Server Component runs at request time on the server. We want the weather
// fetch to happen client-side AFTER the page loads so it doesn't block rendering.
// The page loads instantly, then weather silently fetches and saves to DB.

export default function WeatherFetcher({ tripId, hasWeather }) {
  const [status, setStatus] = useState(hasWeather ? 'done' : 'idle')
  const router = useRouter()

  useEffect(() => {
    // Skip if weather already exists for this trip
    if (hasWeather) return

    async function fetchWeather() {
      setStatus('fetching')
      try {
        const res = await fetch('/api/fetch-weather', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tripId })
        })
        if (res.ok) {
          setStatus('done')
          // Refresh the Server Component so WeatherStrip appears immediately
          router.refresh()
        } else {
          setStatus('error')
        }
      } catch {
        setStatus('error')
      }
    }

    fetchWeather()
  }, [tripId, hasWeather])

  // Show a subtle status indicator in the corner while fetching
  if (status === 'fetching') {
    return (
      <div style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        background: 'var(--white)',
        border: '1px solid var(--sand-dark)',
        borderRadius: '8px',
        padding: '0.5rem 0.875rem',
        fontSize: '0.8rem',
        color: 'var(--ink-muted)',
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        boxShadow: '0 2px 12px rgba(28,25,23,0.08)',
        zIndex: 50,
      }}>
        <span style={{
          width: '8px', height: '8px', borderRadius: '50%',
          background: 'var(--clay)',
          animation: 'pulse 1.2s ease infinite',
          display: 'inline-block',
          flexShrink: 0,
        }} />
        Fetching weather forecast…
        <style>{`
          @keyframes pulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.4; transform: scale(0.8); }
          }
        `}</style>
      </div>
    )
  }

  if (status === 'done' && !hasWeather) {
    return (
      <div style={{
        position: 'fixed',
        bottom: '1.5rem',
        right: '1.5rem',
        background: '#F0FDF4',
        border: '1px solid #BBF7D0',
        borderRadius: '8px',
        padding: '0.5rem 0.875rem',
        fontSize: '0.8rem',
        color: 'var(--success)',
        boxShadow: '0 2px 12px rgba(28,25,23,0.08)',
        zIndex: 50,
        animation: 'fadeout 0.5s ease 2s forwards',
      }}>
        ✓ Weather forecast loaded
        <style>{`
          @keyframes fadeout {
            to { opacity: 0; pointer-events: none; }
          }
        `}</style>
      </div>
    )
  }

  return null
}