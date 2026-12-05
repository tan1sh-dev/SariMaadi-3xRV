// Types for API contract v1 (PLAN.md). Keep in step with the contract.

export type IncidentType = 'garbage' | 'drain' | 'pothole' | 'debris' | 'other'

export type IncidentStatus =
  | 'open'
  | 'planned'
  | 'posted'
  | 'accepted'
  | 'before_taken'
  | 'checking'
  | 'paid'
  | 'review'
  | 'rejected'
  | 'redo'

export interface Incident {
  id: string
  type: IncidentType
  title: string
  address: string
  lat: number
  lng: number
  status: IncidentStatus
  reports: number
  age_days: number
  severity: number
  near_school: boolean
  flood_spot: boolean
  rain_risk: boolean
  zero_report: boolean
  fairness_weight: number
  priority: number
  price: number
  why: string[]
  photo: string | null
  job_id: string | null
}

export interface Check {
  layer: 'geofence' | 'reuse' | 'same_scene' | 'clean' | 'ai_judgement' | string
  ok: boolean | null
  detail: string
}

export interface Job {
  id: string
  incident_id: string
  price: number
  status: IncidentStatus
  worker_id: string | null
  before_photo: string | null
  after_photo: string | null
  check: { result: 'paid' | 'review' | 'rejected'; checks: Check[] } | null
  payout: { amount: number; upi_ref: string } | null
}

export interface PlanPick {
  selected: string[]
  cost: number
  priority: number
}

export interface AppState {
  ward: { name: string; budget: number; center: [number, number] }
  forecast: { rain_mm_24h: number; source: string }
  incidents: Incident[]
  jobs: Job[]
  plan: { budget: number; optimised: PlanPick; simple_sort: PlanPick } | null
  review_queue: string[]
  record: { job_id: string; result: string; reason: string; at: string }[]
}

export interface Detection {
  cls: string
  conf: number
  box: [number, number, number, number] // normalised x1,y1,x2,y2
}

export interface ReportResponse {
  report_id: string
  incident_id: string
  merged: boolean
  ai: {
    type: IncidentType
    severity: number
    confidence: number
    source: string
    detections: Detection[]
    summary: string
    transcript_en: string | null
  }
}

export interface AfterResponse {
  result: 'paid' | 'review' | 'rejected'
  checks: Check[]
  payout: { amount: number; upi_ref: string } | null
}
