import { useCallback, useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { api } from './api'
import { finished, mergeTrip } from './types'
import type { Trip } from './types'

export function useLiveTrip(accountId: string | undefined) {
  const [trip, setTrip] = useState<Trip | null>(null)
  const [loading, setLoading] = useState(Boolean(accountId))
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(false)
  const tripRef = useRef<Trip | null>(null)
  const update = useCallback((next: Trip | null) => {
    tripRef.current = next ? mergeTrip(tripRef.current, next) : null
    setTrip(tripRef.current)
  }, [])
  useEffect(() => {
    if (!accountId) return
    let alive = true
    let reading = false
    let failures = 0
    let socketHealthy = false
    let timer: ReturnType<typeof setTimeout> | undefined
    let abort = new AbortController()
    const refresh = async () => {
      clearTimeout(timer)
      if (!alive || reading || document.hidden || !navigator.onLine) return
      reading = true
      try {
        const current = tripRef.current
        const next = await api<Trip | null>(
          current ? `/trips/${current.id}` : '/trips/active',
          { signal: abort.signal },
        )
        if (alive) {
          if ((tripRef.current?.id || null) === (current?.id || null)) update(next)
          setError('')
          setLoading(false)
        }
        failures = 0
      } catch (failure) {
        failures += 1
        if (alive) {
          setLoading(false)
          setError(
            failure instanceof Error ? failure.message : 'Could not refresh your tow.',
          )
        }
      } finally {
        reading = false
        if (
          alive &&
          !finished(tripRef.current?.status || '') &&
          (tripRef.current || !socketHealthy || failures)
        )
          timer = setTimeout(
            () => void refresh(),
            Math.min((socketHealthy ? 15000 : 5000) * 2 ** failures, 60000),
          )
      }
    }
    const socket = io(import.meta.env.VITE_SOCKET_URL || undefined, {
      withCredentials: true,
      transports: ['websocket'],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 10000,
    })
    socket.on('connect', () => {
      socketHealthy = true
      setConnected(true)
      void refresh()
    })
    socket.on('disconnect', () => {
      socketHealthy = false
      if (alive) setConnected(false)
      void refresh()
    })
    socket.on('connect_error', () => {
      socketHealthy = false
      if (alive) setConnected(false)
      void api('/auth/web/session')
        .then(() => {
          if (alive && !socket.connected) socket.connect()
        })
        .catch(() => {})
    })
    socket.on('trip_updated', (next: Trip & { riderId?: string }) => {
      if (!alive || next.riderId !== accountId) return
      // A closed receipt should not be replaced by a delayed older event.
      if (
        tripRef.current &&
        tripRef.current.id !== next.id &&
        !finished(tripRef.current.status)
      )
        return
      update(next)
      setError('')
      setLoading(false)
      if (!finished(next.status)) void refresh()
    })
    socket.on(
      'driver_location_update',
      (data: { tripId: string; latitude: number; longitude: number }) => {
        const current = tripRef.current
        if (current?.id === data.tripId && current.driver)
          update({
            ...current,
            driver: {
              ...current.driver,
              location: {
                latitude: data.latitude,
                longitude: data.longitude,
                address: '',
              },
            },
          })
      },
    )
    const wake = () => {
      if (document.hidden || !navigator.onLine) {
        clearTimeout(timer)
        return
      }
      abort = new AbortController()
      if (!socket.connected) socket.connect()
      void refresh()
    }
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    void refresh()
    return () => {
      alive = false
      clearTimeout(timer)
      abort.abort()
      socket.disconnect()
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [accountId, update])
  return { trip, update, loading, error, connected }
}
