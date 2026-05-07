'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [message, setMessage] = useState(null) // { type: 'success' | 'error', text: string }
  const router = useRouter()
  const supabase = createClient()

  // ─── Email/Password Auth ──────────────────────────────────────────────────
  // We handle both sign in and sign up in the same form.
  // Why? Reduces friction — users don't need to find a separate "register" page.
  async function handleEmailAuth(e) {
    e.preventDefault()
    setLoading(true)
    setMessage(null)

    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            // After email confirmation, redirect back to the app
            emailRedirectTo: `${window.location.origin}/auth/callback`
          }
        })
        if (error) throw error
        setMessage({
          type: 'success',
          text: 'Check your email for a confirmation link!'
        })
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        // On successful sign in, redirect to wardrobe
        // router.refresh() ensures the Server Component re-reads the new session
        router.push('/wardrobe')
        router.refresh()
      }
    } catch (err) {
      // Supabase error messages are user-friendly enough to show directly
      setMessage({ type: 'error', text: err.message })
    } finally {
      setLoading(false)
    }
  }

  // ─── Google OAuth ─────────────────────────────────────────────────────────
  // OAuth flow:
  // 1. User clicks "Continue with Google"
  // 2. Supabase redirects to Google's auth page
  // 3. User approves → Google redirects to /auth/callback with a code
  // 4. /auth/callback exchanges the code for a session and redirects to /wardrobe
  async function handleGoogleAuth() {
    setGoogleLoading(true)
    setMessage(null)

    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`
      }
    })

    if (error) {
      setMessage({ type: 'error', text: error.message })
      setGoogleLoading(false)
    }
    // If successful, the browser is redirected by Supabase — no further action needed
  }

  return (
    <div className="page">
      <div className="card">

        {/* ── Brand Header ── */}
        <div className="brand">
          <span className="brand-icon">✦</span>
          <h1 className="brand-name">PackAI</h1>
          <p className="brand-tagline">Your AI travel wardrobe planner</p>
        </div>

        {/* ── Toggle Sign In / Sign Up ── */}
        <div className="toggle-row">
          <button
            className={`toggle-btn ${!isSignUp ? 'active' : ''}`}
            onClick={() => { setIsSignUp(false); setMessage(null) }}
            type="button"
          >
            Sign in
          </button>
          <button
            className={`toggle-btn ${isSignUp ? 'active' : ''}`}
            onClick={() => { setIsSignUp(true); setMessage(null) }}
            type="button"
          >
            Create account
          </button>
        </div>

        {/* ── Google OAuth Button ── */}
        <button
          className="google-btn"
          onClick={handleGoogleAuth}
          disabled={googleLoading || loading}
          type="button"
        >
          {googleLoading ? (
            <span className="spinner" />
          ) : (
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
              <path d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" fill="#4285F4"/>
              <path d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" fill="#34A853"/>
              <path d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" fill="#FBBC05"/>
              <path d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 6.29C4.672 4.163 6.656 3.58 9 3.58z" fill="#EA4335"/>
            </svg>
          )}
          <span>{googleLoading ? 'Redirecting…' : 'Continue with Google'}</span>
        </button>

        {/* ── Divider ── */}
        <div className="divider">
          <span>or</span>
        </div>

        {/* ── Email Form ── */}
        <form onSubmit={handleEmailAuth} className="form">
          <div className="field">
            <label htmlFor="email" className="label">Email</label>
            <input
              id="email"
              type="email"
              className="input"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="you@example.com"
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label htmlFor="password" className="label">Password</label>
            <input
              id="password"
              type="password"
              className="input"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder={isSignUp ? 'Min. 6 characters' : '••••••••'}
              required
              minLength={6}
              autoComplete={isSignUp ? 'new-password' : 'current-password'}
            />
          </div>

          {/* ── Feedback Message ── */}
          {message && (
            <div className={`message ${message.type}`} role="alert">
              {message.text}
            </div>
          )}

          <button
            type="submit"
            className="submit-btn"
            disabled={loading || googleLoading}
          >
            {loading
              ? <span className="spinner light" />
              : isSignUp ? 'Create account' : 'Sign in'
            }
          </button>
        </form>

      </div>

      <style jsx>{`
        .page {
          min-height: 100vh;
          background: var(--sand);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1rem;
          /* Subtle grid pattern background */
          background-image: radial-gradient(var(--clay) 1px, transparent 1px);
          background-size: 32px 32px;
          background-color: var(--sand);
          opacity-pattern: 0.3;
        }

        .card {
          background: var(--white);
          border-radius: 20px;
          padding: 2.5rem;
          width: 100%;
          max-width: 400px;
          box-shadow: 0 8px 40px rgba(28,25,23,0.1);
          border: 1px solid var(--sand-dark);
        }

        /* ── Brand ── */
        .brand {
          text-align: center;
          margin-bottom: 2rem;
        }
        .brand-icon {
          display: block;
          font-size: 1.75rem;
          color: var(--clay);
          margin-bottom: 0.5rem;
        }
        .brand-name {
          font-size: 2rem;
          font-weight: 600;
          color: var(--ink);
          margin-bottom: 0.25rem;
        }
        .brand-tagline {
          font-size: 0.875rem;
          color: var(--ink-muted);
        }

        /* ── Toggle ── */
        .toggle-row {
          display: flex;
          background: var(--sand);
          border-radius: 10px;
          padding: 4px;
          margin-bottom: 1.5rem;
          gap: 4px;
        }
        .toggle-btn {
          flex: 1;
          padding: 0.5rem;
          border: none;
          border-radius: 7px;
          background: transparent;
          color: var(--ink-muted);
          font-family: 'DM Sans', sans-serif;
          font-size: 0.875rem;
          cursor: pointer;
          transition: all 0.15s ease;
          font-weight: 400;
        }
        .toggle-btn.active {
          background: var(--white);
          color: var(--ink);
          font-weight: 500;
          box-shadow: 0 1px 4px rgba(28,25,23,0.08);
        }

        /* ── Google Button ── */
        .google-btn {
          width: 100%;
          padding: 0.75rem;
          border: 1.5px solid var(--sand-dark);
          border-radius: 10px;
          background: var(--white);
          color: var(--ink);
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          font-weight: 500;
          cursor: pointer;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.625rem;
          transition: all 0.15s ease;
          margin-bottom: 1.25rem;
        }
        .google-btn:hover:not(:disabled) {
          border-color: var(--clay);
          background: var(--sand);
        }
        .google-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        /* ── Divider ── */
        .divider {
          display: flex;
          align-items: center;
          gap: 1rem;
          margin-bottom: 1.25rem;
          color: var(--ink-muted);
          font-size: 0.8rem;
        }
        .divider::before,
        .divider::after {
          content: '';
          flex: 1;
          height: 1px;
          background: var(--sand-dark);
        }

        /* ── Form ── */
        .form {
          display: flex;
          flex-direction: column;
          gap: 1rem;
        }
        .field {
          display: flex;
          flex-direction: column;
          gap: 0.375rem;
        }
        .label {
          font-size: 0.8rem;
          color: var(--ink-muted);
          font-weight: 500;
          letter-spacing: 0.03em;
          text-transform: uppercase;
        }
        .input {
          padding: 0.7rem 0.875rem;
          border: 1.5px solid var(--sand-dark);
          border-radius: 10px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          background: var(--sand);
          color: var(--ink);
          outline: none;
          transition: border-color 0.15s ease;
          width: 100%;
        }
        .input:focus {
          border-color: var(--clay);
          background: var(--white);
        }
        .input::placeholder {
          color: var(--ink-muted);
          opacity: 0.5;
        }

        /* ── Message ── */
        .message {
          padding: 0.7rem 0.875rem;
          border-radius: 8px;
          font-size: 0.85rem;
          line-height: 1.5;
        }
        .message.success {
          background: #F0FDF4;
          color: var(--success);
          border: 1px solid #BBF7D0;
        }
        .message.error {
          background: #FEF2F2;
          color: var(--error);
          border: 1px solid #FECACA;
        }

        /* ── Submit Button ── */
        .submit-btn {
          width: 100%;
          padding: 0.75rem;
          background: var(--clay);
          color: white;
          border: none;
          border-radius: 10px;
          font-family: 'DM Sans', sans-serif;
          font-size: 0.9rem;
          font-weight: 500;
          cursor: pointer;
          transition: background 0.15s ease;
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 44px;
          margin-top: 0.25rem;
        }
        .submit-btn:hover:not(:disabled) {
          background: var(--clay-dark);
        }
        .submit-btn:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }

        /* ── Spinner ── */
        .spinner {
          display: inline-block;
          width: 18px;
          height: 18px;
          border: 2px solid rgba(28,25,23,0.2);
          border-top-color: var(--clay);
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
        }
        .spinner.light {
          border-color: rgba(255,255,255,0.3);
          border-top-color: white;
        }
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  )
}