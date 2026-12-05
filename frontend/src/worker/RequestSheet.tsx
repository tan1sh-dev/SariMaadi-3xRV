import { useEffect, useState } from 'react'
import type { Incident, Job } from '../api/types'
import { Icon } from '../components/Icon'
import { typeKey, useT } from '../i18n'
import { formatDistance } from '../lib/geo'
import { estMinutes } from './jobInfo'

const SECONDS = 30

interface Props {
  job: Job
  incident: Incident
  distance: number | null
  busy: boolean
  onAccept: () => void
  onSkip: () => void
}

/** Incoming job offer with a countdown, like a service partner's request screen. */
export function RequestSheet({ job, incident, distance, busy, onAccept, onSkip }: Props) {
  const { t } = useT()
  const [left, setLeft] = useState(SECONDS)

  useEffect(() => {
    const id = setInterval(() => setLeft((s) => s - 1), 1000)
    return () => clearInterval(id)
  }, [job.id])

  useEffect(() => {
    if (left <= 0) onSkip()
  }, [left, onSkip])

  return (
    <div className="sheet-backdrop">
      <div className="sheet" role="dialog" aria-label={t('w_newRequest')}>
        <div className="sheet__head">
          <span className="eyebrow">{t('w_newRequest')}</span>
          <span className="timer" style={{ ['--p' as string]: `${(left / SECONDS) * 100}%` }}>
            {Math.max(0, left)}
          </span>
        </div>

        <div className="offer">
          <img src={incident.photo ?? ''} alt="" />
          <div className="offer__body">
            <strong>{t(typeKey(incident.type))}</strong>
            <span>{incident.title}</span>
          </div>
        </div>

        <div className="offer__price">
          <span>{t('w_youEarn')}</span>
          <strong>₹{job.price}</strong>
        </div>

        <ul className="facts">
          <li>
            <Icon name="pin" size={18} />
            <span>
              {incident.address}
              {distance != null && <em> · {t('w_away', { d: formatDistance(distance) })}</em>}
            </span>
          </li>
          <li>
            <Icon name="clock" size={18} />
            <span>{t('w_estTime', { n: estMinutes(incident) })}</span>
          </li>
          {incident.why.length > 0 && (
            <li>
              <Icon name="spark" size={18} />
              <span>
                {t('w_whyYou')}: {incident.why.join(' · ')}
              </span>
            </li>
          )}
        </ul>

        <div className="row">
          <button className="btn btn--outline" onClick={onSkip} disabled={busy}>
            {t('w_skip')}
          </button>
          <button className="btn btn--primary btn--grow" onClick={onAccept} disabled={busy}>
            {t('w_accept')}
          </button>
        </div>
      </div>
    </div>
  )
}
