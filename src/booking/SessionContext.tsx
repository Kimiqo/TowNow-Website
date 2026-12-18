import { useCallback, useEffect, useState } from 'react'
import { Context } from './useSession'
import type { ReactNode } from 'react'
import { api, ApiError, clearRetry, deviceId } from './api'
import type { User } from './types'

async function fetchSession(): Promise<User | null> {
  try {
    const result = await api<User & { userId: string }>('/auth/web/session')
    if (result.role !== 'rider')
      throw new Error('Please use a rider account to book a tow.')
    return { ...result, id: result.userId }
  } catch (failure) {
    if (failure instanceof ApiError && failure.status === 401) return null
    throw failure
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setUser(await fetchSession())
      setError('')
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 401) setUser(null)
      else
        setError(
          failure instanceof Error ? failure.message : 'Could not restore your account.',
        )
    } finally {
      setLoading(false)
    }
  }, [])
  useEffect(() => {
    let active = true
    void fetchSession()
      .then((result) => {
        if (active) setUser(result)
      })
      .catch((failure) => {
        if (active)
          setError(
            failure instanceof Error
              ? failure.message
              : 'Could not restore your account.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])
  const verify = async (otpSessionId: string, otpCode: string, firstName: string) => {
    const result = await api<{ user: User }>('/auth/web/verify-otp', {
      method: 'POST',
      data: { otpSessionId, otpCode, firstName, deviceId: deviceId(), platform: 'web' },
    })
    if (result.user.role !== 'rider') throw new Error('A rider account is required.')
    setUser(result.user)
    setError('')
  }
  const logout = async () => {
    await api('/auth/web/logout', { method: 'POST', data: {} })
    if (user) clearRetry(user.id)
    setUser(null)
  }
  return (
    <Context.Provider value={{ user, loading, error, reload, verify, logout }}>
      {children}
    </Context.Provider>
  )
}
