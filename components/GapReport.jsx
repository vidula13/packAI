'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

const SEVERITY = {
  high:   { color: '#B91C1C', bg: '#FEF2F2', dot: '#EF4444', label: 'High'   },
  medium: { color: '#C05621', bg: '#FFF8ED', dot: '#F97316', label: 'Medium' },
  low:    { color: '#166534', bg: '#F0FDF4', dot: '#22C55E', label: 'Low'    },
}

function scoreColor(score) {
  if (score >= 8) return '#4A7C59'
  if (score >= 6) return '#A67850'
  return '#B91C1C'
}

// Single collapsible gap row
function GapRow({ gap }) {
  const [expanded, setExpanded] = useState(false)
  const s = SEVERITY[gap.severity] || SEVERITY.medium

  return (
    <div
      className="gap-row"
      style={{ borderLeft: `3px solid ${s.dot}` }}
    >
      {/* Collapsed — single line */}
      <div
        className="gap-summary"
        onClick={() => setExpanded(e => !e)}
      >
        <span className="gap-dot" style={{ background: s.dot }} />
        <span className="gap-severity" style={{ color: s.color }}>{s.label}</span>
        <span className="gap-title">{gap.title}</span>
        <div className="gap-right">
          {gap.affects_days?.length > 0 && (
            <span className="days-hint">
              {gap.affects_days.map(d => `Day ${d}`).join(', ')}
            </span>
          )}
          <span className="gap-chevron">{expanded ? '‹' : '›'}</span>
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="gap-detail" style={{ background: s.bg }}>
          <p className="gap-desc">{gap.description}</p>
          <div className="gap-suggestion">
            <span style={{ color: s.color, fontWeight: 700 }}>→</span>
            <span>{gap.suggestion}</span>
          </div>
        </div>
      )}

      <style jsx>{`
        .gap-row {
          background: var(--white);
          border-radius: 0 8px 8px 0;
          overflow: hidden;
          cursor: pointer;
        }
        .gap-row:hover { background: var(--sand); }

        .gap-summary {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          padding: 0.75rem 1rem;
        }
        .gap-dot {
          width: 8px; height: 8px;
          border-radius: 50%;
          flex-shrink: 0;
        }
        .gap-severity {
          font-size: 0.72rem;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          min-width: 46px;
          flex-shrink: 0;
        }
        .gap-title {
          font-size: 0.88rem;
          font-weight: 500;
          color: var(--ink);
          flex: 1;
        }
        .gap-right {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          flex-shrink: 0;
        }
        .days-hint {
          font-size: 0.72rem;
          color: var(--ink-muted);
        }
        .gap-chevron {
          font-size: 1rem;
          color: var(--ink-muted);
          font-weight: 300;
        }

        .gap-detail {
          padding: 0.75rem 1rem 0.875rem 2.2rem;
          border-top: 1px solid rgba(0,0,0,0.06);
        }
        .gap-desc {
          font-size: 0.82rem;
          color: var(--ink);
          line-height: 1.5;
          margin-bottom: 0.5rem;
        }
        .gap-suggestion {
          display: flex;
          gap: 0.4rem;
          font-size: 0.85rem;
          font-weight: 500;
          color: var(--ink);
          align-items: flex-start;
        }
      `}</style>
    </div>
  )
}

export default function GapReport({ tripId, existingAnalysis }) {
  const [analysis, setAnalysis] = useState(existingAnalysis || null)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const router = useRouter()

  async function handleAnalyse() {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/analyse-gaps', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tripId })
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Failed. Please try again.'); return }
      setAnalysis(data.analysis)
      router.refresh()
    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="wrap">

      {/* Header */}
      <div className="header">
        <div>
          <h2 className="title">Gap Analysis</h2>
          <p className="subtitle">
            {analysis ? 'What to pack before you go' : 'Find out what\'s missing'}
          </p>
        </div>
        <button className="btn" onClick={handleAnalyse} disabled={loading}>
          {loading ? (
            <><span className="spinner" /> Analysing…</>
          ) : analysis ? '↻ Re-analyse' : '✦ Analyse gaps'}
        </button>
      </div>

      {error && <div className="error">{error}</div>}

      {analysis && (
        <div className="body">

          {/* Score + well covered — compact single row */}
          <div className="score-row">
            <div className="score-pill" style={{ borderColor: scoreColor(analysis.packing_score) }}>
              <span className="score-num" style={{ color: scoreColor(analysis.packing_score) }}>
                {analysis.packing_score}
              </span>
              <span className="score-label">/10</span>
            </div>
            <p className="score-note">{analysis.score_note}</p>
          </div>

          {analysis.well_covered && (
            <div className="well-covered">
              <span>✓</span>
              <p>{analysis.well_covered}</p>
            </div>
          )}

          {/* Gap rows */}
          {analysis.gaps?.length > 0 ? (
            <div className="gaps-section">
              <p className="section-label">What to add</p>
              <div className="gaps-list">
                {analysis.gaps.map((gap, i) => (
                  <GapRow key={i} gap={gap} />
                ))}
              </div>
            </div>
          ) : (
            <div className="no-gaps">🎉 Your wardrobe fully covers this trip!</div>
          )}

          {/* Rewear tips — collapsed by default */}
          {analysis.rewear_opportunities?.length > 0 && (
            <RewearSection tips={analysis.rewear_opportunities} />
          )}

        </div>
      )}

      <style jsx>{`
        .wrap {
          background: var(--white);
          border: 1px solid var(--sand-dark);
          border-radius: 14px;
          overflow: hidden;
          margin-top: 1.5rem;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 1rem 1.25rem;
          background: var(--sand);
          border-bottom: 1px solid var(--sand-dark);
          gap: 1rem;
          flex-wrap: wrap;
        }
        .title {
          font-family: 'Playfair Display', serif;
          font-size: 1.1rem;
          color: var(--ink);
          margin-bottom: 0.1rem;
        }
        .subtitle { font-size: 0.8rem; color: var(--ink-muted); }
        .btn {
          padding: 0.5rem 1rem;
          background: var(--clay);
          color: white;
          border: none;
          border-radius: 8px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.85rem;
          font-weight: 500;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 0.4rem;
          white-space: nowrap;
          transition: background 0.15s;
        }
        .btn:hover:not(:disabled) { background: var(--clay-dark); }
        .btn:disabled { opacity: 0.7; cursor: not-allowed; }

        .error {
          margin: 0.75rem 1.25rem 0;
          padding: 0.5rem 0.75rem;
          background: #FEF2F2;
          border: 1px solid #FECACA;
          border-radius: 6px;
          font-size: 0.82rem;
          color: var(--error);
        }

        .body {
          padding: 1.25rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        /* Score row */
        .score-row {
          display: flex;
          align-items: center;
          gap: 1rem;
        }
        .score-pill {
          display: flex;
          align-items: baseline;
          gap: 1px;
          border: 2.5px solid;
          border-radius: 999px;
          padding: 0.25rem 0.75rem;
          flex-shrink: 0;
        }
        .score-num {
          font-family: 'Playfair Display', serif;
          font-size: 1.2rem;
          font-weight: 600;
          line-height: 1;
        }
        .score-label {
          font-size: 0.7rem;
          color: var(--ink-muted);
          margin-bottom: 2px;
        }
        .score-note {
          font-size: 0.85rem;
          color: var(--ink);
          line-height: 1.4;
        }

        /* Well covered */
        .well-covered {
          display: flex;
          gap: 0.5rem;
          font-size: 0.85rem;
          color: #166534;
          background: #F0FDF4;
          border: 1px solid #BBF7D0;
          border-radius: 8px;
          padding: 0.6rem 0.875rem;
          align-items: flex-start;
        }
        .well-covered span { font-weight: 700; flex-shrink: 0; }

        /* Section */
        .section-label {
          font-size: 0.7rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--ink-muted);
          font-weight: 500;
          margin-bottom: 0.5rem;
        }
        .gaps-list { display: flex; flex-direction: column; gap: 0.4rem; }

        .no-gaps {
          text-align: center;
          padding: 1.5rem;
          font-size: 0.9rem;
          color: var(--ink-muted);
        }

        /* Spinner */
        .spinner {
          display: inline-block;
          width: 13px; height: 13px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: white;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  )
}

// Rewear section — collapsed by default since it's secondary info
function RewearSection({ tips }) {
  const [open, setOpen] = useState(false)
  return (
    <div>
      <button
        onClick={() => setOpen(o => !o)}
        style={{
          background: 'none', border: 'none',
          fontSize: '0.75rem', color: 'var(--success)',
          cursor: 'pointer', fontFamily: "'DM Sans', sans-serif",
          fontWeight: 500, padding: 0,
          display: 'flex', alignItems: 'center', gap: '0.3rem',
        }}
      >
        ↩ {open ? 'Hide' : 'Show'} rewear tips ({tips.length})
      </button>
      {open && (
        <div style={{ marginTop: '0.6rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          {tips.map((tip, i) => (
            <div key={i} style={{
              display: 'flex', gap: '0.5rem', alignItems: 'flex-start',
              padding: '0.5rem 0.75rem', background: 'var(--sand)',
              borderRadius: '6px', fontSize: '0.82rem', color: 'var(--ink)',
              lineHeight: 1.5,
            }}>
              <span style={{ color: 'var(--success)', flexShrink: 0 }}>↩</span>
              {tip}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}