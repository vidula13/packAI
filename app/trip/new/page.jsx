import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import TripForm from '@/components/TripForm'
import Link from 'next/link'

export const metadata = {
  title: 'New Trip — PackAI',
}

export default async function NewTripPage() {
  const supabase = await createClient()
  const { data: { user }, error } = await supabase.auth.getUser()
  if (error || !user) redirect('/login')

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
        <Link href="/trips" style={{
          fontSize: '0.85rem',
          color: 'var(--ink-muted)',
          textDecoration: 'none'
        }}>
          ← My trips
        </Link>
      </nav>
      <TripForm userId={user.id} />
    </main>
  )
}