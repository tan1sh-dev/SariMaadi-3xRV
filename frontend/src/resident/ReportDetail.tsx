import { MapContainer, CircleMarker, TileLayer } from 'react-leaflet'
import type { Incident, Job } from '../api/types'
import { Icon } from '../components/Icon'
import { StatusSteps } from '../components/StatusSteps'
import { typeKey, useT } from '../i18n'
import type { MyReport } from '../lib/myReports'

interface Props {
  incident: Incident
  job: Job | undefined
  mine: MyReport | undefined
  busy: boolean
  onBack: () => void
  onConfirm: (clean: boolean) => void
}

export function ReportDetail({ incident, job, mine, busy, onBack, onConfirm }: Props) {
  const { t } = useT()
  const fixed = incident.status === 'paid' && job?.after_photo
  const canConfirm = fixed && !mine?.confirmed

  return (
    <div className="screen detail">
      <header className="topbar">
        <button className="icon-btn" onClick={onBack} aria-label={t('back')}>
          <Icon name="chevronLeft" />
        </button>
        <span className="topbar__title">{t(typeKey(incident.type))}</span>
        <span className="icon-btn icon-btn--ghost" />
      </header>

      <div className="detail__hero">
        {incident.photo && <img src={incident.photo} alt="" />}
      </div>

      <section className="detail__intro">
        <h1>{incident.title}</h1>
        <p className="muted with-icon">
          <Icon name="pin" size={16} /> {incident.address}
        </p>
        <p className="meta-line">
          {incident.reports === 1 ? t('reportsOne') : t('reports', { n: incident.reports })}
          {mine && <> · {t('reportedOn', { d: new Date(mine.at).toLocaleDateString() })}</>}
        </p>
      </section>

      <section className="card">
        <StatusSteps status={incident.status} />
      </section>

      {fixed && job && (
        <section className={`card ${canConfirm ? 'card--attention' : ''}`}>
          <div className="pair">
            <figure>
              <img src={job.before_photo ?? incident.photo ?? ''} alt="" />
              <figcaption>{t('before')}</figcaption>
            </figure>
            <figure>
              <img src={job.after_photo!} alt="" />
              <figcaption>{t('after')}</figcaption>
            </figure>
          </div>

          {job.check && (
            <details className="proof">
              <summary>
                <Icon name="shield" size={18} />
                {t('proofChecked')}
                <span className="proof__count">
                  {job.check.checks.filter((c) => c.ok).length}/{job.check.checks.length}
                </span>
              </summary>
              <ul>
                {job.check.checks.map((c) => (
                  <li key={c.layer} data-ok={String(c.ok)}>
                    <Icon name={c.ok ? 'check' : 'x'} size={16} />
                    {c.detail}
                  </li>
                ))}
              </ul>
              {job.payout && <p className="muted small">{t('paidWorker', { n: job.payout.amount })}</p>}
            </details>
          )}

          {canConfirm && (
            <div className="confirm">
              <h2>{t('isItClean')}</h2>
              <p className="muted">{t('isItCleanSub')}</p>
              <div className="row">
                <button className="btn btn--bad-outline" disabled={busy} onClick={() => onConfirm(false)}>
                  {t('stillDirty')}
                </button>
                <button className="btn btn--primary btn--grow" disabled={busy} onClick={() => onConfirm(true)}>
                  <Icon name="check" size={18} />
                  {t('yesClean')}
                </button>
              </div>
            </div>
          )}
          {mine?.confirmed === 'clean' && <p className="notice notice--ok">{t('thanksClean')}</p>}
        </section>
      )}
      {mine?.confirmed === 'dirty' && <p className="notice notice--bad">{t('sentBack')}</p>}

      {incident.why.length > 0 && (
        <section className="card">
          <h2 className="eyebrow">{t('whyPlanned')}</h2>
          <ul className="why">
            {incident.why.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="card card--flush">
        <MapContainer
          center={[incident.lat, incident.lng]}
          zoom={17}
          className="minimap"
          zoomControl={false}
          attributionControl={false}
          dragging={false}
          scrollWheelZoom={false}
        >
          <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
          <CircleMarker
            center={[incident.lat, incident.lng]}
            radius={10}
            pathOptions={{ color: '#fff', weight: 3, fillColor: '#0B6E4F', fillOpacity: 1 }}
          />
        </MapContainer>
      </section>
    </div>
  )
}
