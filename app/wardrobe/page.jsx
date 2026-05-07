// This is a Server Component — runs on the server, never in the browser.
// It fetches the current user session server-side before rendering anything.
// Why server-side? Because reading auth from cookies on the server is faster
// and more secure than a client-side useEffect that causes a loading flash.

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import WardrobeUploader from '@/components/WardrobeUploader'

export const metadata = {
  title: 'Your Wardrobe — Travel Outfits',
  description: 'Upload your clothing items and let AI plan your travel outfits',
}

export default async function WardrobePage() {
  const supabase = await createClient()

  // Get authenticated user — if not logged in, redirect to login
  // getUser() verifies the JWT with Supabase servers on every call
  // (more secure than getSession() which trusts the local cookie without verification)
  const { data: { user }, error } = await supabase.auth.getUser()

  if (error || !user) {
    redirect('/login')
  }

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
          color: 'var(--clay)',
        }}>
          ✦ PackAI
        </span>
        <span style={{ fontSize: '0.85rem', color: 'var(--ink-muted)' }}>
          {user.email}
        </span>
      </nav>

      <WardrobeUploader userId={user.id} tripId={null} />
    </main>
  )
}