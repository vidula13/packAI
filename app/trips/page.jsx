import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Link from 'next/link'
import TripCard from '@/components/TripCard'
import LogoutButton from '@/components/LogoutButton'

export const metadata = { title: 'My Trips — PackAI' }

export default async function TripsPage() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')

  // Fetch all trips for this user, newest first
  const { data: trips } = await supabase
    .from('trips')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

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
        <span style={{
          fontFamily: "'Playfair Display', serif",
          fontSize: '1.25rem',
          fontWeight: 600,
          color: 'var(--clay)'
        }}>✦ PackAI</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <span style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
            {user.email}
          </span>
          <LogoutButton />
        </div>
      </nav>

      <div style={{ maxWidth: '700px', margin: '0 auto', padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem' }}>
          <div>
            <h1 style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', marginBottom: '0.25rem' }}>
              My Trips
            </h1>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              Plan your outfits before you pack
            </p>
          </div>
          <Link href="/trip/new" style={{
            padding: '0.65rem 1.25rem',
            background: 'var(--clay)',
            color: 'white',
            borderRadius: '10px',
            textDecoration: 'none',
            fontSize: '0.875rem',
            fontWeight: 500,
            fontFamily: "'DM Sans', sans-serif",
            whiteSpace: 'nowrap'
          }}>
            + New trip
          </Link>
        </div>

        {/* ── Trip Cards ── */}
        {trips?.length === 0 ? (
          <div style={{
            textAlign: 'center',
            padding: '4rem 2rem',
            border: '1.5px dashed var(--sand-dark)',
            borderRadius: '16px',
            background: 'var(--white)'
          }}>
            <p style={{ fontSize: '2rem', marginBottom: '1rem' }}>✈️</p>
            <p style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.25rem', marginBottom: '0.5rem' }}>
              No trips yet
            </p>
            <p style={{ color: 'var(--ink-muted)', fontSize: '0.9rem' }}>
              Hit <strong style={{ color: 'var(--clay)' }}>+ New trip</strong> above to get started
            </p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            {trips.map(trip => <TripCard key={trip.id} trip={trip} />)}
          </div>
        )}
      </div>
    </main>
  )
}