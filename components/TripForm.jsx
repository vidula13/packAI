'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'

// Popular destinations with their coordinates pre-filled.
// Coordinates are needed for the Open-Meteo weather API.
// Users can also type any destination manually — coords get looked up via
// the free Nominatim geocoding API (OpenStreetMap) in that case.
const POPULAR_DESTINATIONS = [
  { name: 'Cancun, Mexico',        lat: 21.1619, lng: -86.8515 },
  { name: 'Bali, Indonesia',       lat: -8.3405, lng:  115.0920 },
  { name: 'Paris, France',         lat: 48.8566, lng:   2.3522 },
  { name: 'Tokyo, Japan',          lat: 35.6762, lng: 139.6503 },
  { name: 'New York, USA',         lat: 40.7128, lng: -74.0060 },
  { name: 'Barcelona, Spain',      lat: 41.3851, lng:   2.1734 },
  { name: 'Dubai, UAE',            lat: 25.2048, lng:  55.2708 },
  { name: 'London, UK',            lat: 51.5074, lng:  -0.1278 },
  { name: 'Sydney, Australia',     lat: -33.8688, lng: 151.2093 },
  { name: 'Santorini, Greece',     lat: 36.3932, lng:  25.4615 },
]

// Activity types users can assign to trip days
const ACTIVITY_TYPES = [
  { type: 'beach',       emoji: '🏖', label: 'Beach day' },
  { type: 'pool',        emoji: '🏊', label: 'Pool day' },
  { type: 'sightseeing', emoji: '🗺', label: 'Sightseeing' },
  { type: 'dinner',      emoji: '🍽', label: 'Nice dinner' },
  { type: 'hiking',      emoji: '🥾', label: 'Hiking' },
  { type: 'snorkelling', emoji: '🤿', label: 'Snorkelling' },
  { type: 'shopping',    emoji: '🛍', label: 'Shopping' },
  { type: 'nightlife',   emoji: '🌙', label: 'Nightlife' },
  { type: 'casual',      emoji: '☀️', label: 'Casual day' },
  { type: 'travel',      emoji: '✈️', label: 'Travel day' },
]

export default function TripForm({ userId, existingTrip }) {
  const router = useRouter()
  const [step, setStep] = useState(1) // 1 = destination+dates, 2 = activities
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [geocoding, setGeocoding] = useState(false)

  const [form, setForm] = useState({
    destination: existingTrip?.destination || '',
    lat: existingTrip?.destination_lat || null,
    lng: existingTrip?.destination_lng || null,
    start_date: existingTrip?.start_date || '',
    end_date: existingTrip?.end_date || '',
    trip_type: existingTrip?.trip_type || 'leisure',
  })

  // Pre-fill activities from existingTrip if editing.
  // The DB stores activities as a flat array:
  // [{ day: 1, date: '...', type: 'beach' }, { day: 1, date: '...', type: 'dinner' }]
  // We convert back to our map format: { 0: ['beach', 'dinner'] }
  // customText stores free-form activity notes per day
  // e.g. { 0: 'sunset boat cruise', 2: 'cooking class' }
  const [customText, setCustomText] = useState(() => {
    if (!existingTrip?.activities?.length) return {}
    return existingTrip.activities.reduce((map, act) => {
      if (act.custom && act.day) map[act.day - 1] = act.custom
      return map
    }, {})
  })

  const [activities, setActivities] = useState(() => {
    if (!existingTrip?.activities?.length) return {}
    return existingTrip.activities.reduce((map, act) => {
      const idx = act.day - 1 // convert back to 0-indexed
      return {
        ...map,
        [idx]: [...(map[idx] || []), act.type]
      }
    }, {})
  })

  // ─── Destination Selection ──────────────────────────────────────────────────
  function selectDestination(dest) {
    setForm(prev => ({
      ...prev,
      destination: dest.name,
      lat: dest.lat,
      lng: dest.lng,
    }))
  }

  // For custom destinations not in the list, geocode via Nominatim (free OSM API)
  async function geocodeDestination(destinationName) {
    if (!destinationName.trim()) return
    setGeocoding(true)
    try {
      const encoded = encodeURIComponent(destinationName)
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?q=${encoded}&format=json&limit=1`,
        { headers: { 'User-Agent': 'PackAI-TravelWardrobe/1.0' } }
        // Nominatim requires a User-Agent header — they block requests without one
      )
      const data = await res.json()
      if (data.length > 0) {
        setForm(prev => ({
          ...prev,
          lat: parseFloat(data[0].lat),
          lng: parseFloat(data[0].lon),
        }))
      }
    } catch (e) {
      console.error('Geocoding failed:', e)
    } finally {
      setGeocoding(false)
    }
  }

  // ─── Trip Duration ──────────────────────────────────────────────────────────
  // Generate an array of dates between start and end
  // e.g. ["2025-01-15", "2025-01-16", ... "2025-01-24"]
  function getTripDays() {
    if (!form.start_date || !form.end_date) return []
    const days = []
    const start = new Date(form.start_date)
    const end = new Date(form.end_date)
    // Prevent absurd trip lengths
    const maxDays = 30
    let count = 0
    for (let d = new Date(start); d <= end && count < maxDays; d.setDate(d.getDate() + 1)) {
      days.push(new Date(d).toISOString().split('T')[0])
      count++
    }
    return days
  }

  // ─── Step 1 Validation ──────────────────────────────────────────────────────
  function handleStep1Continue() {
    if (!form.destination.trim()) return setError('Please enter a destination')
    if (!form.start_date) return setError('Please select a start date')
    if (!form.end_date) return setError('Please select an end date')
    if (form.start_date >= form.end_date) return setError('End date must be after start date')

    const days = getTripDays()
    if (days.length > 30) return setError('Trip cannot exceed 30 days')

    // If they typed a custom destination not in the list, geocode it now
    if (!form.lat || !form.lng) {
      geocodeDestination(form.destination)
    }

    setError(null)
    setStep(2)
  }

  // ─── Save Trip ──────────────────────────────────────────────────────────────
  async function handleSubmit() {
    setLoading(true)
    setError(null)

    try {
      const supabase = createClient()
      const days = getTripDays()

      // Convert activities map to flat array for storage
      // { 0: ['beach','dinner'], 2: ['sightseeing'] } →
      // [{ day:1, date:'...', type:'beach' }, { day:1, date:'...', type:'dinner' }, ...]
      // Build activities array — include custom text on the first activity of each day
      // so Agent 2 gets the full context without duplication
      const activitiesArray = Object.entries(activities).flatMap(([dayIndex, types]) => {
        const idx = parseInt(dayIndex)
        const custom = customText[idx]?.trim() || null
        const dayTypes = types || []
        // If day has no selected activities but has custom text, add a 'custom' entry
        if (dayTypes.length === 0 && custom) {
          return [{ day: idx + 1, date: days[idx], type: 'casual', custom }]
        }
        return dayTypes.map((type, j) => ({
          day: idx + 1,
          date: days[idx],
          type,
          // Attach custom note only to first activity of the day to avoid repetition
          ...(j === 0 && custom ? { custom } : {})
        }))
      })

      let trip, dbError

      if (existingTrip) {
        // ── Edit mode: update existing trip ──
        // Clear outfit_plan when activities or dates change —
        // the old plan is now stale since the schedule has changed
        const result = await supabase
          .from('trips')
          .update({
            destination: form.destination,
            destination_lat: form.lat,
            destination_lng: form.lng,
            start_date: form.start_date,
            end_date: form.end_date,
            trip_type: form.trip_type,
            activities: activitiesArray,
            outfit_plan: [],           // invalidate old plan
            plan_generated_at: null,
          })
          .eq('id', existingTrip.id)
          .select()
          .single()
        trip = result.data
        dbError = result.error
      } else {
        // ── Create mode: insert new trip ──
        const result = await supabase
          .from('trips')
          .insert({
            user_id: userId,
            destination: form.destination,
            destination_lat: form.lat,
            destination_lng: form.lng,
            start_date: form.start_date,
            end_date: form.end_date,
            trip_type: form.trip_type,
            activities: activitiesArray,
          })
          .select()
          .single()
        trip = result.data
        dbError = result.error
      }

      if (dbError) throw dbError

      router.push(`/trip/${trip.id}/wardrobe`)

    } catch (err) {
      console.error('Trip creation error:', err)
      setError(existingTrip ? 'Failed to save changes. Please try again.' : 'Failed to create trip. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const tripDays = getTripDays()

  return (
    <div className="form-wrap">

      {/* ── Progress ── */}
      <div className="progress">
        <div className={`progress-step ${step >= 1 ? 'active' : ''}`}>
          <span className="step-num">1</span>
          <span className="step-label">Destination</span>
        </div>
        <div className="progress-line" />
        <div className={`progress-step ${step >= 2 ? 'active' : ''}`}>
          <span className="step-num">2</span>
          <span className="step-label">Activities</span>
        </div>
      </div>

      {/* ════════════════════════════════════
          STEP 1 — Destination + Dates
      ════════════════════════════════════ */}
      {step === 1 && (
        <div className="step">
          <h2>{existingTrip ? 'Edit your trip' : 'Where are you headed?'}</h2>
          <p className="step-subtitle">{existingTrip ? 'Update your destination and travel dates' : 'Pick a destination and your travel dates'}</p>

          {/* Popular destinations */}
          <div className="section-label">Popular destinations</div>
          <div className="destinations-grid">
            {POPULAR_DESTINATIONS.map(dest => (
              <button
                key={dest.name}
                className={`dest-btn ${form.destination === dest.name ? 'selected' : ''}`}
                onClick={() => selectDestination(dest)}
                type="button"
              >
                {dest.name}
              </button>
            ))}
          </div>

          {/* Custom destination */}
          <div className="section-label" style={{ marginTop: '1.25rem' }}>
            Or type any destination
          </div>
          <div className="input-wrap">
            <input
              className="input"
              value={form.destination}
              onChange={e => setForm(prev => ({ ...prev, destination: e.target.value, lat: null, lng: null }))}
              onBlur={e => geocodeDestination(e.target.value)}
              placeholder="e.g. Lisbon, Portugal"
            />
            {geocoding && <span className="input-hint">Finding coordinates…</span>}
            {form.lat && !geocoding && (
              <span className="input-hint success">✓ Location found</span>
            )}
          </div>

          {/* Dates */}
          <div className="dates-row">
            <div className="field">
              <label className="field-label">From</label>
              <input
                type="date"
                className="input"
                value={form.start_date}
                min={new Date().toISOString().split('T')[0]}
                onChange={e => setForm(prev => ({ ...prev, start_date: e.target.value }))}
              />
            </div>
            <div className="field">
              <label className="field-label">To</label>
              <input
                type="date"
                className="input"
                value={form.end_date}
                min={form.start_date || new Date().toISOString().split('T')[0]}
                onChange={e => setForm(prev => ({ ...prev, end_date: e.target.value }))}
              />
            </div>
          </div>

          {/* Trip type */}
          <div className="field" style={{ marginTop: '1rem' }}>
            <label className="field-label">Trip type</label>
            <div className="type-row">
              {['leisure', 'business', 'adventure'].map(type => (
                <button
                  key={type}
                  className={`type-btn ${form.trip_type === type ? 'selected' : ''}`}
                  onClick={() => setForm(prev => ({ ...prev, trip_type: type }))}
                  type="button"
                >
                  {type === 'leisure' ? '🌴' : type === 'business' ? '💼' : '🧗'} {type}
                </button>
              ))}
            </div>
          </div>

          {/* Trip duration preview */}
          {tripDays.length > 0 && (
            <div className="duration-badge">
              ✦ {tripDays.length} day{tripDays.length !== 1 ? 's' : ''} in {form.destination || 'your destination'}
            </div>
          )}

          {error && <p className="error">{error}</p>}

          <button
            className="btn-primary"
            onClick={handleStep1Continue}
            type="button"
          >
            Continue to activities →
          </button>
        </div>
      )}

      {/* ════════════════════════════════════
          STEP 2 — Activities per day
      ════════════════════════════════════ */}
      {step === 2 && (
        <div className="step">
          <h2>What's the plan?</h2>
          <p className="step-subtitle">
            Assign an activity to each day — Agent 2 uses this to match the right outfits
          </p>

          <div className="days-list">
            {tripDays.map((date, i) => {
              const dateObj = new Date(date + 'T00:00:00')
              const dayLabel = dateObj.toLocaleDateString('en-US', {
                weekday: 'short', month: 'short', day: 'numeric'
              })
              const selected = Array.isArray(activities[i]) ? activities[i] : []

              return (
                <div key={date} className="day-row">
                  <div className="day-label">
                    <span className="day-num">Day {i + 1}</span>
                    <span className="day-date">{dayLabel}</span>
                  </div>
                  <div className="activity-options">
                    {ACTIVITY_TYPES.map(({ type, emoji, label }) => (
                      <button
                        key={type}
                        className={`activity-btn ${(selected || []).includes(type) ? 'selected' : ''}`}
                        onClick={() => setActivities(prev => {
                          const current = Array.isArray(prev[i]) ? prev[i] : []
                          const already = current.includes(type)
                          return {
                            ...prev,
                            [i]: already
                              ? current.filter(t => t !== type)  // deselect
                              : current.length >= 3
                                ? current                        // soft cap at 3
                                : [...current, type]             // select
                          }
                        })}
                        type="button"
                        title={label}
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                  {selected.length > 0 && (
                    <div className="selected-activities">
                      {selected.map(type => {
                        const act = ACTIVITY_TYPES.find(a => a.type === type)
                        return (
                          <span key={type} className="selected-activity">
                            {act?.emoji} {act?.label}
                          </span>
                        )
                      })}
                    </div>
                  )}

                  {/* Free text field — always visible, optional */}
                  <input
                    className="custom-activity-input"
                    value={customText[i] || ''}
                    onChange={e => setCustomText(prev => ({
                      ...prev,
                      [i]: e.target.value
                    }))}
                    placeholder="Anything specific? e.g. sunset boat cruise"
                  />
                </div>
              )
            })}
          </div>

          <p className="activities-hint">
            {Object.keys(activities).filter(k => activities[k]?.length > 0).length} of {tripDays.length} days planned
            {' · '}
            {Object.values(activities).reduce((sum, arr) => sum + (arr?.length || 0), 0)} activities total
            {Object.keys(activities).filter(k => activities[k]?.length > 0).length < tripDays.length && ' — unplanned days default to casual'}
          </p>

          {error && <p className="error">{error}</p>}

          <div className="step2-actions">
            <button
              className="btn-secondary"
              onClick={() => setStep(1)}
              type="button"
            >
              ← Back
            </button>
            <button
              className="btn-primary"
              onClick={handleSubmit}
              disabled={loading}
              type="button"
            >
              {loading ? (existingTrip ? 'Saving…' : 'Creating trip…') : (existingTrip ? 'Save changes ✦' : 'Create trip ✦')}
            </button>
          </div>
        </div>
      )}

      <style jsx>{`
        .form-wrap {
          max-width: 600px;
          margin: 0 auto;
          padding: 2rem;
        }

        /* ── Progress ── */
        .progress {
          display: flex;
          align-items: center;
          margin-bottom: 2.5rem;
        }
        .progress-step {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          opacity: 0.4;
          transition: opacity 0.2s;
        }
        .progress-step.active { opacity: 1; }
        .step-num {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          background: var(--clay);
          color: white;
          font-size: 0.8rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .step-label {
          font-size: 0.85rem;
          font-weight: 500;
          color: var(--ink);
        }
        .progress-line {
          flex: 1;
          height: 1px;
          background: var(--sand-dark);
          margin: 0 1rem;
        }

        /* ── Step ── */
        .step h2 {
          font-size: 1.75rem;
          color: var(--ink);
          margin-bottom: 0.4rem;
        }
        .step-subtitle {
          color: var(--ink-muted);
          font-size: 0.9rem;
          margin-bottom: 1.75rem;
          line-height: 1.5;
        }
        .section-label {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--ink-muted);
          font-weight: 500;
          margin-bottom: 0.6rem;
        }

        /* ── Destinations ── */
        .destinations-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 0.5rem;
          margin-bottom: 0.5rem;
        }
        .dest-btn {
          padding: 0.4rem 0.875rem;
          border: 1.5px solid var(--sand-dark);
          border-radius: 999px;
          background: var(--white);
          color: var(--ink);
          font-size: 0.82rem;
          cursor: pointer;
          font-family: 'DM Sans', sans-serif;
          transition: all 0.15s;
          white-space: nowrap;
        }
        .dest-btn:hover { border-color: var(--clay); color: var(--clay); }
        .dest-btn.selected {
          background: var(--clay);
          border-color: var(--clay);
          color: white;
        }

        /* ── Input ── */
        .input-wrap { position: relative; margin-bottom: 1.25rem; }
        .input {
          width: 100%;
          padding: 0.7rem 0.875rem;
          border: 1.5px solid var(--sand-dark);
          border-radius: 10px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          background: var(--white);
          color: var(--ink);
          outline: none;
          transition: border-color 0.15s;
        }
        .input:focus { border-color: var(--clay); }
        .input-hint {
          font-size: 0.75rem;
          color: var(--ink-muted);
          margin-top: 0.3rem;
          display: block;
        }
        .input-hint.success { color: var(--success); }

        /* ── Dates ── */
        .dates-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 1rem;
          margin-bottom: 0.5rem;
        }
        .field { display: flex; flex-direction: column; gap: 0.375rem; }
        .field-label {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--ink-muted);
          font-weight: 500;
        }

        /* ── Trip type ── */
        .type-row { display: flex; gap: 0.5rem; }
        .type-btn {
          flex: 1;
          padding: 0.5rem;
          border: 1.5px solid var(--sand-dark);
          border-radius: 8px;
          background: var(--white);
          color: var(--ink);
          font-family: 'DM Sans', sans-serif;
          font-size: 0.82rem;
          cursor: pointer;
          text-transform: capitalize;
          transition: all 0.15s;
        }
        .type-btn:hover { border-color: var(--clay); }
        .type-btn.selected {
          background: var(--clay);
          border-color: var(--clay);
          color: white;
        }

        /* ── Duration Badge ── */
        .duration-badge {
          margin: 1.25rem 0;
          padding: 0.6rem 1rem;
          background: var(--sand-dark);
          border-radius: 8px;
          font-size: 0.875rem;
          color: var(--clay-dark);
          font-weight: 500;
          text-align: center;
        }

        /* ── Days List (Step 2) ── */
        .days-list {
          display: flex;
          flex-direction: column;
          gap: 0.75rem;
          margin-bottom: 1rem;
          max-height: 420px;
          overflow-y: auto;
          padding-right: 0.25rem;
        }
        .day-row {
          background: var(--white);
          border: 1px solid var(--sand-dark);
          border-radius: 10px;
          padding: 0.75rem 1rem;
          display: flex;
          align-items: flex-start;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .day-label {
          display: flex;
          flex-direction: column;
          min-width: 80px;
        }
        .day-num {
          font-weight: 600;
          font-size: 0.85rem;
          color: var(--ink);
        }
        .day-date {
          font-size: 0.75rem;
          color: var(--ink-muted);
        }
        .activity-options {
          display: flex;
          gap: 0.3rem;
          flex-wrap: wrap;
          flex: 1;
        }
        .activity-btn {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 1.5px solid var(--sand-dark);
          background: var(--white);
          cursor: pointer;
          font-size: 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: all 0.15s;
        }
        .activity-btn:hover { border-color: var(--clay); transform: scale(1.1); }
        .activity-btn.selected {
          background: var(--clay);
          border-color: var(--clay);
          transform: scale(1.1);
        }
        .selected-activities {
          display: flex;
          flex-wrap: wrap;
          gap: 0.3rem;
          margin-top: 0.25rem;
          width: 100%;
        }
        .selected-activity {
          font-size: 0.75rem;
          color: var(--clay-dark);
          font-weight: 500;
          background: var(--sand-dark);
          padding: 0.15rem 0.5rem;
          border-radius: 999px;
          white-space: nowrap;
        }
        .custom-activity-input {
          width: 100%;
          margin-top: 0.5rem;
          padding: 0.4rem 0.7rem;
          border: 1px dashed var(--sand-dark);
          border-radius: 8px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.8rem;
          background: var(--sand);
          color: var(--ink);
          outline: none;
          transition: border-color 0.15s;
        }
        .custom-activity-input:focus {
          border-color: var(--clay);
          border-style: solid;
          background: var(--white);
        }
        .custom-activity-input::placeholder {
          color: var(--ink-muted);
          opacity: 0.6;
          font-style: italic;
        }
        .activities-hint {
          font-size: 0.8rem;
          color: var(--ink-muted);
          margin-bottom: 1.5rem;
          text-align: center;
        }

        /* ── Buttons ── */
        .btn-primary {
          width: 100%;
          padding: 0.8rem;
          background: var(--clay);
          color: white;
          border: none;
          border-radius: 10px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.95rem;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.15s;
          margin-top: 1rem;
        }
        .btn-primary:hover:not(:disabled) { background: var(--clay-dark); }
        .btn-primary:disabled { opacity: 0.7; cursor: not-allowed; }
        .step2-actions { display: flex; gap: 0.75rem; margin-top: 1rem; }
        .btn-secondary {
          padding: 0.8rem 1.5rem;
          background: transparent;
          color: var(--ink-muted);
          border: 1.5px solid var(--sand-dark);
          border-radius: 10px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.95rem;
          cursor: pointer;
          transition: all 0.15s;
        }
        .btn-secondary:hover { border-color: var(--ink-muted); }

        /* ── Error ── */
        .error {
          color: var(--error);
          font-size: 0.85rem;
          margin: 0.75rem 0;
          padding: 0.6rem 0.875rem;
          background: #FEF2F2;
          border-radius: 8px;
          border: 1px solid #FECACA;
        }
      `}</style>
    </div>
  )
}