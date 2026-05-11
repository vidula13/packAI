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
  let supabaseResponse = NextResponse.next({ request })
 
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )
 
  const { data: { user } } = await supabase.auth.getUser()
 
  const path = request.nextUrl.pathname
 
  // Routes that require auth
  const isProtectedRoute =
    path.startsWith('/trips') ||
    path.startsWith('/trip') ||
    path.startsWith('/wardrobe') ||
    path.startsWith('/api/tag-clothing') ||
    path.startsWith('/api/generate-plan') ||
    path.startsWith('/api/analyse-gaps') ||
    path.startsWith('/api/fetch-weather')
 
  // Auth routes — redirect away if already logged in
  const isAuthRoute = path.startsWith('/login')
 
  // Public routes — always accessible
  // / → homepage (public)
  // /api/demo-tag → public demo API
 
  if (!user && isProtectedRoute) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/login'
    return NextResponse.redirect(redirectUrl)
  }
 
  if (user && isAuthRoute) {
    const redirectUrl = request.nextUrl.clone()
    redirectUrl.pathname = '/trips'
    return NextResponse.redirect(redirectUrl)
  }
 
  return supabaseResponse
}
 
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}