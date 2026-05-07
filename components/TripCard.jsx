'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function TripCard({ trip }) {
  const [hovered, setHovered] = useState(false)
  const router = useRouter()

  const start = new Date(trip.start_date + 'T00:00:00')
  const end = new Date(trip.end_date + 'T00:00:00')
  const days = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1
  const isPast = end < new Date()
  const isUpcoming = start > new Date()

  return (
    <div
        onClick={() => router.push(`/trip/${trip.id}/wardrobe`)}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{ cursor: 'pointer',
          background: 'var(--white)',
          border: '1px solid var(--sand-dark)',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          cursor: 'pointer',
          transition: 'box-shadow 0.2s',
          boxShadow: hovered ? '0 4px 20px rgba(28,25,23,0.08)' : 'none',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <h3 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: '1.1rem',
              color: 'var(--ink)',
              fontWeight: 600
            }}>
              {trip.destination}
            </h3>
            <span style={{
              fontSize: '0.7rem',
              padding: '0.15rem 0.5rem',
              borderRadius: '999px',
              background: isPast ? 'var(--sand-dark)' : isUpcoming ? '#EDF7ED' : '#FFF8ED',
              color: isPast ? 'var(--ink-muted)' : isUpcoming ? '#4A7C59' : '#A67850',
              fontWeight: 500,
              textTransform: 'capitalize'
            }}>
              {isPast ? 'Past' : isUpcoming ? 'Upcoming' : 'Active'}
            </span>
          </div>
          <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
            {start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} –{' '}
            {end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
            {' · '}{days} days
            {trip.outfit_plan?.length > 0 && ' · Plan ready ✓'}
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <Link
            href={`/trip/${trip.id}/edit`}
            onClick={e => e.stopPropagation()}
            style={{
              fontSize: '0.78rem',
              color: 'var(--clay)',
              textDecoration: 'underline',
              textUnderlineOffset: '2px',
              fontFamily: "'DM Sans', sans-serif",
            }}
          >
            Edit
          </Link>
          <span style={{ color: 'var(--clay)', fontSize: '1.25rem' }}>→</span>
        </div>
      </div>
  )
}