import { useState } from 'react'
import type { Check, Incident, Job } from '../api/types'
import { CameraSheet } from '../components/CameraSheet'
import { Icon } from '../components/Icon'
import { typeKey, useT } from '../i18n'
import { GEOFENCE_M, formatDistance, metres } from '../lib/geo'
import type { Fix } from '../lib/useLocation'
import { estMinutes, mapsLink } from './jobInfo'

interface Props {
  job: Job
  incident: Incident
  fix: Fix | null
  lastChecks: Check[] | null // result of the last failed attempt, if any
  onBack: () => void
  onBefore: (blob: Blob) => Promise<boolean>
  onAfter: (blob: Blob, url: string) => void
}

export function ActiveJob({ job, incident, fix, lastChecks, onBack, onBefore, onAfter }: Props) {
  const { t } = useT()
  const [camera, setCamera] = useState<'before' | 'after' | null>(null)
  const [uploading, setUploading] = useState(false)
  const [outside, setOutside] = useState<number | null>(null)
  // A rejected after photo keeps the checklist done; only the photo is retaken.
  const [ticks, setTicks] = useState(() => [0, 1, 2].map(() => job.status === 'rejected'))

  const distance = fix ? metres([fix.lat, fix.lng], [incident.lat, incident.lng]) : null
  const inside = distance != null && distance <= GEOFENCE_M
  const beforeDone = job.status !== 'accepted'
  const allTicked = ticks.every(Boolean)
  const current = !inside && !beforeDone ? 0 : !beforeDone ? 1 : !allTicked ? 2 : 3

  async function captured(blob: Blob, url: string) {
    const which = camera
    setCamera(null)
    if (which === 'after') return onAfter(blob, url)
    setUploading(true)
    setOutside(null)
    const ok = await onBefore(blob)
    setUploading(false)
    if (!ok) setOutside(distance)
  }

  if (camera) {
    return (
      <CameraSheet
        hint={camera === 'before' ? t('w_beforeHint') : t('w_afterHint')}
        topRight={
          <div className={`chip chip--glass ${inside ? 'chip--ok' : ''}`}>
            <Icon name="pin" size={16} />
            {distance != null ? formatDistance(distance) : t('findingLocation')}
          </div>
        }
        onClose={() => setCamera(null)}
        onCapture={captured}
      />
    )
  }

  const stepClass = (i: number) => (i < current ? 'done' : i === current ? 'now' : '')

  return (
    <div className="w-screen">
      <header className="w-top w-top--job">
        <button className="icon-btn" onClick={onBack} aria-label={t('back')}>
          <Icon name="chevronLeft" />
        </button>
        <div className="w-top__title">
          <strong>{t(typeKey(incident.type))}</strong>
          <span>
            ₹{job.price} · {t('w_estTime', { n: estMinutes(incident) })}
          </span>
        </div>
      </header>

      <section className="w-card w-card--place">
        <img src={incident.photo ?? ''} alt="" />
        <div>
          <strong>{incident.title}</strong>
          <p className="muted with-icon">
            <Icon name="pin" size={15} /> {incident.address}
          </p>
        </div>
      </section>

      <ol className="jobsteps">
        {/* 1. reach */}
        <li className={stepClass(0)}>
          <span className="jobsteps__dot">{current > 0 ? <Icon name="check" size={14} /> : 1}</span>
          <div className="jobsteps__body">
            <strong>{t('w_step1')}</strong>
            <p className={`muted ${inside ? 'ok-text' : ''}`}>
              {distance == null
                ? t('findingLocation')
                : inside
                  ? t('w_insideZone')
                  : t('w_distanceNow', { d: formatDistance(distance) })}
            </p>
            {!inside && !beforeDone && (
              <>
                <p className="muted small">{t('w_needZone', { n: GEOFENCE_M })}</p>
                <a className="btn btn--outline btn--sm" href={mapsLink(incident)} target="_blank" rel="noreferrer">
                  <Icon name="navigate" size={16} /> {t('w_navigate')}
                </a>
              </>
            )}
          </div>
        </li>

        {/* 2. before photo */}
        <li className={stepClass(1)}>
          <span className="jobsteps__dot">{beforeDone ? <Icon name="check" size={14} /> : 2}</span>
          <div className="jobsteps__body">
            <strong>{t('w_step2')}</strong>
            {beforeDone && job.before_photo && (
              <div className="thumb-row">
                <img src={job.before_photo} alt="" />
                <span className="muted small">{t('w_beforeSaved')}</span>
              </div>
            )}
            {!beforeDone && current === 1 && (
              <>
                <p className="muted">{t('w_beforeHint')}</p>
                {outside != null && <p className="notice notice--bad">{t('w_outside', { d: formatDistance(outside) })}</p>}
                <button className="btn btn--primary" disabled={uploading} onClick={() => setCamera('before')}>
                  <Icon name="camera" size={18} /> {uploading ? t('w_sending') : t('w_takeBefore')}
                </button>
              </>
            )}
          </div>
        </li>

        {/* 3. clean up checklist */}
        <li className={stepClass(2)}>
          <span className="jobsteps__dot">{beforeDone && allTicked ? <Icon name="check" size={14} /> : 3}</span>
          <div className="jobsteps__body">
            <strong>{t('w_step3')}</strong>
            {beforeDone && (
              <div className="ticks">
                {(['w_c1', 'w_c2', 'w_c3'] as const).map((k, i) => (
                  <label key={k} className={ticks[i] ? 'on' : ''}>
                    <input
                      type="checkbox"
                      checked={ticks[i]}
                      onChange={() => setTicks(ticks.map((v, j) => (j === i ? !v : v)))}
                    />
                    <span className="box">
                      <Icon name="check" size={14} />
                    </span>
                    {t(k)}
                  </label>
                ))}
              </div>
            )}
          </div>
        </li>

        {/* 4. after photo */}
        <li className={stepClass(3)}>
          <span className="jobsteps__dot">4</span>
          <div className="jobsteps__body">
            <strong>{t('w_step4')}</strong>
            {lastChecks && (
              <ul className="checklist checklist--compact">
                {lastChecks
                  .filter((c) => c.ok === false)
                  .map((c) => (
                    <li key={c.layer} data-ok="false">
                      <Icon name="x" size={15} /> {c.detail}
                    </li>
                  ))}
              </ul>
            )}
            {current === 3 && (
              <>
                <p className="muted">{t('w_afterHint')}</p>
                <button className="btn btn--primary" onClick={() => setCamera('after')}>
                  <Icon name="camera" size={18} /> {lastChecks ? t('w_retakeAfter') : t('w_takeAfter')}
                </button>
              </>
            )}
          </div>
        </li>
      </ol>
    </div>
  )
}
