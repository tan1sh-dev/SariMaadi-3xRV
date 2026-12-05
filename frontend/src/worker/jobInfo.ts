import type { Incident } from '../api/types'

/** Rough time a job takes, shown on the offer card like a service duration. */
export function estMinutes(inc: Incident): number {
  const base = { garbage: 35, drain: 50, pothole: 45, debris: 60, other: 40 }[inc.type]
  return Math.round((base * (0.7 + inc.severity * 0.6)) / 5) * 5
}

export const WORKER_ID = 'w_ravi'
export const WORKER = { name: 'Ravi Kumar', phone: '+91 98450 ••• 21', upi: 'ravi@upi', since: 'Nov 2026' }

/** Jobs this worker still has to finish. */
export const ACTIVE = new Set(['accepted', 'before_taken', 'rejected', 'checking'])

export function mapsLink(inc: Incident): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${inc.lat},${inc.lng}`
}
