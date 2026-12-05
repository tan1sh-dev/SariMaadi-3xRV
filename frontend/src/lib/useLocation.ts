import { useEffect, useState } from 'react'

export type Fix = { lat: number; lng: number; accuracy: number; at: number }

export type LocationState =
  | { kind: 'waiting' }
  | { kind: 'ok'; fix: Fix }
  | { kind: 'denied' }
  | { kind: 'unavailable'; message: string }

/** Watches GPS while mounted. Camera and GPS both need HTTPS on phones (or localhost). */
export function useLocation(): LocationState {
  const [loc, setLoc] = useState<LocationState>({ kind: 'waiting' })

  useEffect(() => {
    if (!('geolocation' in navigator)) {
      setLoc({ kind: 'unavailable', message: 'This browser has no GPS access' })
      return
    }
    const id = navigator.geolocation.watchPosition(
      (p) =>
        setLoc({
          kind: 'ok',
          fix: { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy, at: p.timestamp },
        }),
      (err) =>
        setLoc(err.code === err.PERMISSION_DENIED ? { kind: 'denied' } : { kind: 'unavailable', message: err.message }),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [])

  return loc
}
