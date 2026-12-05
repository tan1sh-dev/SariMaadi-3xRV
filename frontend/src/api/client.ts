import { mock } from '../mock'
import type { AfterResponse, AppState, Check, Incident, Job, ReportResponse } from './types'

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

  accept: (jobId: string, workerId: string): Promise<Job> =>
    USE_MOCK ? mock.accept(jobId, workerId) : http(`/jobs/${jobId}/accept`, json({ worker_id: workerId })),

  before: (jobId: string, form: FormData): Promise<{ ok: boolean; checks: Check[] }> =>
    USE_MOCK ? mock.before(jobId, form) : http(`/jobs/${jobId}/before`, { method: 'POST', body: form }),

  after: (jobId: string, form: FormData): Promise<AfterResponse> =>
    USE_MOCK ? mock.after(jobId, form) : http(`/jobs/${jobId}/after`, { method: 'POST', body: form }),

  reset: (): Promise<unknown> => (USE_MOCK ? mock.reset() : http('/demo/reset', { method: 'POST' })),
}
