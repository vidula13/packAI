import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import TripForm from '@/components/TripForm'
import Link from 'next/link'

export const metadata = { title: 'Edit Trip — PackAI' }

export default async function EditTripPage({ params }) {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')

  const { id } = await params

  // Fetch the trip — RLS ensures user can only edit their own
  const { data: trip, error: tripError } = await supabase
    .from('trips')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (tripError || !trip) redirect('/trips')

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
        <Link href={`/trip/${id}/wardrobe`} style={{
          fontSize: '0.85rem',
          color: 'var(--ink-muted)',
          textDecoration: 'none'
        }}>
          ← Back to wardrobe
        </Link>
      </nav>

      {/* Pass the existing trip data — TripForm will pre-fill and use update instead of insert */}
      <TripForm userId={user.id} existingTrip={trip} />
    </main>
  )
}