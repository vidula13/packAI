'use client'

import { useState } from 'react'
import PlanView from './PlanView'

export default function PlanToggle({ currentPlan, previousPlan, itemsMap, weather }) {
  const [viewing, setViewing] = useState('current')

  const activePlan = viewing === 'current' ? currentPlan : previousPlan

  return (
    <div>
      {/* Toggle — only show if a previous plan exists */}
      {previousPlan?.length > 0 && (
        <div style={{
          display: 'inline-flex',
          background: 'var(--sand-dark)',
          borderRadius: '10px',
          padding: '4px',
          gap: '4px',
          marginBottom: '1.5rem',
        }}>
          {['current', 'previous'].map(v => (
            <button
              key={v}
              onClick={() => setViewing(v)}
              style={{
                padding: '0.4rem 1rem',
                borderRadius: '7px',
                border: 'none',
                background: viewing === v ? 'var(--white)' : 'transparent',
                color: viewing === v ? 'var(--ink)' : 'var(--ink-muted)',
                fontFamily: "'DM Sans', sans-serif",
                fontSize: '0.85rem',
                fontWeight: viewing === v ? 500 : 400,
                cursor: 'pointer',
                boxShadow: viewing === v ? '0 1px 4px rgba(28,25,23,0.08)' : 'none',
                transition: 'all 0.15s',
                textTransform: 'capitalize',
              }}
            >
              {v} plan
            </button>
          ))}
        </div>
      )}

      {/* Stale warning when viewing previous */}
      {viewing === 'previous' && (
        <div style={{
          padding: '0.6rem 1rem',
          background: '#FFF8ED',
          border: '1px solid #F6AD55',
          borderRadius: '8px',
          fontSize: '0.82rem',
          color: '#C05621',
          marginBottom: '1.25rem',
        }}>
          ⚠ You're viewing a previous plan. Switch to Current to see the latest.
        </div>
      )}

      <PlanView
        plan={activePlan}
        itemsMap={itemsMap}
        weather={weather}
      />
    </div>
  )
}