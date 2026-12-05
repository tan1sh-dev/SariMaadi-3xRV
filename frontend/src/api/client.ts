import { mock } from '../mock'
import type { AppState, Incident, ReportResponse } from './types'

/** Mock by default; set VITE_USE_MOCK=false to talk to the FastAPI backend at /api. */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

async function http<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, init)
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`)
  return (await res.json()) as T
}

const json = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
})

export const api = {
  getState: (): Promise<AppState> => (USE_MOCK ? mock.getState() : http('/state')),

  postReport: (form: FormData): Promise<ReportResponse> =>
    USE_MOCK ? mock.postReport(form) : http('/reports', { method: 'POST', body: form }),

  confirm: (incidentId: string, clean: boolean): Promise<Incident> =>
    USE_MOCK ? mock.confirm(incidentId, clean) : http(`/incidents/${incidentId}/confirm`, json({ clean })),

  reset: (): Promise<unknown> => (USE_MOCK ? mock.reset() : http('/demo/reset', { method: 'POST' })),
}
