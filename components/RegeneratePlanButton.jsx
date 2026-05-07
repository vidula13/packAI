'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function RegeneratePlanButton({ tripId }) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [showConfirm, setShowConfirm] = useState(false)
  const router = useRouter()

  async function handleRegenerate() {
    setLoading(true)
    setError(null)
    setShowConfirm(false)

    try {
      const res = await fetch('/api/generate-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId })
      })

      const data = await res.json()

      if (!res.ok) {
        setError(data.message || 'Failed. Please try again.')
        return
      }

      // Refresh the server component to show the new plan
      router.refresh()

    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  // Two-step confirm — prevents accidental regeneration
  if (showConfirm) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
        <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          This will replace your current plan.
        </span>
        <button
          onClick={handleRegenerate}
          disabled={loading}
          style={{
            padding: '0.4rem 0.875rem',
            background: 'var(--error)',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '0.82rem',
            fontFamily: "'DM Sans', sans-serif",
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
          }}
        >
          {loading ? (
            <>
              <span style={{
                width: '12px', height: '12px',
                border: '2px solid rgba(255,255,255,0.3)',
                borderTopColor: 'white',
                borderRadius: '50%',
                display: 'inline-block',
                animation: 'spin 0.6s linear infinite',
              }} />
              Regenerating…
            </>
          ) : 'Yes, regenerate'}
        </button>
        <button
          onClick={() => setShowConfirm(false)}
          style={{
            padding: '0.4rem 0.875rem',
            background: 'transparent',
            color: 'var(--ink-muted)',
            border: '1px solid var(--sand-dark)',
            borderRadius: '8px',
            fontSize: '0.82rem',
            fontFamily: "'DM Sans', sans-serif",
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        {error && (
          <p style={{ fontSize: '0.8rem', color: 'var(--error)', width: '100%' }}>{error}</p>
        )}
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    )
  }

  return (
    <button
      onClick={() => setShowConfirm(true)}
      style={{
        padding: '0.4rem 0.875rem',
        background: 'transparent',
        color: 'var(--ink-muted)',
        border: '1px solid var(--sand-dark)',
        borderRadius: '8px',
        fontSize: '0.82rem',
        fontFamily: "'DM Sans', sans-serif",
        cursor: 'pointer',
        transition: 'all 0.15s',
      }}
      onMouseEnter={e => {
        e.target.style.borderColor = 'var(--ink-muted)'
        e.target.style.color = 'var(--ink)'
      }}
      onMouseLeave={e => {
        e.target.style.borderColor = 'var(--sand-dark)'
        e.target.style.color = 'var(--ink-muted)'
      }}
    >
      ↻ Regenerate plan
    </button>
  )
}