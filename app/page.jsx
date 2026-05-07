import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

// Root page — just a traffic director.
// Logged in → wardrobe
// Logged out → login
export default async function RootPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (user) {
    redirect('/trips')
  } else {
    redirect('/login')
  }
}