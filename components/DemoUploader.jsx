'use client'

import { useState, useRef, useCallback } from 'react'
import Link from 'next/link'

const DEMO_LIMIT = 3
const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const ACTIVITY_EMOJI = {
  beach: '🏖', pool: '🏊', sightseeing: '🗺', dinner: '🍽',
  hiking: '🥾', snorkelling: '🤿', shopping: '🛍',
  nightlife: '🌙', casual: '☀️', travel: '✈️',
}

const FORMALITY_COLORS = {
  'casual':       { bg: 'rgba(74,124,89,0.15)',  color: '#6FCF8A'  },
  'smart-casual': { bg: 'rgba(196,149,106,0.15)', color: '#C4956A' },
  'formal':       { bg: 'rgba(100,130,200,0.15)', color: '#93AAEE'  },
}

function resolveColor(name) {
  const MAP = {
    'white': '#FFFFFF', 'black': '#1A1A1A', 'navy': '#001F5B',
    'blue': '#3182CE', 'light blue': '#ADD8E6', 'red': '#E53E3E',
    'pink': '#FFC0CB', 'green': '#38A169', 'yellow': '#FFD700',
    'grey': '#718096', 'gray': '#718096', 'beige': '#F5F0DC',
    'brown': '#8B4513', 'orange': '#FF7F00', 'purple': '#805AD5',
    'cream': '#FFFDD0', 'tan': '#D2B48C', 'burgundy': '#800020',
    'teal': '#008080', 'coral': '#FF6B6B', 'khaki': '#C3B091',
  }
  const key = name.toLowerCase().trim()
  return MAP[key] || MAP[key.replace(/\s+/g, '')] || '#6B6560'
}

function isLightColor(hex) {
  const c = hex.replace('#', '')
  if (c.length < 6) return true
  const r = parseInt(c.slice(0,2), 16)
  const g = parseInt(c.slice(2,4), 16)
  const b = parseInt(c.slice(4,6), 16)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55
}

function ResultCard({ item }) {
  const fStyle = FORMALITY_COLORS[item.formality] || FORMALITY_COLORS['casual']
  return (
    <div className="result-card">
      <div className="result-img-wrap">
        <img src={item.photo_url} alt={item.clothing_type} className="result-img" />
      </div>
      <div className="result-body">
        <h3 className="result-type">{item.clothing_type || 'Item'}</h3>

        {item.colors?.length > 0 && (
          <div className="result-colors">
            {item.colors.map(c => {
              const hex = resolveColor(c)
              const light = isLightColor(hex)
              return (
                <span key={c} className="color-chip" style={{
                  background: hex,
                  color: light ? '#1A1A1A' : '#FFFFFF',
                  border: `1px solid ${light ? 'rgba(0,0,0,0.15)' : 'transparent'}`,
                }}>
                  {c}
                </span>
              )
            })}
          </div>
        )}

        <span className="formality-tag" style={{ background: fStyle.bg, color: fStyle.color }}>
          {item.formality}
        </span>

        {item.suitable_activities?.length > 0 && (
          <div className="result-acts">
            {item.suitable_activities.slice(0, 4).map(a => (
              <span key={a} className="act-chip">
                {ACTIVITY_EMOJI[a] || '•'} {a}
              </span>
            ))}
          </div>
        )}

        {item.ai_description && (
          <p className="result-desc">{item.ai_description}</p>
        )}
      </div>

      <style jsx>{`
        .result-card {
          display: flex;
          gap: 1rem;
          background: rgba(255,255,255,0.04);
          border: 1px solid rgba(255,255,255,0.08);
          border-radius: 12px;
          overflow: hidden;
          animation: cardIn 0.4s cubic-bezier(0.16,1,0.3,1);
          text-align: left;
        }
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(12px) scale(0.98); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        .result-img-wrap {
          width: 90px;
          flex-shrink: 0;
        }
        .result-img {
          width: 100%;
          height: 120px;
          object-fit: cover;
          display: block;
        }
        .result-body {
          padding: 0.875rem 0.875rem 0.875rem 0;
          display: flex;
          flex-direction: column;
          gap: 0.4rem;
          flex: 1;
        }
        .result-type {
          font-family: 'Cormorant Garamond', serif;
          font-size: 1rem;
          font-weight: 600;
          color: white;
          text-transform: capitalize;
          margin: 0;
        }
        .result-colors {
          display: flex;
          flex-wrap: wrap;
          gap: 0.25rem;
        }
        .color-chip {
          font-size: 0.68rem;
          padding: 0.12rem 0.45rem;
          border-radius: 999px;
          text-transform: capitalize;
          font-weight: 500;
          letter-spacing: 0.01em;
        }
        .formality-tag {
          font-size: 0.68rem;
          padding: 0.15rem 0.5rem;
          border-radius: 999px;
          font-weight: 500;
          text-transform: capitalize;
          align-self: flex-start;
          letter-spacing: 0.02em;
        }
        .result-acts {
          display: flex;
          flex-wrap: wrap;
          gap: 0.25rem;
        }
        .act-chip {
          font-size: 0.68rem;
          background: rgba(255,255,255,0.07);
          color: rgba(255,255,255,0.6);
          padding: 0.12rem 0.4rem;
          border-radius: 5px;
          text-transform: capitalize;
        }
        .result-desc {
          font-size: 0.75rem;
          color: rgba(255,255,255,0.35);
          line-height: 1.4;
          font-style: italic;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </div>
  )
}

export default function DemoUploader({ dark }) {
  const [results, setResults]   = useState([])
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [showCTA, setShowCTA]   = useState(false)
  const fileInputRef = useRef(null)

  const usedCount = results.length
  const limitReached = usedCount >= DEMO_LIMIT

  async function processFile(file) {
    if (!ACCEPTED_TYPES.includes(file.type)) { setError('Please upload JPEG, PNG or WEBP.'); return }
    if (file.size > 10 * 1024 * 1024) { setError('Image must be under 10MB.'); return }
    if (limitReached) return

    setLoading(true)
    setError(null)

    try {
      const base64 = await new Promise((res, rej) => {
        const reader = new FileReader()
        reader.onload = () => res(reader.result.split(',')[1])
        reader.onerror = rej
        reader.readAsDataURL(file)
      })

      const response = await fetch('/api/demo-tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoBase64: base64, mediaType: file.type })
      })

      const data = await response.json()

      if (!response.ok) {
        setError(data.message || 'Something went wrong.')
        if (response.status === 429) setShowCTA(true)
        return
      }

      setResults(prev => [data, ...prev])
      if (results.length === 0) setShowCTA(true)

    } catch { setError('Something went wrong. Please try again.') }
    finally { setLoading(false) }
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }, [usedCount, results.length])

  const handleDragOver  = useCallback(e => e.preventDefault(), [])
  const handleDragEnter = useCallback(() => setIsDragging(true), [])
  const handleDragLeave = useCallback(e => {
    if (!e.currentTarget.contains(e.relatedTarget)) setIsDragging(false)
  }, [])

  return (
    <div className="demo-wrap">

      {/* Drop zone */}
      {!limitReached && (
        <div
          className={`drop-zone ${isDragging ? 'dragging' : ''} ${loading ? 'busy' : ''}`}
          onDrop={handleDrop}
          onDragOver={handleDragOver}
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onClick={() => !loading && fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept={ACCEPTED_TYPES.join(',')}
            onChange={e => e.target.files?.[0] && processFile(e.target.files[0])}
            style={{ display: 'none' }}
          />

          {loading ? (
            <div className="dz-inner">
              <div className="dz-spinner" />
              <p className="dz-primary">Reading your item…</p>
              <p className="dz-hint">Claude is analysing</p>
            </div>
          ) : (
            <div className="dz-inner">
              <div className={`dz-icon ${isDragging ? 'bounce' : ''}`}>
                {isDragging ? '✦' : '↑'}
              </div>
              <p className="dz-primary">
                {isDragging ? 'Release to analyse' : 'Drop a clothing photo'}
              </p>
              <p className="dz-hint">
                or <span className="dz-link">browse files</span> · JPEG PNG WEBP
              </p>
              {usedCount > 0 && (
                <div className="dz-remaining">
                  {DEMO_LIMIT - usedCount} analyse{DEMO_LIMIT - usedCount !== 1 ? 's' : ''} remaining
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {error && <div className="dz-error">⚠ {error}</div>}

      {/* Results */}
      {results.length > 0 && (
        <div className="results">
          {results.map((item, i) => <ResultCard key={i} item={item} />)}
        </div>
      )}

      {/* CTA */}
      {showCTA && (
        <div className="cta-card">
          <div className="cta-text">
            <p className="cta-title">
              {limitReached ? 'Want to analyse more?' : 'Like what you see?'}
            </p>
            <p className="cta-sub">
              Create a free account to build a full wardrobe, plan trips day-by-day,
              and get weather-matched outfit plans.
            </p>
          </div>
          <Link href="/login" className="cta-btn">
            Create free account →
          </Link>
        </div>
      )}

      <style jsx>{`
        .demo-wrap {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }

        .drop-zone {
          border: 1.5px dashed rgba(196,149,106,0.4);
          border-radius: 16px;
          padding: 3rem 2rem;
          cursor: pointer;
          background: rgba(255,255,255,0.02);
          transition: all 0.2s ease;
          position: relative;
          overflow: hidden;
        }
        .drop-zone::before {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse at center,
            rgba(196,149,106,0.05) 0%, transparent 70%);
          pointer-events: none;
        }
        .drop-zone:hover, .drop-zone.dragging {
          border-color: rgba(196,149,106,0.8);
          border-style: solid;
          background: rgba(196,149,106,0.05);
        }
        .drop-zone.busy { cursor: default; pointer-events: none; }

        .dz-inner {
          position: relative;
          z-index: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.5rem;
        }
        .dz-icon {
          font-size: 2rem;
          color: rgba(196,149,106,0.8);
          margin-bottom: 0.25rem;
          transition: transform 0.2s;
        }
        .dz-icon.bounce { animation: iconBounce 0.5s ease infinite alternate; }
        @keyframes iconBounce {
          from { transform: translateY(0); }
          to   { transform: translateY(-8px); }
        }
        .dz-primary {
          font-family: 'Cormorant Garamond', serif;
          font-size: 1.2rem;
          color: rgba(255,255,255,0.8);
          font-weight: 600;
        }
        .dz-hint {
          font-size: 0.82rem;
          color: rgba(255,255,255,0.3);
        }
        .dz-link {
          color: rgba(196,149,106,0.8);
          text-decoration: underline;
          text-underline-offset: 2px;
        }
        .dz-remaining {
          font-size: 0.72rem;
          color: rgba(196,149,106,0.7);
          font-weight: 500;
          letter-spacing: 0.04em;
          margin-top: 0.25rem;
          padding: 0.2rem 0.75rem;
          border: 1px solid rgba(196,149,106,0.2);
          border-radius: 999px;
        }

        /* Spinner */
        .dz-spinner {
          width: 28px; height: 28px;
          border: 2px solid rgba(255,255,255,0.08);
          border-top-color: rgba(196,149,106,0.8);
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
          margin-bottom: 0.5rem;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        .dz-error {
          padding: 0.6rem 0.875rem;
          background: rgba(185,28,28,0.15);
          border: 1px solid rgba(185,28,28,0.3);
          border-radius: 8px;
          font-size: 0.82rem;
          color: #FCA5A5;
        }

        .results {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        /* CTA */
        .cta-card {
          background: rgba(196,149,106,0.08);
          border: 1px solid rgba(196,149,106,0.25);
          border-radius: 14px;
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 1.25rem;
          animation: cardIn 0.4s ease;
          text-align: left;
        }
        @keyframes cardIn {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .cta-title {
          font-family: 'Cormorant Garamond', serif;
          font-size: 1.1rem;
          font-weight: 600;
          color: white;
          margin-bottom: 0.3rem;
        }
        .cta-sub {
          font-size: 0.82rem;
          color: rgba(255,255,255,0.4);
          line-height: 1.5;
        }
        .cta-btn {
          display: block;
          padding: 0.75rem;
          background: var(--clay, #C4956A);
          color: white;
          border-radius: 8px;
          text-decoration: none;
          font-size: 0.9rem;
          font-weight: 500;
          text-align: center;
          transition: all 0.2s;
        }
        .cta-btn:hover {
          background: #A67850;
          transform: translateY(-1px);
        }
      `}</style>
    </div>
  )
}