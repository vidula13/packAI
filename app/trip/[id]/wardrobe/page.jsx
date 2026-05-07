import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import WardrobeUploader from '@/components/WardrobeUploader'
import WeatherFetcher from '@/components/WeatherFetcher'
import WeatherStrip from '@/components/WeatherStrip'
import GeneratePlanButton from '@/components/GeneratePlanButton'
import Link from 'next/link'

export default async function TripWardrobePage({ params }) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')

  const { id } = await params

  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (tripError || !trip) redirect('/trips')

  const start = new Date(trip.start_date + 'T00:00:00')
  const end = new Date(trip.end_date + 'T00:00:00')
  const days = Math.round((end - start) / (1000 * 60 * 60 * 24)) + 1

  return (
    <main style={{ minHeight: '100vh', background: 'var(--sand)' }}>
      <nav style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '1.25rem 2rem',
        borderBottom: '1px solid var(--sand-dark)',
        background: 'var(--white)'
      }}>
        <Link href="/trips" style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: '1.25rem',
          fontWeight: 600,
          color: 'var(--clay)',
          textDecoration: 'none'
        }}>
          ✦ PackAI
        </Link>
        <Link href="/trips" style={{ fontSize: '0.85rem', color: 'var(--ink-muted)', textDecoration: 'none' }}>
          ← My trips
        </Link>
      </nav>

      {/* Trip header */}
      <div style={{ maxWidth: '900px', margin: '0 auto', padding: '2rem 2rem 0' }}>
        <div style={{
          background: 'var(--white)',
          border: '1px solid var(--sand-dark)',
          borderRadius: '12px',
          padding: '1.25rem 1.5rem',
          marginBottom: '0.5rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <div>
            <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.4rem', marginBottom: '0.2rem' }}>
              {trip.destination}
            </h2>
            <p style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
              {start.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} –{' '}
              {end.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })}
              {' · '}{days} days · {trip.trip_type}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <Link
              href={`/trip/${trip.id}/edit`}
              style={{
                padding: '0.6rem 1rem',
                background: 'transparent',
                color: 'var(--ink-muted)',
                border: '1px solid var(--sand-dark)',
                borderRadius: '10px',
                textDecoration: 'none',
                fontSize: '0.875rem',
                fontFamily: "'DM Sans', sans-serif",
                whiteSpace: 'nowrap'
              }}
            >
              Edit trip
            </Link>

            <GeneratePlanButton tripId={trip.id} hasPlan={trip.outfit_plan?.length > 0} />
          </div>
        </div>

        <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', paddingLeft: '0.25rem' }}>
          Upload the clothes you're considering packing. Then generate your outfit plan.
        </p>
      </div>

      {/* Weather strip */}
      {trip.weather?.length > 0 && <WeatherStrip weather={trip.weather} />}

      <WardrobeUploader userId={user.id} tripId={trip.id} />

      {/* Silently fetches weather in the background on first visit */}
      <WeatherFetcher tripId={trip.id} hasWeather={trip.weather?.length > 0} />
    </main>
  )
}