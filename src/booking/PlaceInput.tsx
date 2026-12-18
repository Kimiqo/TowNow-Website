import { useEffect, useId, useState } from 'react'
import { api } from './api'
import type { Place } from './types'

export default function PlaceInput({
  label,
  value,
  onChange,
  onFocus,
}: {
  label: string
  value: Place | null
  onChange: (place: Place | null) => void
  onFocus: () => void
}) {
  const id = useId()
  const [query, setQuery] = useState('')
  const [suggestions, setSuggestions] = useState<Place[]>([])
  const [searching, setSearching] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    if (value || query.trim().length < 3) return
    const abort = new AbortController()
    const timer = setTimeout(() => {
      setSearching(true)
      setError('')
      void api<Place[]>(`/geo/search?q=${encodeURIComponent(query.trim())}`, {
        signal: abort.signal,
      })
        .then(setSuggestions)
        .catch(() => {
          if (!abort.signal.aborted)
            setError('Search unavailable. You can place a pin on the map instead.')
        })
        .finally(() => {
          if (!abort.signal.aborted) setSearching(false)
        })
    }, 450)
    return () => {
      clearTimeout(timer)
      abort.abort()
    }
  }, [query, value])
  const visible = !value && query.trim().length >= 3
  return (
    <div className="booking-place">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        value={value?.address || query}
        placeholder={`Search ${label.toLowerCase()}`}
        autoComplete="off"
        onFocus={onFocus}
        onChange={(event) => {
          setQuery(event.target.value)
          setSuggestions([])
          onChange(null)
        }}
        aria-describedby={`${id}-status`}
      />
      <p id={`${id}-status`} className="booking-small" aria-live="polite">
        {value
          ? 'Location selected · change the text or adjust the pin on the map.'
          : visible
            ? searching
              ? 'Searching…'
              : error ||
                (suggestions.length
                  ? 'Choose a result below.'
                  : 'No results yet. Try a landmark or use the map.')
            : 'Search in Ghana or tap the map to place a pin.'}
      </p>
      {visible && suggestions.length > 0 && (
        <ul className="booking-suggestions" aria-label={`${label} suggestions`}>
          {suggestions.map((place) => (
            <li key={`${place.latitude}:${place.longitude}:${place.address}`}>
              <button
                type="button"
                onClick={() => {
                  onChange(place)
                  setSuggestions([])
                }}
              >
                {place.address}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
