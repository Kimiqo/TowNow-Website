import { useState } from 'react'
import type { FormEvent } from 'react'
import { api } from './api'
import { useSession } from './useSession'

export default function AuthForm({ onBack }: { onBack: () => void }) {
  const { verify } = useSession()
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [session, setSession] = useState('')
  const [code, setCode] = useState('')
  const [debugCode, setDebugCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (session) await verify(session, code, name.trim() || 'Rider')
      else {
        const result = await api<{ otpSessionId: string; debugOtp?: string }>(
          '/auth/web/request-otp',
          { method: 'POST', data: { phone } },
        )
        setSession(result.otpSessionId)
        setDebugCode(result.debugOtp || '')
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Verification failed.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <form className="booking-stack" onSubmit={submit}>
      <div>
        <p className="booking-eyebrow">Your account</p>
        <h2>{session ? 'Verify your number' : 'A number we can reach'}</h2>
        <p className="booking-muted">
          Sign in to request a tow and recover it on your phone or browser.
        </p>
      </div>
      {!session ? (
        <>
          <label>
            Your first name
            <input
              autoComplete="given-name"
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
              placeholder="First name"
            />
          </label>
          <label>
            Phone number
            <input
              autoComplete="tel"
              type="tel"
              required
              value={phone}
              maxLength={24}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="024 123 4567"
            />
          </label>
          <p className="booking-notice">
            Development login is enabled. No SMS will be sent; the verification code
            appears here after you continue.
          </p>
        </>
      ) : (
        <>
          <p>
            Verifying {phone}.{' '}
            <button
              className="booking-link"
              type="button"
              disabled={busy}
              onClick={() => {
                setSession('')
                setCode('')
              }}
            >
              Change number
            </button>
          </p>
          {debugCode && (
            <p className="booking-notice">
              <strong>Development code: {debugCode}</strong>
              <br />
              For testing only. This is not SMS delivery.
            </p>
          )}
          <label>
            Six-digit code
            <input
              autoComplete="one-time-code"
              inputMode="numeric"
              pattern="[0-9]{6}"
              required
              maxLength={6}
              value={code}
              onChange={(event) => setCode(event.target.value.replace(/\D/g, ''))}
            />
          </label>
        </>
      )}
      {error && (
        <p role="alert" className="booking-error">
          {error}
        </p>
      )}
      <button className="booking-primary" disabled={busy}>
        {busy ? 'Please wait…' : session ? 'Verify and continue' : 'Continue'}
      </button>
      <button
        className="booking-secondary"
        type="button"
        disabled={busy}
        onClick={onBack}
      >
        Back to your route
      </button>
    </form>
  )
}
