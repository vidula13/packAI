import { NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

// This route exists solely to handle the OAuth redirect from Supabase.
//
// The full flow for Google OAuth:
// 1. User clicks "Continue with Google" on /login
// 2. Supabase redirects to Google's auth page
// 3. User approves → Google redirects to this route with ?code=xxxx
// 4. This route exchanges the code for a real session (access + refresh tokens)
// 5. Tokens are stored in cookies
// 6. User is redirected to /wardrobe with a valid session
//
// For email confirmation it's the same:
// 1. User signs up → gets a confirmation email
// 2. Clicks the link → lands here with ?code=xxxx
// 3. Same exchange happens, then redirect to /wardrobe

export async function GET(request) {
  const { searchParams, origin } = new URL(request.url)
  const code = searchParams.get('code')

  // If no code, something went wrong with the OAuth flow
  // Redirect to login with an error indicator
  if (!code) {
    return NextResponse.redirect(`${origin}/login?error=missing_code`)
  }

  const cookieStore = await cookies()

  // We need a Supabase client that can write cookies —
  // this is why we construct it manually here rather than
  // using our createClient() helper (which is read-focused)
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          )
        }
      }
    }
  )

  // Exchange the one-time code for a session
  // This makes a server-to-server call to Supabase
  // and stores the resulting session tokens in cookies
  const { error } = await supabase.auth.exchangeCodeForSession(code)

  if (error) {
    console.error('Auth callback error:', error)
    return NextResponse.redirect(`${origin}/login?error=auth_failed`)
  }

  // Session established — send to the main app
  // return NextResponse.redirect(`${origin}/wardrobe`)
  return NextResponse.redirect(`${origin}/trips`)
}