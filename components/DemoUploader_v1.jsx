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

const FORMALITY_STYLES = {
  'casual':       { bg: '#EDF7ED', color: '#4A7C59' },
  'smart-casual': { bg: '#FFF8ED', color: '#A67850' },
  'formal':       { bg: '#EEF2FF', color: '#4F46E5' },
}

function resolveColor(name) {
  const COLOR_MAP = {
    'white': '#FFFFFF', 'black': '#1A1A1A', 'navy': '#001F5B',
    'blue': '#3182CE', 'light blue': '#ADD8E6', 'red': '#E53E3E',
    'pink': '#FFC0CB', 'green': '#38A169', 'yellow': '#FFD700',
    'grey': '#718096', 'gray': '#718096', 'beige': '#F5F0DC',
    'brown': '#8B4513', 'orange': '#FF7F00', 'purple': '#805AD5',
    'cream': '#FFFDD0', 'tan': '#D2B48C', 'burgundy': '#800020',
    'teal': '#008080', 'coral': '#FF6B6B', 'khaki': '#C3B091',
  }
  const key = name.toLowerCase().trim()
  return COLOR_MAP[key] || COLOR_MAP[key.replace(/\s+/g, '')] || '#D4C4B0'
}

function isLightColor(hex) {
  const clean = hex.replace('#', '')
  if (clean.length < 6) return true
  const r = parseInt(clean.slice(0,2), 16)
  const g = parseInt(clean.slice(2,4), 16)
  const b = parseInt(clean.slice(4,6), 16)
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.55
}

// Result card showing tagged clothing item
function DemoResultCard({ item }) {
  const fStyle = FORMALITY_STYLES[item.formality] || FORMALITY_STYLES['casual']
  return (
    <div className="result-card">
      <div className="result-photo-wrap">
        <img src={item.photo_url} alt={item.clothing_type} className="result-photo" />
      </div>
      <div className="result-body">
        <h3 className="result-type">{item.clothing_type || 'Unknown item'}</h3>

        {item.colors?.length > 0 && (
          <div className="result-colors">
            {item.colors.map(color => {
              const resolved = resolveColor(color)
              const light = isLightColor(resolved)
              return (
                <span key={color} className="color-chip" style={{
                  background: resolved,
                  color: light ? '#3a3530' : '#ffffff',
                  border: light ? '1px solid rgba(0,0,0,0.12)' : '1px solid transparent',
                }}>
                  {color}
                </span>
              )
            })}
          </div>
        )}

        <span className="formality-badge" style={{ background: fStyle.bg, color: fStyle.color }}>
          {item.formality}
        </span>

        {item.suitable_activities?.length > 0 && (
          <div className="result-activities">
            {item.suitable_activities.map(a => (
              <span key={a} className="activity-chip">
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
          background: var(--white);
          border: 1px solid var(--sand-dark);
          border-radius: 12px;
          overflow: hidden;
          text-align: left;
          animation: fadeUp 0.3s ease;
        }
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(8px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .result-photo-wrap {
          width: 100px;
          flex-shrink: 0;
        }
        .result-photo {
          width: 100%;
          height: 130px;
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
          font-family: 'Playfair Display', serif;
          font-size: 1rem;
          font-weight: 600;
          color: var(--ink);
          text-transform: capitalize;
          margin: 0;
        }
        .result-colors {
          display: flex;
          flex-wrap: wrap;
          gap: 0.3rem;
        }
        .color-chip {
          font-size: 0.7rem;
          padding: 0.15rem 0.5rem;
          border-radius: 999px;
          text-transform: capitalize;
          font-weight: 500;
        }
        .formality-badge {
          font-size: 0.7rem;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
          font-weight: 500;
          align-self: flex-start;
          text-transform: capitalize;
        }
        .result-activities {
          display: flex;
          flex-wrap: wrap;
          gap: 0.25rem;
        }
        .activity-chip {
          font-size: 0.7rem;
          background: var(--sand-dark);
          color: var(--ink);
          padding: 0.15rem 0.4rem;
          border-radius: 6px;
          text-transform: capitalize;
        }
        .result-desc {
          font-size: 0.75rem;
          color: var(--ink-muted);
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

export default function DemoUploader() {
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const [showCTA, setShowCTA] = useState(false)
  const fileInputRef = useRef(null)
  const usedCount = results.length

  async function processFile(file) {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError('Please upload a JPEG, PNG or WEBP image.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be under 10MB.')
      return
    }
    if (usedCount >= DEMO_LIMIT) return

    setLoading(true)
    setError(null)

    try {
      // Convert to base64 client-side — we send data directly, no storage needed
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
        setError(data.message || 'Something went wrong. Please try again.')
        if (response.status === 429) setShowCTA(true)
        return
      }

      setResults(prev => [data, ...prev])

      // Show CTA after first successful result
      if (results.length === 0) setShowCTA(true)

    } catch {
      setError('Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files[0]
    if (file) processFile(file)
  }, [usedCount, results.length])

  const handleDragOver = useCallback((e) => { e.preventDefault() }, [])
  const handleDragEnter = useCallback(() => setIsDragging(true), [])
  const handleDragLeave = useCallback((e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setIsDragging(false)
  }, [])

  const remaining = DEMO_LIMIT - usedCount
  const limitReached = usedCount >= DEMO_LIMIT

  return (
    <div className="demo-wrap">

      {/* Drop zone */}
      {!limitReached && (
        <div
          className={`drop-zone ${isDragging ? 'dragging' : ''} ${loading ? 'loading' : ''}`}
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
            <div className="loading-state">
              <div className="spinner" />
              <p>Analysing with AI…</p>
            </div>
          ) : (
            <div className="idle-state">
              <span className="drop-icon">{isDragging ? '✦' : '↑'}</span>
              <p className="drop-primary">Drop a clothing photo here</p>
              <p className="drop-secondary">
                or <span style={{ color: 'var(--clay)', textDecoration: 'underline' }}>browse files</span>
              </p>
              {remaining < DEMO_LIMIT && (
                <p className="drop-remaining">{remaining} free analyse{remaining !== 1 ? 's' : ''} left</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="error-msg">⚠ {error}</div>
      )}

      {/* Results */}
      {results.length > 0 && (
        <div className="results-list">
          {results.map((item, i) => (
            <DemoResultCard key={i} item={item} />
          ))}
        </div>
      )}

      {/* CTA — appears after first result or limit reached */}
      {showCTA && (
        <div className="cta-box">
          <div className="cta-content">
            <span className="cta-icon">✦</span>
            <div>
              <p className="cta-title">
                {limitReached ? 'Want to analyse more clothes?' : 'Like what you see?'}
              </p>
              <p className="cta-sub">
                Create a free account to upload your full wardrobe, plan trips day by day, and get AI outfit recommendations with weather forecasts.
              </p>
            </div>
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
          width: 100%;
        }

        /* Drop zone */
        .drop-zone {
          border: 1.5px dashed var(--clay);
          border-radius: 16px;
          padding: 2.5rem 2rem;
          cursor: pointer;
          background: var(--white);
          transition: all 0.2s ease;
          position: relative;
          overflow: hidden;
        }
        .drop-zone::before {
          content: '';
          position: absolute;
          inset: 0;
          background: radial-gradient(ellipse at center, rgba(196,149,106,0.06) 0%, transparent 70%);
          pointer-events: none;
        }
        .drop-zone:hover, .drop-zone.dragging {
          border-color: var(--clay-dark);
          border-style: solid;
          background: var(--sand-dark);
        }
        .drop-zone.loading {
          cursor: default;
          opacity: 0.8;
        }

        .idle-state, .loading-state {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.4rem;
          position: relative;
          z-index: 1;
        }
        .drop-icon {
          font-size: 1.75rem;
          color: var(--clay);
          margin-bottom: 0.25rem;
        }
        .drop-primary {
          font-family: 'Playfair Display', serif;
          font-size: 1.1rem;
          color: var(--ink);
        }
        .drop-secondary {
          font-size: 0.85rem;
          color: var(--ink-muted);
        }
        .drop-remaining {
          font-size: 0.75rem;
          color: var(--clay);
          font-weight: 500;
          margin-top: 0.25rem;
        }

        .loading-state {
          gap: 0.75rem;
        }
        .loading-state p {
          font-size: 0.9rem;
          color: var(--ink-muted);
        }

        /* Spinner */
        .spinner {
          width: 28px; height: 28px;
          border: 2.5px solid var(--sand-dark);
          border-top-color: var(--clay);
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        /* Error */
        .error-msg {
          padding: 0.6rem 0.875rem;
          background: #FEF2F2;
          border: 1px solid #FECACA;
          border-radius: 8px;
          font-size: 0.82rem;
          color: var(--error);
          text-align: left;
        }

        /* Results */
        .results-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
        }

        /* CTA box */
        .cta-box {
          background: var(--white);
          border: 1.5px solid var(--clay);
          border-radius: 14px;
          padding: 1.25rem;
          display: flex;
          flex-direction: column;
          gap: 1rem;
          text-align: left;
          animation: fadeUp 0.4s ease;
        }
        .cta-content {
          display: flex;
          gap: 0.875rem;
          align-items: flex-start;
        }
        .cta-icon {
          font-size: 1.25rem;
          color: var(--clay);
          flex-shrink: 0;
          margin-top: 0.1rem;
        }
        .cta-title {
          font-family: 'Playfair Display', serif;
          font-size: 1rem;
          font-weight: 600;
          color: var(--ink);
          margin-bottom: 0.3rem;
        }
        .cta-sub {
          font-size: 0.82rem;
          color: var(--ink-muted);
          line-height: 1.5;
        }
        .cta-btn {
          display: block;
          padding: 0.7rem;
          background: var(--clay);
          color: white;
          border-radius: 10px;
          text-decoration: none;
          font-size: 0.9rem;
          font-weight: 500;
          font-family: "'DM Sans', sans-serif";
          text-align: center;
          transition: background 0.15s;
        }
        .cta-btn:hover { background: var(--clay-dark); }

        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}