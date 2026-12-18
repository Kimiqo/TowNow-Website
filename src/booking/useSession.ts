import { createContext, useContext } from 'react'
import type { User } from './types'

type Session = {
  user: User | null
  loading: boolean
  error: string
  reload: () => Promise<void>
  verify: (session: string, code: string, firstName: string) => Promise<void>
  logout: () => Promise<void>
}
export const Context = createContext<Session | null>(null)
export function useSession() {
  const session = useContext(Context)
  if (!session) throw new Error('SessionProvider is missing.')
  return session
}
