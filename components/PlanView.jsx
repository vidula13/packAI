'use client'

import { useState } from 'react'

const CONDITION_EMOJI = {
  'sunny': '☀️', 'mostly sunny': '🌤', 'partly cloudy': '⛅',
  'overcast': '☁️', 'foggy': '🌫', 'drizzle': '🌦',
  'rainy': '🌧', 'heavy rain': '⛈', 'showers': '🌦', 'stormy': '⛈', 'snowy': '🌨',
}

const ACTIVITY_EMOJI = {
  beach: '🏖', pool: '🏊', sightseeing: '🗺', dinner: '🍽',
  hiking: '🥾', snorkelling: '🤿', shopping: '🛍',
  nightlife: '🌙', casual: '☀️', travel: '✈️',
}

// Single expandable outfit row
function OutfitRow({ outfit, itemsMap, weather }) {
  const [expanded, setExpanded] = useState(false)
  const items = (outfit.clothing_item_ids || []).map(id => itemsMap[id]).filter(Boolean)
  const hasNotes = outfit.styling_note || outfit.weather_note || outfit.rewear_note || outfit.gap_flag

  return (
    <div className={`outfit-row ${outfit.gap_flag ? 'has-gap' : ''} ${expanded ? 'expanded' : ''}`}>

      {/* ── Collapsed row — always visible ── */}
      <div
        className="outfit-summary"
        onClick={() => hasNotes && setExpanded(e => !e)}
        style={{ cursor: hasNotes ? 'pointer' : 'default' }}
      >
        {/* Activity */}
        <div className="activity-label">
          <span className="activity-emoji">{ACTIVITY_EMOJI[outfit.activity] || '•'}</span>
          <span className="activity-name">{outfit.activity}</span>
          {outfit.custom_note && (
            <span className="custom-note">— {outfit.custom_note}</span>
          )}
        </div>

        {/* Photos */}
        <div className="outfit-photos">
          {items.length > 0 ? items.map(item => (
            <img
              key={item.id}
              src={item.photo_url}
              alt={item.clothing_type}
              className="outfit-thumb"
              title={item.clothing_type}
            />
          )) : (
            <span className="no-items">No items assigned</span>
          )}
        </div>

        {/* Right side — gap indicator + expand chevron */}
        <div className="outfit-meta">
          {outfit.gap_flag && (
            <span className="gap-dot" title="Gap flagged">⚠</span>
          )}
          {outfit.rewear_note && (
            <span className="rewear-dot" title="Rewear">↩</span>
          )}
          {hasNotes && (
            <span className="chevron">{expanded ? '‹' : '›'}</span>
          )}
        </div>
      </div>

      {/* ── Expanded detail ── */}
      {expanded && (
        <div className="outfit-detail">
          {outfit.styling_note && (
            <div className="detail-row styling">
              <span className="detail-icon">✦</span>
              <p>{outfit.styling_note}</p>
            </div>
          )}
          {outfit.weather_note && (
            <div className="detail-row weather">
              <span className="detail-icon">
                {CONDITION_EMOJI[weather?.condition] || '🌡'}
              </span>
              <p>{outfit.weather_note}</p>
            </div>
          )}
          {outfit.rewear_note && (
            <div className="detail-row rewear">
              <span className="detail-icon">↩</span>
              <p>{outfit.rewear_note}</p>
            </div>
          )}
          {outfit.gap_flag && (
            <div className="detail-row gap">
              <span className="detail-icon">⚠</span>
              <p>{outfit.gap_flag}</p>
            </div>
          )}
        </div>
      )}

      <style jsx>{`
        .outfit-row {
          border-bottom: 1px solid var(--sand-dark);
          transition: background 0.15s;
        }
        .outfit-row:last-child { border-bottom: none; }
        .outfit-row.has-gap { background: #FFFBF5; }
        .outfit-row.expanded { background: var(--sand); }

        .outfit-summary {
          display: flex;
          align-items: center;
          gap: 0.875rem;
          padding: 0.875rem 1.25rem;
          flex-wrap: wrap;
        }
        .outfit-summary:hover { background: rgba(0,0,0,0.02); }

        .activity-label {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          min-width: 120px;
          flex-shrink: 0;
        }
        .activity-emoji { font-size: 1rem; }
        .activity-name {
          font-size: 0.88rem;
          font-weight: 600;
          color: var(--ink);
          text-transform: capitalize;
        }
        .custom-note {
          font-size: 0.75rem;
          color: var(--ink-muted);
          font-style: italic;
        }

        .outfit-photos {
          display: flex;
          gap: 0.4rem;
          flex: 1;
          flex-wrap: wrap;
        }
        .outfit-thumb {
          width: 52px;
          height: 66px;
          object-fit: cover;
          border-radius: 6px;
          border: 1px solid var(--sand-dark);
        }
        .no-items {
          font-size: 0.78rem;
          color: var(--ink-muted);
          font-style: italic;
        }

        .outfit-meta {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          flex-shrink: 0;
          margin-left: auto;
        }
        .gap-dot {
          font-size: 0.8rem;
          color: #C05621;
        }
        .rewear-dot {
          font-size: 0.8rem;
          color: var(--success);
        }
        .chevron {
          font-size: 1rem;
          color: var(--ink-muted);
          font-weight: 300;
          padding-left: 0.25rem;
        }

        /* Detail section */
        .outfit-detail {
          padding: 0 1.25rem 1rem;
          display: flex;
          flex-direction: column;
          gap: 0.5rem;
          border-top: 1px dashed var(--sand-dark);
          margin-top: 0;
        }
        .detail-row {
          display: flex;
          gap: 0.5rem;
          align-items: flex-start;
          padding-top: 0.5rem;
        }
        .detail-icon {
          flex-shrink: 0;
          font-size: 0.85rem;
          margin-top: 0.1rem;
        }
        .detail-row p {
          font-size: 0.82rem;
          line-height: 1.5;
          color: var(--ink);
        }
        .detail-row.weather p { color: #2B6CB0; }
        .detail-row.rewear p  { color: #166534; }
        .detail-row.gap {
          background: #FEF3C7;
          border-radius: 6px;
          padding: 0.4rem 0.6rem;
          margin-top: 0.1rem;
        }
        .detail-row.gap p { color: #92400E; }
      `}</style>
    </div>
  )
}

export default function PlanView({ plan, itemsMap, weather }) {
  // Group by date
  const byDate = plan.reduce((map, outfit) => {
    if (!map[outfit.date]) map[outfit.date] = []
    map[outfit.date].push(outfit)
    return map
  }, {})

  const weatherByDate = (weather || []).reduce((map, d) => {
    map[d.date] = d
    return map
  }, {})

  const gapCount = plan.filter(o => o.gap_flag).length

  return (
    <div className="plan-wrap">

      {/* Summary bar */}
      <div className="plan-summary">
        <span>{plan.length} outfits · {Object.keys(byDate).length} days</span>
        {gapCount > 0 && (
          <span className="gap-count">⚠ {gapCount} gap{gapCount > 1 ? 's' : ''} — see below</span>
        )}
        <span className="expand-hint">Tap any outfit to see styling notes</span>
      </div>

      {/* Day cards */}
      {Object.entries(byDate).map(([date, outfits]) => {
        const w = weatherByDate[date]
        const dateObj = new Date(date + 'T00:00:00')
        const dayLabel = dateObj.toLocaleDateString('en-US', {
          weekday: 'short', month: 'short', day: 'numeric'
        })
        const dayNum = outfits[0]?.day_number

        return (
          <div key={date} className="day-card">
            <div className="day-header">
              <div className="day-title">
                <span className="day-num">Day {dayNum}</span>
                <span className="day-date">{dayLabel}</span>
              </div>
              {w && (
                <div className="day-weather">
                  {CONDITION_EMOJI[w.condition] || '⛅'}
                  <span>{w.max}°/{w.min}°</span>
                  {w.rain >= 50 && <span className="rain">💧{w.rain}%</span>}
                </div>
              )}
            </div>

            {outfits.map((outfit, i) => (
              <OutfitRow
                key={i}
                outfit={outfit}
                itemsMap={itemsMap}
                weather={w}
              />
            ))}
          </div>
        )
      })}

      <style jsx>{`
        .plan-wrap { display: flex; flex-direction: column; gap: 1rem; }

        .plan-summary {
          display: flex;
          align-items: center;
          gap: 1rem;
          flex-wrap: wrap;
          font-size: 0.82rem;
          color: var(--ink-muted);
          padding: 0 0.25rem;
        }
        .gap-count { color: #C05621; font-weight: 500; }
        .expand-hint { margin-left: auto; font-style: italic; opacity: 0.7; }

        .day-card {
          background: var(--white);
          border: 1px solid var(--sand-dark);
          border-radius: 12px;
          overflow: hidden;
        }
        .day-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.75rem 1.25rem;
          background: var(--sand);
          border-bottom: 1px solid var(--sand-dark);
        }
        .day-title {
          display: flex;
          align-items: center;
          gap: 0.6rem;
        }
        .day-num {
          font-size: 0.72rem;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--clay);
        }
        .day-date {
          font-family: 'Playfair Display', serif;
          font-size: 0.95rem;
          color: var(--ink);
          font-weight: 600;
        }
        .day-weather {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.85rem;
          color: var(--ink);
          font-weight: 500;
        }
        .rain { font-size: 0.75rem; color: #3B82F6; }
      `}</style>
    </div>
  )
}