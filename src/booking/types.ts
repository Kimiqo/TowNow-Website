export type Place = { latitude: number; longitude: number; address: string }
export type User = {
  id: string
  phone: string
  firstName: string
  lastName: string
  role: string
}
export type Trip = {
  id: string
  status: string
  updatedAt?: string
  pickupLocation: Place
  dropoffLocation: Place
  fare: number
  currency: string
  paymentStatus: string
  createdAt: string
  driver?: {
    name: string
    phone: string
    carModel?: string
    licensePlate?: string
    location?: Place
  }
}
export type Quote = {
  total: number
  currency: string
  baseFare: number
  distanceFare: number
  serviceFee: number
  distance: number
}
export type Receipt = {
  receiptNumber: string
  totalPrice: number
  paymentStatus: string
  completedAt: string
  pickupLocation: string
  dropoffLocation: string
}
export type Message = {
  id: string
  senderRole: string
  content: string
  createdAt: string
}
export type BookingDraft = {
  pickupLocation: Place
  dropoffLocation: Place
  carType: { id: string }
  serviceType: string
  notes: string
  paymentMethodType: 'cash'
}

export const finished = (status: string) => ['completed', 'cancelled'].includes(status)
export const canCancel = (status: string) =>
  !finished(status) && !['loading', 'transporting', 'in_progress'].includes(status)
export const money = (amount: number) =>
  new Intl.NumberFormat('en-GH', { style: 'currency', currency: 'GHS' }).format(amount)
export const statusCopy: Record<
  string,
  { title: string; detail: string; stage: number }
> = {
  pending: {
    title: 'Finding your tow driver',
    detail: 'We are checking nearby available drivers. Keep this page open for updates.',
    stage: 0,
  },
  accepted: {
    title: 'Your driver is assigned',
    detail: 'Your driver will head to the pickup location.',
    stage: 1,
  },
  en_route: {
    title: 'Your driver is on the way',
    detail: 'Watch the map and keep your phone nearby.',
    stage: 1,
  },
  arrived: {
    title: 'Your driver has arrived',
    detail: 'Meet your driver and confirm the vehicle and destination.',
    stage: 2,
  },
  driver_arrived: {
    title: 'Your driver has arrived',
    detail: 'Meet your driver at the pickup.',
    stage: 2,
  },
  assessing: {
    title: 'Your vehicle is being assessed',
    detail: 'Your driver is checking what the vehicle needs.',
    stage: 2,
  },
  loading: {
    title: 'Your vehicle is being loaded',
    detail: 'The driver is preparing for the tow.',
    stage: 2,
  },
  transporting: {
    title: 'Your vehicle is on the way',
    detail: 'Pay your driver in cash at drop-off.',
    stage: 3,
  },
  in_progress: {
    title: 'Your tow is in progress',
    detail: 'Pay your driver in cash at drop-off.',
    stage: 3,
  },
  completed: { title: 'Tow complete', detail: 'Your receipt is ready below.', stage: 4 },
  cancelled: {
    title: 'This tow was cancelled',
    detail: 'No active tow remains. Review your locations and try again when ready.',
    stage: 0,
  },
}

export function mergeTrip(current: Trip | null, next: Trip): Trip {
  if (current?.id === next.id && finished(current.status) && !finished(next.status))
    return current
  if (
    current?.id === next.id &&
    current.updatedAt &&
    next.updatedAt &&
    Date.parse(next.updatedAt) < Date.parse(current.updatedAt)
  )
    return current
  return next
}

export type Draft = {
  pickup: Place | null
  destination: Place | null
  car: string
  service: string
  notes: string
}
export const emptyDraft: Draft = {
  pickup: null,
  destination: null,
  car: 'sedan',
  service: 'breakdown_tow',
  notes: '',
}
