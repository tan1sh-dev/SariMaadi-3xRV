import { useEffect, useState } from 'react'
import type { AfterResponse } from '../api/types'
import { Icon } from '../components/Icon'
import { layerKey, useT } from '../i18n'

const LAYERS = ['geofence', 'reuse', 'same_scene', 'clean', 'ai_judgement']

interface Props {
  photoUrl: string
  res: AfterResponse | null // null while the backend is still checking
  onRetake: () => void
  onDone: () => void
}

/** Shows each proof layer resolving in order, then the payout or the reason it failed. */
export function Verify({ photoUrl, res, onRetake, onDone }: Props) {
  const { t } = useT()
  const [shown, setShown] = useState(0)

  // Reveal one layer at a time once the result arrives, so the worker sees why.
  useEffect(() => {
    if (!res || shown >= LAYERS.length) return
    const id = setTimeout(() => setShown((n) => n + 1), 380)
    return () => clearTimeout(id)
  }, [res, shown])

  const finished = res && shown >= LAYERS.length

  return (
    <div className="w-screen verify">
      <div className="verify__photo">
        <img src={photoUrl} alt="" />
      </div>

      {!finished && (
        <div className="verify__head">
          <h1>{t('w_verifying')}</h1>
          <p className="muted">{t('w_verifyingSub')}</p>
        </div>
      )}

      {finished && res.result === 'paid' && res.payout && (
        <div className="verify__head verify__head--ok">
          <span className="badge-icon">
            <Icon name="check" size={26} />
          </span>
          <p className="eyebrow">{t('w_paid')}</p>
          <h1 className="amount">₹{res.payout.amount}</h1>
          <p className="muted">{t('w_paidTo', { ref: res.payout.upi_ref })}</p>
        </div>
      )}
      {finished && res.result === 'review' && (
        <div className="verify__head">
          <span className="badge-icon badge-icon--warn">
            <Icon name="clock" size={26} />
          </span>
          <h1>{t('w_review')}</h1>
          <p className="muted">{t('w_reviewSub')}</p>
        </div>
      )}
      {finished && res.result === 'rejected' && (
        <div className="verify__head">
          <span className="badge-icon badge-icon--bad">
            <Icon name="x" size={26} />
          </span>
          <h1>{t('w_rejected')}</h1>
          <p className="muted">{t('w_rejectedSub')}</p>
        </div>
      )}

      <ul className="checklist">
        {LAYERS.map((layer, i) => {
          const c = res?.checks.find((x) => x.layer === layer)
          const state = !res || i >= shown ? 'pending' : c?.ok === true ? 'ok' : c?.ok === false ? 'bad' : 'skip'
          return (
            <li key={layer} data-state={state}>
              <span className="checklist__icon">
                {state === 'pending' && <span className="spinner" />}
                {state === 'ok' && <Icon name="check" size={16} />}
                {state === 'bad' && <Icon name="x" size={16} />}
                {state === 'skip' && <span className="dash" />}
              </span>
              <span className="checklist__text">
                <strong>{t(layerKey(layer))}</strong>
                {state !== 'pending' && c && <small>{c.detail}</small>}
              </span>
            </li>
          )
        })}
      </ul>

      {finished && (
        <div className="stack stack--bottom">
          {res.result === 'paid' && <p className="notice notice--ok">{t('w_residentsRate')}</p>}
          {res.result === 'rejected' ? (
            <button className="btn btn--primary" onClick={onRetake}>
              <Icon name="camera" size={18} /> {t('w_retakeAfter')}
            </button>
          ) : (
            <button className="btn btn--primary" onClick={onDone}>
              {t('w_backToJobs')}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
