import { useCallback, useEffect, useState } from 'react'
import { api } from './api'

type BookingFeatures = {
  webBookingEnabled: boolean
  enabledServices: string[]
  paymentMethods: string[]
}

function parseFeatures(value: unknown): BookingFeatures {
  const flags = value as Partial<BookingFeatures> | null
  if (
    !flags ||
    typeof flags.webBookingEnabled !== 'boolean' ||
    !Array.isArray(flags.enabledServices) ||
    !flags.enabledServices.every((service) => typeof service === 'string') ||
    !Array.isArray(flags.paymentMethods) ||
    !flags.paymentMethods.every((method) => typeof method === 'string')
  )
    throw new Error('Booking availability could not be verified.')
  return flags as BookingFeatures
}

export function useBookingFeatures() {
  const [features, setFeatures] = useState<BookingFeatures | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  useEffect(() => {
    let alive = true
    let reading = false
    const controller = new AbortController()
    const refresh = async () => {
      if (reading || document.hidden) return
      reading = true
      try {
        const next = parseFeatures(
          await api<unknown>('/config/features', { signal: controller.signal }),
        )
        if (alive) {
          setFeatures(next)
          setError('')
        }
      } catch {
        if (alive) {
          // Unverified configuration cannot enable new bookings. Existing trip
          // recovery runs independently and stays available during an outage.
          setFeatures(null)
          setError('Could not check booking availability. Please retry.')
        }
      } finally {
        reading = false
      }
    }
    void refresh()
    const timer = setInterval(() => void refresh(), 60000)
    const wake = () => void refresh()
    window.addEventListener('online', wake)
    document.addEventListener('visibilitychange', wake)
    return () => {
      alive = false
      controller.abort()
      clearInterval(timer)
      window.removeEventListener('online', wake)
      document.removeEventListener('visibilitychange', wake)
    }
  }, [attempt])

  return { features, error, retry }
}
