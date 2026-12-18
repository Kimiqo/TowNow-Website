import { useState } from 'react'
import { SessionProvider } from '../booking/SessionContext'
import { useSession } from '../booking/useSession'
import BookingExperience from '../booking/BookingExperience'
import { emptyDraft } from '../booking/types'
import type { Draft } from '../booking/types'
import '../booking/booking.css'

function Workspace() {
  const session = useSession()
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const logout = async () => {
    await session.logout()
    setDraft(emptyDraft)
  }
  return (
    <BookingExperience
      key={session.user?.id || 'guest'}
      draft={draft}
      onDraft={setDraft}
      onLogout={logout}
    />
  )
}

export default function BookPage() {
  return (
    <SessionProvider>
      <Workspace />
    </SessionProvider>
  )
}
