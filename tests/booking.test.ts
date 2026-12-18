import test from 'node:test'
import assert from 'node:assert/strict'
import { api, ApiError, retryKey, clearRetry } from '../src/booking/api'
import { mergeTrip, canCancel } from '../src/booking/types'
import type { Trip } from '../src/booking/types'

const trip = (status: string, updatedAt: string): Trip => ({
  id: 'trip-1',
  status,
  updatedAt,
  pickupLocation: { latitude: 5.6, longitude: -0.2, address: 'Pickup' },
  dropoffLocation: { latitude: 5.7, longitude: -0.1, address: 'Garage' },
  fare: 200,
  currency: 'GHS',
  paymentStatus: 'pending',
  createdAt: '2026-11-05T10:00:00Z',
})

test('late responses cannot regress a tow or reopen a completed trip', () => {
  const latest = trip('transporting', '2026-11-05T10:10:00Z')
  assert.equal(mergeTrip(latest, trip('accepted', '2026-11-05T10:05:00Z')), latest)
  const completed = trip('completed', '2026-11-05T10:15:00Z')
  assert.equal(
    mergeTrip(completed, trip('transporting', '2026-11-05T10:20:00Z')),
    completed,
  )
  assert.equal(canCancel('loading'), false)
  assert.equal(canCancel('transporting'), false)
  assert.equal(canCancel('accepted'), true)
})

test('request retry keys are scoped by account and payload and clear after confirmation', async () => {
  const values = new Map<string, string>()
  Object.defineProperty(globalThis, 'sessionStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => values.get(key) || null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
    },
  })
  const payload = { notes: 'same request' }
  const key = await retryKey('rider-1', payload)
  assert.equal(await retryKey('rider-1', payload), key)
  assert.notEqual(await retryKey('rider-2', payload), key)
  assert.notEqual(await retryKey('rider-1', { notes: 'changed request' }), key)
  assert.equal(
    [...values.values()].some((value) => value.includes('same request')),
    false,
  )
  clearRetry('rider-1')
  assert.notEqual(await retryKey('rider-1', payload), key)
})

test('API requests include cookie credentials and browser protection; HTTP errors do not look successful', async () => {
  const previous = globalThis.fetch
  let options: RequestInit | undefined
  globalThis.fetch = async (_url, request) => {
    options = request
    return new Response(
      JSON.stringify({ success: false, error: { message: 'No active trip' } }),
      { status: 409 },
    )
  }
  try {
    await assert.rejects(
      api('/trips', { method: 'POST', data: {} }),
      (error: unknown) =>
        error instanceof ApiError &&
        error.status === 409 &&
        error.message === 'No active trip',
    )
    assert.equal(options?.credentials, 'include')
    assert.equal((options?.headers as Record<string, string>)['X-TowNow-Client'], 'web')
    assert.equal((options?.headers as Record<string, string>).Authorization, undefined)
  } finally {
    globalThis.fetch = previous
  }
})
