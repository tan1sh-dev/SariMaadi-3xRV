// In-browser mock of the backend, following API contract v1 (PLAN.md).
// Used until the real FastAPI backend is reachable. Switch off with VITE_USE_MOCK=false.
//
// To show the whole resident journey without a worker, an incident the resident
// reported here moves one step forward every STEP_MS: planned → posted → accepted →
// before_taken → checking → paid.

import type { AfterResponse, AppState, Check, Incident, IncidentType, Job, ReportResponse } from './api/types'
import { GEOFENCE_M, metres } from './lib/geo'
import { scene } from './lib/scene'

const STEP_MS = 12_000
const KEY = 'sarimaadi.mock.v2'
const CENTER: [number, number] = [12.9237, 77.4987]

const FLOW: Incident['status'][] = ['open', 'planned', 'posted', 'accepted', 'before_taken', 'checking', 'paid']

interface MockDb {
  state: AppState
  createdAt: Record<string, number> // incident id → when this browser reported it
  seq: number
}

function blankIncident(p: Partial<Incident> & Pick<Incident, 'id' | 'type' | 'title' | 'address' | 'lat' | 'lng'>): Incident {
  return {
    status: 'open',
    reports: 1,
    age_days: 0,
    severity: 0.5,
    near_school: false,
    flood_spot: false,
    rain_risk: false,
    zero_report: false,
    fairness_weight: 1,
    priority: 40,
    price: 450,
    why: [],
    photo: null,
    job_id: null,
    ...p,
  }
}

function seed(): MockDb {
  const incidents: Incident[] = [
    blankIncident({
      id: 'i_1', type: 'drain', title: 'Blocked drain inlet', address: 'Mysore Road service lane, near bus stop',
      lat: CENTER[0] + 0.0021, lng: CENTER[1] + 0.0012, reports: 3, age_days: 2, severity: 0.8,
      near_school: true, flood_spot: true, rain_risk: true, priority: 87, price: 600, status: 'posted', job_id: 'j_1',
      why: ['Past flood spot (2020 list)', '42 mm rain forecast', 'School within 200 m'], photo: scene('drain'),
    }),
    blankIncident({
      id: 'i_2', type: 'garbage', title: 'Garbage pile on footpath', address: 'RV University gate 2, footpath',
      lat: CENTER[0] - 0.0009, lng: CENTER[1] + 0.0016, reports: 6, age_days: 4, severity: 0.7,
      priority: 72, price: 450, status: 'paid', job_id: 'j_2', photo: scene('garbage'),
      why: ['6 reports', 'Open 4 days'],
    }),
    blankIncident({
      id: 'i_3', type: 'pothole', title: 'Pothole near junction', address: 'Kengeri Satellite Town, 3rd cross',
      lat: CENTER[0] + 0.0032, lng: CENTER[1] - 0.0021, reports: 2, age_days: 1, severity: 0.5,
      priority: 48, price: 500, photo: scene('pothole'), why: ['2 reports'],
    }),
    blankIncident({
      id: 'i_4', type: 'garbage', title: 'Litter near canteen', address: 'RV University, behind the main canteen',
      lat: CENTER[0] + 0.0004, lng: CENTER[1] + 0.0005, reports: 4, age_days: 3, severity: 0.6,
      priority: 68, price: 450, status: 'posted', job_id: 'j_4', photo: scene('garbage'),
      why: ['4 reports', 'Open 3 days', 'Busy walkway'],
    }),
  ]
  const posted = (id: string, incident_id: string, price: number): Job => ({
    id, incident_id, price, status: 'posted', worker_id: null,
    before_photo: null, after_photo: null, check: null, payout: null,
  })
  const jobs: Job[] = [
    posted('j_1', 'i_1', 600),
    posted('j_4', 'i_4', 450),
    {
      id: 'j_2', incident_id: 'i_2', price: 450, status: 'paid', worker_id: 'w_ravi',
      before_photo: scene('garbage'), after_photo: scene('clean'),
      check: {
        result: 'paid',
        checks: [
          { layer: 'geofence', ok: true, detail: '18 m from the job' },
          { layer: 'reuse', ok: true, detail: 'No match among 42 stored photos' },
          { layer: 'same_scene', ok: true, detail: 'ORB match 0.61' },
          { layer: 'clean', ok: true, detail: 'Garbage boxes: before 4, after 0' },
          { layer: 'ai_judgement', ok: true, detail: 'Same place, fixed (0.91)' },
        ],
      },
      payout: { amount: 450, upi_ref: 'DEMO-UPI-4790' },
    },
  ]
  return {
    seq: 20,
    createdAt: {},
    state: {
      ward: { name: 'Ward (GBA, demo)', budget: 3000, center: CENTER },
      forecast: { rain_mm_24h: 42, source: 'open-meteo' },
      incidents,
      jobs,
      plan: null,
      review_queue: [],
      record: [{ job_id: 'j_2', result: 'paid', reason: 'All 5 checks passed', at: new Date().toISOString() }],
    },
  }
}

let db: MockDb = load()

function load(): MockDb {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw) as MockDb
  } catch {
    /* fall through to seed */
  }
  return seed()
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(db))
  } catch {
    // Photos can overflow localStorage; the mock still works for this session.
  }
}

function delay<T>(value: T, ms = 450): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms))
}

/** Move this browser's own reports along the flow, so the status screens can be seen. */
function advance() {
  const now = Date.now()
  for (const inc of db.state.incidents) {
    const t = db.createdAt[inc.id]
    if (!t || inc.status === 'paid' || inc.status === 'redo') continue
    const step = Math.min(FLOW.length - 1, Math.floor((now - t) / STEP_MS))
    const target = FLOW[step]
    if (FLOW.indexOf(inc.status) >= step) continue
    inc.status = target
    if (step >= FLOW.indexOf('posted') && !inc.job_id) {
      const job: Job = {
        id: `j_${++db.seq}`, incident_id: inc.id, price: inc.price, status: target, worker_id: null,
        before_photo: null, after_photo: null, check: null, payout: null,
      }
      db.state.jobs.push(job)
      inc.job_id = job.id
    }
    const job = db.state.jobs.find((j) => j.id === inc.job_id)
    if (!job) continue
    job.status = target
    if (target === 'accepted') job.worker_id = 'w_ravi'
    if (FLOW.indexOf(target) >= FLOW.indexOf('before_taken')) job.before_photo = inc.photo
    if (target === 'paid') {
      job.after_photo = inc.type === 'drain' ? scene('drain_clean') : scene('clean')
      job.check = {
        result: 'paid',
        checks: [
          { layer: 'geofence', ok: true, detail: '22 m from the job' },
          { layer: 'reuse', ok: true, detail: 'No match among 43 stored photos' },
          { layer: 'same_scene', ok: true, detail: 'ORB match 0.58' },
          { layer: 'clean', ok: true, detail: 'Garbage boxes: before 3, after 0' },
          { layer: 'ai_judgement', ok: true, detail: 'Same place, fixed (0.89)' },
        ],
      }
      job.payout = { amount: inc.price, upi_ref: `DEMO-UPI-${4800 + db.seq}` }
    }
  }
}

function jobAndIncident(jobId: string) {
  const job = db.state.jobs.find((j) => j.id === jobId)
  const inc = db.state.incidents.find((i) => i.id === job?.incident_id)
  if (!job || !inc) throw new Error('Unknown job')
  return { job, inc }
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(String(r.result))
    r.onerror = () => reject(r.error)
    r.readAsDataURL(file)
  })
}

export const mock = {
  async getState(): Promise<AppState> {
    advance()
    save()
    return delay(db.state, 120)
  },

  async postReport(form: FormData): Promise<ReportResponse> {
    const photo = form.get('photo') as Blob
    const lat = Number(form.get('lat'))
    const lng = Number(form.get('lng'))
    const type: IncidentType = 'garbage' // the real backend classifies with YOLO + Gemini
    const photoUrl = await readAsDataUrl(photo)

    const near = db.state.incidents.find(
      (i) => i.type === type && i.status !== 'paid' && metres([i.lat, i.lng], [lat, lng]) <= 50,
    )
    let inc: Incident
    if (near) {
      near.reports += 1
      inc = near
    } else {
      inc = blankIncident({
        id: `i_${++db.seq}`, type, title: 'Garbage pile', address: 'Near your location',
        lat, lng, photo: photoUrl, severity: 0.7, priority: 55, why: ['New report'],
      })
      db.state.incidents.push(inc)
      db.createdAt[inc.id] = Date.now()
    }
    save()
    return delay<ReportResponse>(
      {
        report_id: `r_${++db.seq}`,
        incident_id: inc.id,
        merged: Boolean(near),
        ai: {
          type,
          severity: 0.7,
          confidence: 0.87,
          source: 'yolo+gemini',
          detections: [
            { cls: 'garbage', conf: 0.87, box: [0.18, 0.34, 0.72, 0.86] },
            { cls: 'garbage', conf: 0.64, box: [0.7, 0.5, 0.9, 0.78] },
          ],
          summary: 'Mixed waste pile on footpath, about 1 auto-tipper load',
          transcript_en: null,
        },
      },
      1600,
    )
  },

  async confirm(incidentId: string, clean: boolean): Promise<Incident> {
    const inc = db.state.incidents.find((i) => i.id === incidentId)
    if (!inc) throw new Error('Unknown incident')
    if (!clean) {
      inc.status = 'redo'
    }
    save()
    return delay(inc)
  },

  async accept(jobId: string, workerId: string): Promise<Job> {
    const { job, inc } = jobAndIncident(jobId)
    if (job.status !== 'posted') throw new Error('Job already taken')
    job.status = inc.status = 'accepted'
    job.worker_id = workerId
    save()
    return delay(job)
  },

  async before(jobId: string, form: FormData): Promise<{ ok: boolean; checks: Check[] }> {
    const { job, inc } = jobAndIncident(jobId)
    const d = metres([inc.lat, inc.lng], [Number(form.get('lat')), Number(form.get('lng'))])
    const geofence: Check = { layer: 'geofence', ok: d <= GEOFENCE_M, detail: `${Math.round(d)} m from the job` }
    if (geofence.ok) {
      job.before_photo = await readAsDataUrl(form.get('photo') as Blob)
      job.status = inc.status = 'before_taken'
      save()
    }
    return delay({ ok: Boolean(geofence.ok), checks: [geofence] }, 900)
  },

  /** Runs the proof layers in order; once one fails the rest are skipped, like the real pipeline. */
  async after(jobId: string, form: FormData): Promise<AfterResponse> {
    const { job, inc } = jobAndIncident(jobId)
    const photo = await readAsDataUrl(form.get('photo') as Blob)
    const d = metres([inc.lat, inc.lng], [Number(form.get('lat')), Number(form.get('lng'))])
    const layers: [Check['layer'], boolean, string][] = [
      ['geofence', d <= GEOFENCE_M, `${Math.round(d)} m from the job`],
      ['reuse', photo !== job.before_photo, photo === job.before_photo ? 'Same image as the before photo' : `No match among ${40 + db.seq} stored photos`],
      ['same_scene', true, 'ORB match 0.61'],
      ['clean', true, 'Garbage boxes: before 4, after 0'],
      ['ai_judgement', true, 'Same place, fixed (0.91)'],
    ]
    const checks: Check[] = []
    let failed = false
    for (const [layer, ok, detail] of layers) {
      if (failed) checks.push({ layer, ok: null, detail: 'Skipped: earlier check failed' })
      else {
        checks.push({ layer, ok, detail })
        failed = !ok
      }
    }
    const result: AfterResponse['result'] = failed ? 'rejected' : 'paid'
    const payout = failed ? null : { amount: job.price, upi_ref: `DEMO-UPI-${4800 + ++db.seq}` }
    job.check = { result, checks }
    job.payout = payout
    if (!failed) job.after_photo = photo
    job.status = inc.status = result
    db.state.record.unshift({
      job_id: job.id, result, at: new Date().toISOString(),
      reason: failed ? checks.find((c) => c.ok === false)!.detail : 'All 5 checks passed',
    })
    save()
    return delay({ result, checks, payout }, 2600)
  },

  async reset(): Promise<void> {
    db = seed()
    save()
  },
}
