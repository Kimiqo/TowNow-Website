import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { api } from './api'
import type { Place } from './types'

type Props = {
  pickup: Place | null
  destination: Place | null
  driver?: Place
  status?: string
  selecting: 'pickup' | 'destination' | null
  onPin: (point: Place) => void
}

export default function BookingMap({
  pickup,
  destination,
  driver,
  status,
  selecting,
  onPin,
}: Props) {
  const element = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const layer = useRef<L.LayerGroup | null>(null)
  const routeLayer = useRef<L.LayerGroup | null>(null)
  const [routeError, setRouteError] = useState('')
  const pinAction = useRef(onPin)
  const selectingRef = useRef(selecting)
  useEffect(() => {
    pinAction.current = onPin
    selectingRef.current = selecting
  }, [onPin, selecting])
  useEffect(() => {
    if (!element.current) return
    const instance = L.map(element.current, { zoomControl: false }).setView(
      [5.61, -0.18],
      12,
    )
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(instance)
    L.control.zoom({ position: 'bottomright' }).addTo(instance)
    const markers = L.layerGroup().addTo(instance)
    map.current = instance
    layer.current = markers
    routeLayer.current = L.layerGroup().addTo(instance)
    instance.on('click', (event) => {
      if (!selectingRef.current) return
      if (
        event.latlng.lat < 4.7 ||
        event.latlng.lat > 11.2 ||
        event.latlng.lng < -3.3 ||
        event.latlng.lng > 1.3
      )
        return
      pinAction.current({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
        address: `Pinned ${selectingRef.current} · ${event.latlng.lat.toFixed(5)}, ${event.latlng.lng.toFixed(5)}`,
      })
    })
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(element.current)
    return () => {
      observer.disconnect()
      instance.remove()
      map.current = null
      layer.current = null
      routeLayer.current = null
    }
  }, [])
  const driverLat = driver?.latitude
  const driverLng = driver?.longitude
  const pickupLat = pickup?.latitude
  const pickupLng = pickup?.longitude
  const destinationLat = destination?.latitude
  const destinationLng = destination?.longitude
  useEffect(() => {
    const markers = layer.current
    const instance = map.current
    if (!markers || !instance) return
    markers.clearLayers()
    const add = (place: Place | null | undefined, text: string, color: string) => {
      if (!place) return
      const point: L.LatLngTuple = [place.latitude, place.longitude]
      L.circleMarker(point, {
        color: '#fff',
        weight: 3,
        fillColor: color,
        fillOpacity: 1,
        radius: 10,
      })
        .bindTooltip(text)
        .addTo(markers)
    }
    if (pickupLat !== undefined && pickupLng !== undefined)
      add({ latitude: pickupLat, longitude: pickupLng, address: '' }, 'Pickup', '#ea580c')
    if (destinationLat !== undefined && destinationLng !== undefined)
      add(
        { latitude: destinationLat, longitude: destinationLng, address: '' },
        'Destination',
        '#15803d',
      )
    if (driverLat !== undefined && driverLng !== undefined)
      add(
        { latitude: driverLat, longitude: driverLng, address: '' },
        'Your driver',
        '#1d4ed8',
      )
  }, [pickupLat, pickupLng, destinationLat, destinationLng, driverLat, driverLng])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const points: L.LatLngTuple[] = []
    if (pickupLat !== undefined && pickupLng !== undefined)
      points.push([pickupLat, pickupLng])
    if (destinationLat !== undefined && destinationLng !== undefined)
      points.push([destinationLat, destinationLng])
    if (points.length > 1) instance.fitBounds(points, { padding: [45, 45], maxZoom: 15 })
    else if (points.length) instance.setView(points[0], 14)
  }, [pickupLat, pickupLng, destinationLat, destinationLng])

  const approaching = ['accepted', 'en_route'].includes(status || '')
  const towing = ['transporting', 'in_progress'].includes(status || '')
  const useDriver =
    (approaching || towing) && driverLat !== undefined && driverLng !== undefined
  // Route updates follow roughly 100 m movement, rather than every GPS fix.
  const fromLat = useDriver ? Math.round(driverLat * 1000) / 1000 : pickupLat
  const fromLng = useDriver ? Math.round(driverLng * 1000) / 1000 : pickupLng
  const toLat = approaching && useDriver ? pickupLat : destinationLat
  const toLng = approaching && useDriver ? pickupLng : destinationLng
  useEffect(() => {
    const routes = routeLayer.current
    if (!routes) return
    routes.clearLayers()
    if (
      fromLat === undefined ||
      fromLng === undefined ||
      toLat === undefined ||
      toLng === undefined
    )
      return
    const abort = new AbortController()
    void api<{ coordinates: [number, number][] }>(
      `/geo/route?fromLat=${fromLat}&fromLng=${fromLng}&toLat=${toLat}&toLng=${toLng}`,
      { signal: abort.signal },
    )
      .then((route) => {
        if (!abort.signal.aborted) {
          setRouteError('')
          L.polyline(
            route.coordinates.map(([longitude, latitude]) => [latitude, longitude]),
            { color: '#ea580c', weight: 5, opacity: 0.9 },
          ).addTo(routes)
        }
      })
      .catch(() => {
        if (!abort.signal.aborted)
          setRouteError(
            'Road directions are unavailable. Pickup and destination pins remain visible.',
          )
      })
    return () => abort.abort()
  }, [fromLat, fromLng, toLat, toLng])
  return (
    <section
      className="booking-map-region"
      aria-label="Pickup, destination and driver map"
    >
      <div ref={element} className="booking-map" />
      <p className="booking-map-hint">
        {routeError ||
          (selecting
            ? `Tap the map to place your ${selecting} pin`
            : 'Orange: pickup · Green: destination · Blue: driver')}
      </p>
    </section>
  )
}
