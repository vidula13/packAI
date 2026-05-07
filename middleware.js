import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

// Middleware runs on EVERY request before it hits any page or API route.
// Its job here is twofold:
// 1. Refresh the user's session token if it's expired (Supabase tokens last 1 hour)
// 2. Redirect unauthenticated users away from protected routes
//
// Why middleware instead of checking auth in each page?
// - It runs at the Edge — faster than a full server render
// - It's a single place to enforce auth rules — impossible to accidentally forget
// - Session refresh MUST happen in middleware to work correctly with SSR

export async function middleware(request) {
  // We start with the default response and potentially modify it
  let supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          // We need to set cookies on BOTH the request and response.
          // On the request: so subsequent server code in this request sees fresh tokens
          // On the response: so the browser stores the refreshed tokens
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // IMPORTANT: getUser() must be called here — this is what triggers
  // the silent token refresh. Without this call, expired sessions
  // won't be renewed and users will be logged out unexpectedly.
  //
  // Do NOT use getSession() here — it doesn't validate the JWT with
  // Supabase servers, so a tampered cookie could fool it.
  const { data: { user } } = await supabase.auth.getUser()

  // Define which routes require authentication
  const isProtectedRoute = request.nextUrl.pathname.startsWith('/wardrobe') ||
                           request.nextUrl.pathname.startsWith('/api/tag-clothing') ||
                           request.nextUrl.pathname.startsWith('/api/generate-plan')

  // Define public routes that should redirect to /wardrobe if already logged in
  // (no point showing the login page to someone who's already authenticated)
  const isAuthRoute = request.nextUrl.pathname.startsWith('/login')

  if (!user && isProtectedRoute) {
    // Not logged in, trying to access a protected route → send to login
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    return NextResponse.redirect(redirectUrl)
  }

  if (user && isAuthRoute) {
    // Already logged in, hitting /login → send to wardrobe
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/wardrobe'
    return NextResponse.redirect(redirectUrl)
  }

  // Always return supabaseResponse — not a new NextResponse.next()
  // This ensures the refreshed session cookies are passed through
  return supabaseResponse
}

// The matcher tells Next.js which routes to run middleware on.
// We exclude static files and images — no point checking auth on those.
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}