'use client'

import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'

export default function LogoutButton() {
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  async function handleLogout() {
    setLoading(true)
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      style={{
        background: 'none',
        border: 'none',
        color: 'var(--ink-muted)',
        fontSize: '0.85rem',
        cursor: loading ? 'not-allowed' : 'pointer',
        fontFamily: "'DM Sans', sans-serif",
        padding: 0,
        opacity: loading ? 0.6 : 1,
        transition: 'color 0.15s',
      }}
      onMouseEnter={e => e.target.style.color = 'var(--error)'}
      onMouseLeave={e => e.target.style.color = 'var(--ink-muted)'}
    >
      {loading ? 'Signing out…' : 'Sign out'}
    </button>
  )
}