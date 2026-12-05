import type { ReportResponse } from '../api/types'
import { Icon } from '../components/Icon'
import { typeKey, useT } from '../i18n'

interface Props {
  res: ReportResponse
  photoUrl: string
  reportsAtSpot: number
  onTrack: () => void
  onDone: () => void
}

export function ReportSent({ res, photoUrl, reportsAtSpot, onTrack, onDone }: Props) {
  const { t } = useT()
  const others = Math.max(0, reportsAtSpot - 1)
  return (
    <div className="screen sent">
      <div className="sent__head">
        <span className="badge-icon">
          <Icon name="check" size={26} />
        </span>
        <h1>{t('thanks')}</h1>
        <p>{res.merged && others > 0 ? t('merged', { n: others }) : t('first')}</p>
      </div>

      <section className="card">
        <h2 className="eyebrow">{t('whatWeSaw')}</h2>
        <figure className="detect">
          <img src={photoUrl} alt="" />
          {res.ai.detections.map((d, i) => (
            <span
              key={i}
              className="detect__box"
              style={{
                left: `${d.box[0] * 100}%`,
                top: `${d.box[1] * 100}%`,
                width: `${(d.box[2] - d.box[0]) * 100}%`,
                height: `${(d.box[3] - d.box[1]) * 100}%`,
              }}
            >
              <em>{Math.round(d.conf * 100)}%</em>
            </span>
          ))}
        </figure>
        <div className="detect__meta">
          <strong>{t(typeKey(res.ai.type))}</strong>
          <span className="pill">{t('sure', { n: Math.round(res.ai.confidence * 100) })}</span>
        </div>
        <p className="muted">{res.ai.summary}</p>
      </section>

      <section className="card">
        <h2 className="eyebrow">{t('whatNext')}</h2>
        <ol className="timeline">
          <li>{t('next1')}</li>
          <li>{t('next2')}</li>
          <li>{t('next3')}</li>
        </ol>
      </section>

      <div className="stack stack--bottom">
        <button className="btn btn--primary" onClick={onTrack}>
          {t('trackIt')}
        </button>
        <button className="btn btn--quiet" onClick={onDone}>
          {t('done')}
        </button>
      </div>
    </div>
  )
}
