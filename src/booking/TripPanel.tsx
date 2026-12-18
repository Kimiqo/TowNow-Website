import { useEffect, useState } from 'react'
import { api } from './api'
import { canCancel, finished, money, statusCopy } from './types'
import type { Message, Receipt, Trip } from './types'

export default function TripPanel({
  trip,
  onUpdate,
  onNew,
}: {
  trip: Trip
  onUpdate: (trip: Trip) => void
  onNew: () => void
}) {
  const copy = statusCopy[trip.status] || {
    title: 'Tow update',
    detail: trip.status,
    stage: 0,
  }
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cancelOpen, setCancelOpen] = useState(false)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [message, setMessage] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [chatOpen, setChatOpen] = useState(false)
  const [receiptError, setReceiptError] = useState('')
  const loadReceipt = async () => {
    try {
      setReceipt(await api<Receipt>(`/trips/${trip.id}/receipt`))
      setReceiptError('')
    } catch (failure) {
      setReceiptError(failure instanceof Error ? failure.message : 'Receipt unavailable.')
    }
  }
  useEffect(() => {
    if (trip.status !== 'completed') return
    let alive = true
    void api<Receipt>(`/trips/${trip.id}/receipt`)
      .then((value) => {
        if (alive) setReceipt(value)
      })
      .catch(() => {
        if (alive)
          setReceiptError('Your tow is completed, but the receipt could not be loaded.')
      })
    return () => {
      alive = false
    }
  }, [trip.id, trip.status])
  useEffect(() => {
    if (!chatOpen || finished(trip.status)) return
    let alive = true
    const load = () => {
      if (document.hidden) return
      void api<Message[]>(`/trips/${trip.id}/messages`)
        .then((value) => {
          if (alive) setMessages(value)
        })
        .catch(() => {})
    }
    load()
    const timer = setInterval(load, 10000)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [chatOpen, trip.id, trip.status])
  const cancel = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await api(`/trips/${trip.id}/status`, {
        method: 'PATCH',
        data: { status: 'cancelled', reason: 'Cancelled by rider on website' },
      })
      const saved = await api<Trip>(`/trips/${trip.id}`)
      if (saved.status !== 'cancelled')
        throw new Error('Your tow is still active. Please refresh and retry.')
      onUpdate(saved)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Could not cancel your tow.')
    } finally {
      setBusy(false)
      setCancelOpen(false)
    }
  }
  const send = async () => {
    if (!message.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const saved = await api<Message>(`/trips/${trip.id}/messages`, {
        method: 'POST',
        data: { message: message.trim() },
      })
      setMessages((current) =>
        current.some((item) => item.id === saved.id) ? current : [...current, saved],
      )
      setMessage('')
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Message was not sent.')
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="booking-stack">
      <div className="booking-status" aria-live="polite">
        <p className="booking-eyebrow">Trip #{trip.id.slice(-8)}</p>
        <h2>{copy.title}</h2>
        <p>{copy.detail}</p>
      </div>
      {!finished(trip.status) && (
        <ol className="booking-progress" aria-label="Tow progress">
          {['Finding', 'Assigned', 'At pickup', 'Towing'].map((label, index) => (
            <li
              key={label}
              aria-current={index === copy.stage ? 'step' : undefined}
              className={index <= copy.stage ? 'is-done' : ''}
            >
              {label}
            </li>
          ))}
        </ol>
      )}
      <div className="booking-route">
        <p>
          <strong>Pickup</strong>
          {trip.pickupLocation.address}
        </p>
        <p>
          <strong>Destination</strong>
          {trip.dropoffLocation.address}
        </p>
      </div>
      {trip.driver && (
        <div className="booking-driver">
          <div>
            <h3>{trip.driver.name}</h3>
            <p>{trip.driver.carModel}</p>
            <span className="booking-plate">
              {trip.driver.licensePlate || 'Vehicle details pending'}
            </span>
          </div>
          <a className="booking-secondary" href={`tel:${trip.driver.phone}`}>
            Call driver
          </a>
        </div>
      )}
      <div className="booking-fare">
        <span>
          {trip.paymentStatus === 'completed' ? 'Paid in cash' : 'Trip total · Cash'}
          <strong>{money(trip.fare)}</strong>
        </span>
        <span className="booking-chip">GHS</span>
      </div>
      {copy.stage === 3 && (
        <p className="booking-notice">
          <strong>Pay your driver {money(trip.fare)} at drop-off.</strong> The driver
          confirms cash received and your service-completion signature before issuing the
          receipt.
        </p>
      )}
      {trip.driver && !finished(trip.status) && (
        <>
          <button
            className="booking-secondary"
            onClick={() => setChatOpen((value) => !value)}
            aria-expanded={chatOpen}
          >
            Message your driver
          </button>
          {chatOpen && (
            <div className="booking-chat">
              <div className="booking-messages" aria-live="polite">
                {messages.length ? (
                  messages.map((item) => (
                    <p key={item.id}>
                      <strong>{item.senderRole === 'driver' ? 'Driver' : 'You'}</strong>
                      {item.content}
                    </p>
                  ))
                ) : (
                  <p className="booking-muted">No messages yet.</p>
                )}
              </div>
              <label>
                Message
                <textarea
                  maxLength={2000}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                />
              </label>
              <button
                className="booking-primary"
                disabled={busy || !message.trim()}
                onClick={() => void send()}
              >
                {busy ? 'Sending…' : 'Send message'}
              </button>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="booking-error">
          {error}
        </p>
      )}
      {canCancel(trip.status) &&
        (cancelOpen ? (
          <div className="booking-notice">
            <p>Cancel this tow? Your driver will be notified.</p>
            <div className="booking-actions">
              <button
                disabled={busy}
                className="booking-danger"
                onClick={() => void cancel()}
              >
                {busy ? 'Cancelling…' : 'Confirm cancellation'}
              </button>
              <button
                className="booking-link"
                disabled={busy}
                onClick={() => setCancelOpen(false)}
              >
                Keep tow
              </button>
            </div>
          </div>
        ) : (
          <button
            className="booking-link booking-cancel"
            onClick={() => setCancelOpen(true)}
          >
            Cancel tow
          </button>
        ))}
      {trip.status === 'completed' && (
        <section className="booking-receipt" aria-label="Tow receipt">
          <h3>Your receipt</h3>
          {receipt ? (
            <>
              <p>{receipt.receiptNumber}</p>
              <p>
                {receipt.paymentStatus === 'completed' ? 'Paid' : 'Payment pending'} ·{' '}
                {money(receipt.totalPrice)}
              </p>
              <p>{new Date(receipt.completedAt).toLocaleString()}</p>
              <button className="booking-secondary" onClick={() => window.print()}>
                Print receipt
              </button>
            </>
          ) : (
            <p role="status">{receiptError || 'Loading receipt…'}</p>
          )}
          {receiptError && (
            <button className="booking-secondary" onClick={() => void loadReceipt()}>
              Retry receipt
            </button>
          )}
        </section>
      )}
      {finished(trip.status) && (
        <button className="booking-primary" onClick={onNew}>
          Book another tow
        </button>
      )}
    </div>
  )
}
