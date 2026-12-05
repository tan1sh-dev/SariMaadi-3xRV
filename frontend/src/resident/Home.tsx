import type { AppState, Incident } from '../api/types'
import { Icon } from '../components/Icon'
import { StatusSteps, tone } from '../components/StatusSteps'
import { typeKey, useT } from '../i18n'
import type { MyReport } from '../lib/myReports'

interface Props {
  state: AppState | null
  mine: MyReport[]
  onReport: () => void
  onOpen: (incidentId: string) => void
}

export function Home({ state, mine, onReport, onOpen }: Props) {
  const { t } = useT()
  const byId = new Map(state?.incidents.map((i) => [i.id, i]))
  const myIds = new Set(mine.map((m) => m.incident_id))

  // One row per incident, newest first, even if the resident reported the same spot twice.
  const rows = [...new Map(mine.map((m) => [m.incident_id, m])).values()]
    .reverse()
    .map((m) => ({ m, inc: byId.get(m.incident_id) }))
    .filter((r): r is { m: MyReport; inc: Incident } => Boolean(r.inc))

  const toCheck = rows.filter((r) => r.inc.status === 'paid' && !r.m.confirmed)
  const fixedNearby = (state?.incidents ?? []).filter((i) => i.status === 'paid' && !myIds.has(i.id)).slice(0, 4)

  return (
    <div className="screen home">
      <section className="hero">
        <p className="hero__hello">{t('greeting')}</p>
        <h1>{t('homeTitle')}</h1>
        <p className="hero__sub">{t('homeSub')}</p>
        <button className="report-btn" onClick={onReport}>
          <span className="report-btn__icon">
            <Icon name="camera" size={28} />
          </span>
          <span className="report-btn__text">
            <strong>{t('reportCta')}</strong>
            <small>{t('reportCtaSub')}</small>
          </span>
          <Icon name="chevronRight" />
        </button>
        {state && state.forecast.rain_mm_24h >= 10 && (
          <p className="hero__rain">
            <Icon name="rain" size={18} />
            {t('rainAhead', { n: state.forecast.rain_mm_24h })}
          </p>
        )}
      </section>

      {toCheck.length > 0 && (
        <section className="block">
          <h2 className="block__title">
            {t('needsYou')} <span className="count">{toCheck.length}</span>
          </h2>
          {toCheck.map(({ inc }) => (
            <button key={inc.id} className="check-card" onClick={() => onOpen(inc.id)}>
              <img src={inc.photo ?? ''} alt="" />
              <span>
                <strong>{t('checkFix')}</strong>
                <small>{inc.address}</small>
              </span>
              <Icon name="chevronRight" />
            </button>
          ))}
        </section>
      )}

      <section className="block">
        <h2 className="block__title">{t('yourReports')}</h2>
        {rows.length === 0 ? (
          <div className="empty">
            <Icon name="pin" size={22} />
            <p>{t('noReports')}</p>
          </div>
        ) : (
          <ul className="list">
            {rows.map(({ m, inc }) => (
              <li key={m.incident_id}>
                <button className="row-card" onClick={() => onOpen(inc.id)} data-tone={tone(inc.status)}>
                  <img src={inc.photo ?? ''} alt="" />
                  <span className="row-card__body">
                    <strong>{t(typeKey(inc.type))}</strong>
                    <small className="truncate">{inc.address}</small>
                    <StatusSteps status={inc.status} compact />
                  </span>
                  <Icon name="chevronRight" size={20} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {fixedNearby.length > 0 && (
        <section className="block">
          <h2 className="block__title">{t('nearby')}</h2>
          <div className="strip">
            {fixedNearby.map((inc) => {
              const job = state?.jobs.find((j) => j.id === inc.job_id)
              return (
                <button key={inc.id} className="strip__item" onClick={() => onOpen(inc.id)}>
                  <img src={job?.after_photo ?? inc.photo ?? ''} alt="" />
                  <span className="strip__tag">
                    <Icon name="check" size={14} /> {t(typeKey(inc.type))}
                  </span>
                </button>
              )
            })}
          </div>
        </section>
      )}
    </div>
  )
}
