'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function GeneratePlanButton({ tripId, hasPlan }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const router = useRouter()

  async function handleClick() {
    // If plan already exists — just navigate, no API call
    if (hasPlan) {
      router.push(`/trip/${tripId}/plan`)
      return
    }

    // No plan yet — generate first, then navigate
    setLoading(true)
    setError(null)

    try {
      const res = await fetch('/api/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.message || 'Generation failed. Please try again.')
        return
      }

      router.push(`/trip/${tripId}/plan`)

    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <button
        onClick={handleClick}
        disabled={loading}
        style={{
          padding: '0.6rem 1.25rem',
          background: hasPlan ? 'var(--success)' : 'var(--clay)',
          color: 'white',
          border: 'none',
          borderRadius: '10px',
          fontSize: '0.875rem',
          fontWeight: 500,
          fontFamily: "'DM Sans', sans-serif",
          cursor: loading ? 'not-allowed' : 'pointer',
          opacity: loading ? 0.8 : 1,
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          whiteSpace: 'nowrap',
          transition: 'background 0.15s',
        }}
      >
        {loading ? (
          <>
            <span style={{
              width: '14px', height: '14px',
              border: '2px solid rgba(255,255,255,0.3)',
              borderTopColor: 'white',
              borderRadius: '50%',
              display: 'inline-block',
              animation: 'spin 0.6s linear infinite',
            }} />
            Planning outfits…
          </>
        ) : hasPlan ? '✓ View outfit plan' : '✦ Generate outfit plan'}
      </button>

      {error && (
        <p style={{
          marginTop: '0.5rem',
          fontSize: '0.8rem',
          color: 'var(--error)',
          background: '#FEF2F2',
          padding: '0.4rem 0.7rem',
          borderRadius: '6px',
          border: '1px solid #FECACA',
          maxWidth: '280px',
        }}>
          {error}
        </p>
      )}

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}