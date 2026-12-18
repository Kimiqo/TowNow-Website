const base = (import.meta.env?.VITE_API_URL || '/v1').replace(/\/+$/, '')
let refreshFlight: Promise<unknown> | null = null
let memoryDeviceId = ''

export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export function deviceId(): string {
  if (memoryDeviceId) return memoryDeviceId
  try {
    memoryDeviceId = localStorage.getItem('townow.web.device') || crypto.randomUUID()
    localStorage.setItem('townow.web.device', memoryDeviceId)
  } catch {
    memoryDeviceId = crypto.randomUUID()
  }
  return memoryDeviceId
}

type Options = {
  method?: string
  data?: unknown
  signal?: AbortSignal
  headers?: Record<string, string>
}
export async function api<T>(
  path: string,
  options: Options = {},
  retry = true,
): Promise<T> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 10000)
  const abort = () => controller.abort()
  options.signal?.addEventListener('abort', abort, { once: true })
  if (options.signal?.aborted) controller.abort()
  try {
    const response = await fetch(`${base}${path}`, {
      credentials: 'include',
      method: options.method || 'GET',
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        'X-TowNow-Client': 'web',
        ...options.headers,
      },
      body: options.data === undefined ? undefined : JSON.stringify(options.data),
    })
    const result = await response.json().catch(() => ({}))
    if (
      response.status === 401 &&
      retry &&
      path !== '/auth/web/refresh' &&
      !path.includes('otp')
    ) {
      refreshFlight ??= api(
        '/auth/web/refresh',
        { method: 'POST', data: { deviceId: deviceId() } },
        false,
      ).finally(() => {
        refreshFlight = null
      })
      await refreshFlight
      return api<T>(path, options, false)
    }
    if (!response.ok || !result.success)
      throw new ApiError(
        typeof result.error === 'string'
          ? result.error
          : result.error?.message || 'The request could not be completed. Please retry.',
        response.status,
      )
    return result.data as T
  } catch (error) {
    if (error instanceof ApiError || options.signal?.aborted) throw error
    throw new Error(
      'Connection interrupted. Check your internet and retry; your existing tow will be recovered.',
    )
  } finally {
    clearTimeout(timeout)
    options.signal?.removeEventListener('abort', abort)
  }
}

export async function retryKey(accountId: string, body: unknown): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify(body)),
  )
  const fingerprint = Array.from(new Uint8Array(digest))
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')
  const storageKey = `townow.web.retry:${accountId}`
  let previous: { fingerprint: string; key: string; createdAt: number } | null = null
  try {
    previous = JSON.parse(sessionStorage.getItem(storageKey) || 'null')
  } catch {
    /* Invalid optional cache is discarded. */
  }
  if (previous?.fingerprint === fingerprint && previous.createdAt > Date.now() - 86400000)
    return previous.key
  const key = crypto.randomUUID()
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({ fingerprint, key, createdAt: Date.now() }),
    )
  } catch {
    /* The backend's active-trip constraint still prevents duplicates. */
  }
  return key
}

export function clearRetry(accountId: string) {
  try {
    sessionStorage.removeItem(`townow.web.retry:${accountId}`)
  } catch {
    /* Optional cache. */
  }
}
