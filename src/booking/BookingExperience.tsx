import { useEffect, useRef, useState } from 'react'
import { api, clearRetry, retryKey } from './api'
import AuthForm from './AuthForm'
import BookingMap from './BookingMap'
import PlaceInput from './PlaceInput'
import TripPanel from './TripPanel'
import { useSession } from './useSession'
import { useLiveTrip } from './useLiveTrip'
import { useBookingFeatures } from './useBookingFeatures'
import { finished, money } from './types'
import type { BookingDraft, Draft, Quote, Trip } from './types'

export default function BookingExperience({
  draft,
  onDraft,
  onLogout,
}: {
  draft: Draft
  onDraft: (draft: Draft) => void
  onLogout: () => Promise<void>
}) {
  const { user, loading: sessionLoading, error: sessionError, reload } = useSession()
  const live = useLiveTrip(user?.id)
  const availability = useBookingFeatures()
  const services = [
    ['breakdown_tow', 'Breakdown tow'],
    ['accident_tow', 'Accident tow'],
  ].filter(([id]) => availability.features?.enabledServices.includes(id))
  const bookingEnabled = Boolean(
    availability.features?.webBookingEnabled &&
      availability.features.paymentMethods.includes('cash') &&
      services.length,
  )
  const [step, setStep] = useState<'locations' | 'auth' | 'quote'>('locations')
  const [selecting, setSelecting] = useState<'pickup' | 'destination'>('pickup')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<Trip[]>([])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [clock] = useState(() => Date.now())
  const [quotedAt, setQuotedAt] = useState(clock)
  const sidebar = useRef<HTMLElement>(null)
  const mounted = useRef(false)
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    sidebar.current?.focus({ preventScroll: true })
    sidebar.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
  }, [step, live.trip?.id, user?.id])
  const body = (): BookingDraft => {
    if (!bookingEnabled || !services.some(([id]) => id === draft.service))
      throw new Error('This booking option is unavailable. Please review your service.')
    if (!draft.pickup || !draft.destination)
      throw new Error('Select a pickup and a destination first.')
    return {
      pickupLocation: draft.pickup,
      dropoffLocation: draft.destination,
      carType: { id: draft.car },
      serviceType: draft.service,
      notes: draft.notes.trim(),
      paymentMethodType: 'cash',
    }
  }
  const edit = (next: Partial<Draft>) => {
    onDraft({ ...draft, ...next })
    setQuote(null)
    setError('')
  }
  const seePrice = async () => {
    if (busy) return
    if (!user) {
      setStep('auth')
      return
    }
    setBusy(true)
    setError('')
    try {
      setQuote(await api<Quote>('/rider/fare-estimate', { method: 'POST', data: body() }))
      setQuotedAt(Date.now())
      setStep('quote')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not load price.')
    } finally {
      setBusy(false)
    }
  }
  const requestTow = async () => {
    if (!user || busy || !quote) return
    if (Date.now() - quotedAt > 300000) {
      setError('Refresh your price before requesting this tow.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const payload = body()
      const key = await retryKey(user.id, payload)
      const created = await api<Trip>('/trips', {
        method: 'POST',
        data: payload,
        headers: { 'Idempotency-Key': key },
      })
      const canonical = await api<Trip>(`/trips/${created.id}`)
      live.update(canonical)
      clearRetry(user.id)
      setHistoryOpen(false)
    } catch (failure) {
      // The server may have committed before the response was interrupted.
      try {
        const existing = await api<Trip | null>('/trips/active')
        if (existing) {
          live.update(existing)
          clearRetry(user.id)
          return
        }
      } catch {
        /* Preserve the retry key and show the original failure. */
      }
      setError(
        failure instanceof Error
          ? failure.message
          : 'Your request was not confirmed. Retry to recover it.',
      )
    } finally {
      setBusy(false)
    }
  }
  const showHistory = async () => {
    if (!user || busy) return
    setBusy(true)
    setError('')
    try {
      setHistory(await api<Trip[]>('/trips'))
      setHistoryOpen(true)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not load your trips.')
    } finally {
      setBusy(false)
    }
  }
  const pickup = live.trip?.pickupLocation || draft.pickup
  const destination = live.trip?.dropoffLocation || draft.destination
  const active = live.trip && !finished(live.trip.status)
  return (
    <div className="booking-page">
      <div className="booking-topbar">
        <div>
          <p className="booking-eyebrow">Roadside help, without the app</p>
          <h1>{active ? 'Your tow, in view.' : 'Let’s get you moving.'}</h1>
        </div>
        {user && (
          <div className="booking-account">
            <span>
              {user.firstName} · {user.phone}
            </span>
            <button
              className="booking-link"
              disabled={busy}
              onClick={() => void showHistory()}
            >
              Your trips
            </button>
            <button
              className="booking-link"
              disabled={busy || Boolean(active)}
              title={
                active
                  ? 'Finish or cancel your current tow before signing out.'
                  : undefined
              }
              onClick={() => {
                void onLogout().catch((failure) =>
                  setError(
                    failure instanceof Error ? failure.message : 'Sign out failed.',
                  ),
                )
              }}
            >
              Sign out
            </button>
          </div>
        )}
      </div>
      <div className="booking-layout">
        <aside
          ref={sidebar}
          tabIndex={-1}
          className="booking-sidebar"
          aria-label="Tow booking"
        >
          {sessionLoading ? (
            <p role="status">Restoring your account…</p>
          ) : sessionError ? (
            <div className="booking-stack">
              <p className="booking-error" role="alert">
                {sessionError}
              </p>
              <button className="booking-primary" onClick={() => void reload()}>
                Retry connection
              </button>
            </div>
          ) : (
            <>
              {(error || live.error) && (
                <p role="alert" className="booking-error">
                  {error || live.error}
                </p>
              )}
              {live.loading ? (
                <p role="status">Checking for an existing tow…</p>
              ) : live.trip ? (
                <TripPanel
                  key={live.trip.id}
                  trip={live.trip}
                  onUpdate={live.update}
                  onNew={() => {
                    live.update(null)
                    setQuote(null)
                    setStep('locations')
                  }}
                />
              ) : !availability.features ? (
                <div className="booking-stack">
                  <p role="status">
                    {availability.error || 'Checking booking availability…'}
                  </p>
                  {availability.error && (
                    <button className="booking-secondary" onClick={availability.retry}>
                      Retry availability check
                    </button>
                  )}
                </div>
              ) : !bookingEnabled ? (
                <div className="booking-stack">
                  <h2>Website booking is temporarily unavailable</h2>
                  <p>Your existing tow and trip history remain accessible.</p>
                </div>
              ) : step === 'auth' && !user ? (
                <AuthForm onBack={() => setStep('locations')} />
              ) : step === 'quote' && quote ? (
                <div className="booking-stack">
                  <div>
                    <p className="booking-eyebrow">Review your request</p>
                    <h2>Your tow, priced.</h2>
                    <p className="booking-muted">
                      The server calculates your fare. Payment is cash to your driver at
                      drop-off.
                    </p>
                  </div>
                  <div className="booking-route">
                    <p>
                      <strong>Pickup</strong>
                      {draft.pickup?.address}
                    </p>
                    <p>
                      <strong>Destination</strong>
                      {draft.destination?.address}
                    </p>
                  </div>
                  <dl className="booking-price-breakdown">
                    <div>
                      <dt>Base fare</dt>
                      <dd>{money(quote.baseFare)}</dd>
                    </div>
                    <div>
                      <dt>Distance charge</dt>
                      <dd>{money(quote.distanceFare)}</dd>
                    </div>
                    <div>
                      <dt>Service fee</dt>
                      <dd>{money(quote.serviceFee)}</dd>
                    </div>
                  </dl>
                  <div className="booking-fare">
                    <span>
                      Total · Cash<strong>{money(quote.total)}</strong>
                    </span>
                    <span className="booking-chip">Pay at drop-off</span>
                  </div>
                  <p className="booking-small">
                    Current pricing uses estimated straight-line distance, not the road
                    route shown. Availability is confirmed when a driver accepts.
                  </p>
                  <button
                    className="booking-primary"
                    disabled={busy || !services.some(([id]) => id === draft.service)}
                    onClick={() => void requestTow()}
                  >
                    {busy
                      ? 'Confirming your tow…'
                      : `Request tow · ${money(quote.total)}`}
                  </button>
                  <button
                    className="booking-secondary"
                    disabled={busy}
                    onClick={() => void seePrice()}
                  >
                    Refresh price
                  </button>
                  <button
                    className="booking-link"
                    disabled={busy}
                    onClick={() => setStep('locations')}
                  >
                    Edit route or vehicle
                  </button>
                </div>
              ) : (
                <form
                  className="booking-stack"
                  onSubmit={(event) => {
                    event.preventDefault()
                    void seePrice()
                  }}
                >
                  <div>
                    <p className="booking-eyebrow">Book a tow</p>
                    <h2>Where do you need help?</h2>
                    <p className="booking-muted">
                      Choose your pickup and where the vehicle should go. Nearby driver
                      availability applies.
                    </p>
                  </div>
                  <PlaceInput
                    label="Pickup"
                    value={draft.pickup}
                    onChange={(pickup) => edit({ pickup })}
                    onFocus={() => setSelecting('pickup')}
                  />
                  <PlaceInput
                    label="Destination"
                    value={draft.destination}
                    onChange={(destination) => edit({ destination })}
                    onFocus={() => setSelecting('destination')}
                  />
                  <div className="booking-actions">
                    <button
                      type="button"
                      className={
                        selecting === 'pickup'
                          ? 'booking-secondary is-selected'
                          : 'booking-secondary'
                      }
                      onClick={() => setSelecting('pickup')}
                    >
                      Set pickup pin
                    </button>
                    <button
                      type="button"
                      className={
                        selecting === 'destination'
                          ? 'booking-secondary is-selected'
                          : 'booking-secondary'
                      }
                      onClick={() => setSelecting('destination')}
                    >
                      Set destination pin
                    </button>
                  </div>
                  <label>
                    Service
                    <select
                      value={draft.service}
                      onChange={(event) => edit({ service: event.target.value })}
                    >
                      {!services.some(([id]) => id === draft.service) && (
                        <option value={draft.service} disabled>
                          Choose an available service
                        </option>
                      )}
                      {services.map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Your vehicle
                    <select
                      value={draft.car}
                      onChange={(event) => edit({ car: event.target.value })}
                    >
                      {[
                        ['sedan', 'Sedan'],
                        ['suv', 'SUV'],
                        ['van', 'Van'],
                        ['truck', 'Truck'],
                        ['motorcycle', 'Motorcycle'],
                        ['luxury', 'Luxury'],
                      ].map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Landmark or details <span className="booking-muted">(optional)</span>
                    <textarea
                      maxLength={1000}
                      rows={2}
                      value={draft.notes}
                      onChange={(event) => edit({ notes: event.target.value })}
                      placeholder="A nearby landmark or what happened to the vehicle"
                    />
                  </label>
                  <button
                    className="booking-primary"
                    disabled={
                      busy ||
                      !draft.pickup ||
                      !draft.destination ||
                      !services.some(([id]) => id === draft.service)
                    }
                  >
                    {busy
                      ? 'Getting your price…'
                      : user
                        ? 'See price'
                        : 'Sign in to see price'}
                  </button>
                  <p className="booking-small">
                    Cash only. Development phone verification is available while SMS
                    delivery is being set up.
                  </p>
                </form>
              )}
              {user && (
                <p className="booking-connection" role="status">
                  {live.connected
                    ? 'Live updates connected'
                    : 'Checking trip updates over your connection'}
                </p>
              )}
              {historyOpen && (
                <section className="booking-history">
                  <div className="booking-actions">
                    <h2>Your trips</h2>
                    <button
                      className="booking-link"
                      onClick={() => setHistoryOpen(false)}
                    >
                      Close history
                    </button>
                  </div>
                  {history.length ? (
                    history.map((item) => (
                      <button
                        key={item.id}
                        className="booking-history-item"
                        disabled={Boolean(active) && live.trip?.id !== item.id}
                        onClick={() => {
                          live.update(item)
                          setHistoryOpen(false)
                        }}
                      >
                        <span>
                          {item.pickupLocation.address}
                          <small>
                            {item.status.replaceAll('_', ' ')} ·{' '}
                            {new Date(item.createdAt).toLocaleDateString()}
                          </small>
                        </span>
                        <strong>{money(item.fare)}</strong>
                      </button>
                    ))
                  ) : (
                    <p>No trips yet. Your confirmed requests will appear here.</p>
                  )}
                </section>
              )}
            </>
          )}
        </aside>
        <BookingMap
          pickup={pickup}
          destination={destination}
          driver={live.trip?.driver?.location}
          status={live.trip?.status}
          selecting={live.trip || step !== 'locations' ? null : selecting}
          onPin={(point) =>
            edit(selecting === 'pickup' ? { pickup: point } : { destination: point })
          }
        />
      </div>
    </div>
  )
}
