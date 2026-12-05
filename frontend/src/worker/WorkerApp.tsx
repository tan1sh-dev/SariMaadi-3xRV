import { useCallback, useState } from 'react'
import { api, USE_MOCK } from '../api/client'
import type { AfterResponse, AppState, Incident, Job } from '../api/types'
import { Icon } from '../components/Icon'
import { typeKey, useT } from '../i18n'
import { formatDistance, metres } from '../lib/geo'
import { useAppState } from '../lib/useAppState'
import { useLocation, type Fix } from '../lib/useLocation'
import { ActiveJob } from './ActiveJob'
import { ACTIVE, WORKER, WORKER_ID, estMinutes } from './jobInfo'
import { RequestSheet } from './RequestSheet'
import { Verify } from './Verify'

type Tab = 'jobs' | 'earnings' | 'profile'
type View =
  | { kind: 'tabs' }
  | { kind: 'job'; jobId: string }
  | { kind: 'verify'; jobId: string; photoUrl: string; res: AfterResponse | null; attempt: number }

export function WorkerApp() {
  const { t, lang, setLang } = useT()
  const { state, refresh } = useAppState()
  const loc = useLocation()
  const [demoFix, setDemoFix] = useState<Fix | null>(null)
  const [online, setOnline] = useState(() => localStorage.getItem('sarimaadi.online') !== 'false')
  const [tab, setTab] = useState<Tab>('jobs')
  const [view, setView] = useState<View>({ kind: 'tabs' })
  const [skipped, setSkipped] = useState<Set<string>>(new Set())
  const [pinned, setPinned] = useState<string | null>(null) // offer the worker tapped in the list
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<Record<string, AfterResponse>>({})
  const [notice, setNotice] = useState<string | null>(null)

  const fix = demoFix ?? (loc.kind === 'ok' ? loc.fix : null)
  const incOf = (job: Job) => state?.incidents.find((i) => i.id === job.incident_id)
  const distTo = (inc: Incident) => (fix ? metres([fix.lat, fix.lng], [inc.lat, inc.lng]) : null)

  const mine = state?.jobs.filter((j) => j.worker_id === WORKER_ID) ?? []
  const active = mine.find((j) => ACTIVE.has(j.status))
  const open = (state?.jobs ?? []).filter((j) => j.status === 'posted')
  const paidJobs = mine.filter((j) => j.status === 'paid' && j.payout)
  const earned = paidJobs.reduce((s, j) => s + (j.payout?.amount ?? 0), 0)
  const offer =
    online && !active && view.kind === 'tabs'
      ? (open.find((j) => j.id === pinned) ?? open.find((j) => !skipped.has(j.id)))
      : undefined

  const toggleOnline = () => {
    localStorage.setItem('sarimaadi.online', String(!online))
    setOnline(!online)
  }

  const skip = useCallback((id: string) => {
    setSkipped((s) => new Set(s).add(id))
    setPinned(null)
  }, [])

  async function accept(job: Job) {
    setBusy(true)
    setPinned(null)
    try {
      await api.accept(job.id, WORKER_ID)
      await refresh()
      setView({ kind: 'job', jobId: job.id })
    } catch {
      setNotice(t('w_taken'))
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  function form(blob: Blob): FormData {
    const f = new FormData()
    f.append('photo', blob, 'proof.jpg')
    f.append('lat', String(fix?.lat ?? 0))
    f.append('lng', String(fix?.lng ?? 0))
    return f
  }

  async function before(jobId: string, blob: Blob) {
    const res = await api.before(jobId, form(blob))
    await refresh()
    return res.ok
  }

  async function after(jobId: string, blob: Blob, photoUrl: string) {
    const attempt = Date.now()
    setView({ kind: 'verify', jobId, photoUrl, res: null, attempt })
    const res = await api.after(jobId, form(blob))
    setFailed((f) => ({ ...f, [jobId]: res }))
    await refresh()
    setView((v) => (v.kind === 'verify' && v.attempt === attempt ? { ...v, res } : v))
  }

  // ---------- full-screen views ----------

  if (view.kind === 'verify') {
    return (
      <Verify
        key={view.attempt}
        photoUrl={view.photoUrl}
        res={view.res}
        onRetake={() => setView({ kind: 'job', jobId: view.jobId })}
        onDone={() => setView({ kind: 'tabs' })}
      />
    )
  }

  if (view.kind === 'job' && state) {
    const job = state.jobs.find((j) => j.id === view.jobId)
    const inc = job && incOf(job)
    if (job && inc) {
      const last = failed[job.id]
      return (
        <>
          <ActiveJob
            job={job}
            incident={inc}
            fix={fix}
            lastChecks={job.status === 'rejected' && last ? last.checks : null}
            onBack={() => setView({ kind: 'tabs' })}
            onBefore={(blob) => before(job.id, blob)}
            onAfter={(blob, url) => after(job.id, blob, url)}
          />
          {USE_MOCK && <DemoLocation inc={inc} fix={fix} onSet={setDemoFix} />}
        </>
      )
    }
  }

  // ---------- tabs ----------

  return (
    <div className="w-app">
      <header className="w-top">
        <div className="w-top__who">
          <span className="avatar">{WORKER.name[0]}</span>
          <div>
            <strong>{WORKER.name}</strong>
            <span>{t('w_partner')}</span>
          </div>
        </div>
        <button className={`toggle ${online ? 'on' : ''}`} onClick={toggleOnline} aria-pressed={online}>
          <span className="toggle__knob" />
          {online ? t('w_online') : t('w_offline')}
        </button>
      </header>

      <div className="w-body">
        {tab === 'jobs' && (
          <JobsTab
            state={state}
            online={online}
            active={active}
            open={open}
            earned={earned}
            doneCount={paidJobs.length}
            distTo={distTo}
            notice={notice}
            onOpen={(id) => setView({ kind: 'job', jobId: id })}
            onOffer={setPinned}
          />
        )}
        {tab === 'earnings' && <EarningsTab state={state} paid={paidJobs} total={earned} />}
        {tab === 'profile' && (
          <section className="w-section">
            <div className="w-card profile">
              <span className="avatar avatar--lg">{WORKER.name[0]}</span>
              <strong>{WORKER.name}</strong>
              <span className="muted">{WORKER.phone}</span>
            </div>
            <ul className="w-card badges">
              <li><Icon name="shield" size={18} /> {t('w_verified')}</li>
              <li><Icon name="check" size={18} /> {t('w_insured')}</li>
              <li><Icon name="wallet" size={18} /> UPI · {WORKER.upi}</li>
            </ul>
            <button className="w-card lang-row" onClick={() => setLang(lang === 'en' ? 'kn' : 'en')}>
              <Icon name="globe" size={18} />
              <span>{t('w_language')}</span>
              <strong>{lang === 'en' ? 'English' : 'ಕನ್ನಡ'}</strong>
            </button>
          </section>
        )}
      </div>

      <nav className="tabbar">
        {(
          [
            ['jobs', 'briefcase', 'w_tabJobs'],
            ['earnings', 'wallet', 'w_tabEarnings'],
            ['profile', 'user', 'w_tabProfile'],
          ] as const
        ).map(([k, icon, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            <Icon name={icon} size={22} />
            {t(label)}
          </button>
        ))}
      </nav>

      {offer && incOf(offer) && (
        <RequestSheet
          key={offer.id}
          job={offer}
          incident={incOf(offer)!}
          distance={distTo(incOf(offer)!)}
          busy={busy}
          onAccept={() => accept(offer)}
          onSkip={() => skip(offer.id)}
        />
      )}
    </div>
  )
}

// ---------- jobs tab ----------

interface JobsTabProps {
  state: AppState | null
  online: boolean
  active: Job | undefined
  open: Job[]
  earned: number
  doneCount: number
  distTo: (inc: Incident) => number | null
  notice: string | null
  onOpen: (jobId: string) => void
  onOffer: (jobId: string) => void
}

function JobsTab({ state, online, active, open, earned, doneCount, distTo, notice, onOpen, onOffer }: JobsTabProps) {
  const { t } = useT()
  const inc = (j: Job) => state?.incidents.find((i) => i.id === j.incident_id)
  const activeInc = active && inc(active)

  return (
    <section className="w-section">
      <div className="today">
        <div>
          <span className="eyebrow">{t('w_today')}</span>
          <strong>₹{earned.toLocaleString('en-IN')}</strong>
        </div>
        <span className="today__jobs">{doneCount === 1 ? t('w_jobsDoneOne') : t('w_jobsDone', { n: doneCount })}</span>
      </div>

      {notice && <p className="notice notice--bad">{notice}</p>}

      {active && activeInc && (
        <>
          <h2 className="w-h">{t('w_current')}</h2>
          <button className="w-card job-card job-card--active" onClick={() => onOpen(active.id)}>
            <img src={activeInc.photo ?? ''} alt="" />
            <span className="job-card__body">
              <strong>{t(typeKey(activeInc.type))}</strong>
              <small className="truncate">{activeInc.address}</small>
            </span>
            <span className="btn btn--primary btn--sm">{t('w_continue')}</span>
          </button>
        </>
      )}

      {!state ? null : !online ? (
        <div className="empty">
          <Icon name="briefcase" size={22} />
          <p>{t('w_offlineHint')}</p>
        </div>
      ) : (
        <>
          <h2 className="w-h">{t('w_jobsNear')}</h2>
          {open.length === 0 ? (
            <div className="empty">
              <Icon name="briefcase" size={22} />
              <p>{t('w_noJobs')}</p>
            </div>
          ) : (
            <ul className="list">
              {open.map((j) => {
                const i = inc(j)
                if (!i) return null
                const d = distTo(i)
                return (
                  <li key={j.id}>
                    <button className="w-card job-card" onClick={() => !active && onOffer(j.id)} disabled={Boolean(active)}>
                      <img src={i.photo ?? ''} alt="" />
                      <span className="job-card__body">
                        <strong>{t(typeKey(i.type))}</strong>
                        <small className="truncate">{i.address}</small>
                        <small>
                          {d != null && <>{formatDistance(d)} · </>}
                          {t('w_estTime', { n: estMinutes(i) })}
                        </small>
                      </span>
                      <span className="job-card__price">₹{j.price}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

// ---------- earnings tab ----------

function EarningsTab({ state, paid, total }: { state: AppState | null; paid: Job[]; total: number }) {
  const { t } = useT()
  return (
    <section className="w-section">
      <div className="today today--big">
        <div>
          <span className="eyebrow">{t('w_earningsTitle')}</span>
          <strong>₹{total.toLocaleString('en-IN')}</strong>
        </div>
        <span className="today__jobs">{paid.length === 1 ? t('w_jobsDoneOne') : t('w_jobsDone', { n: paid.length })}</span>
      </div>
      <h2 className="w-h">{t('w_paidJobs')}</h2>
      {paid.length === 0 ? (
        <div className="empty">
          <Icon name="wallet" size={22} />
          <p>{t('w_noEarnings')}</p>
        </div>
      ) : (
        <ul className="w-card ledger">
          {paid.map((j) => {
            const i = state?.incidents.find((x) => x.id === j.incident_id)
            return (
              <li key={j.id}>
                <span>
                  <strong>{i ? t(typeKey(i.type)) : j.id}</strong>
                  <small>{j.payout?.upi_ref}</small>
                </span>
                <em>+₹{j.payout?.amount}</em>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

// ---------- mock-only helper: the browser has no real GPS near the demo jobs ----------

function DemoLocation({ inc, fix, onSet }: { inc: Incident; fix: Fix | null; onSet: (f: Fix | null) => void }) {
  return (
    <div className="demo-loc">
      <span>Mock GPS{fix ? ` · ${formatDistance(metres([fix.lat, fix.lng], [inc.lat, inc.lng]))}` : ''}</span>
      <button onClick={() => onSet({ lat: inc.lat + 0.00015, lng: inc.lng, accuracy: 10, at: Date.now() })}>At spot</button>
      <button onClick={() => onSet({ lat: inc.lat + 0.004, lng: inc.lng, accuracy: 10, at: Date.now() })}>Far away</button>
    </div>
  )
}
