// The resident has no login (identity = this phone). Their own reports and
// confirmations are remembered on the device; status comes from GET /api/state.

export interface MyReport {
  report_id: string
  incident_id: string
  at: string
  merged: boolean
  summary: string
  confirmed?: 'clean' | 'dirty'
}

const KEY = 'sarimaadi.myReports'
const ID_KEY = 'sarimaadi.reporterId'

export function reporterId(): string {
  let id = localStorage.getItem(ID_KEY)
  if (!id) {
    id = `res_${Math.random().toString(36).slice(2, 10)}`
    localStorage.setItem(ID_KEY, id)
  }
  return id
}

export function loadMyReports(): MyReport[] {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '[]') as MyReport[]
  } catch {
    return []
  }
}

export function saveMyReports(list: MyReport[]) {
  localStorage.setItem(KEY, JSON.stringify(list))
}
