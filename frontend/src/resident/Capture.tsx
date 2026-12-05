import { useEffect, useRef, useState } from 'react'
import { api, USE_MOCK } from '../api/client'
import type { ReportResponse } from '../api/types'
import { Icon } from '../components/Icon'
import { useT } from '../i18n'
import { fileToJpeg, toJpeg } from '../lib/image'
import { reporterId } from '../lib/myReports'
import { useLocation, type Fix } from '../lib/useLocation'

type Phase =
  | { kind: 'live' }
  | { kind: 'preview'; blob: Blob; url: string }
  | { kind: 'sending'; url: string }
  | { kind: 'failed'; blob: Blob; url: string }

interface Props {
  onClose: () => void
  onSent: (res: ReportResponse, photoUrl: string) => void
}

export function Capture({ onClose, onSent }: Props) {
  const { t } = useT()
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState<'starting' | 'on' | 'blocked'>('starting')
  const [phase, setPhase] = useState<Phase>({ kind: 'live' })
  const [note, setNote] = useState('')
  const [demoFix, setDemoFix] = useState<Fix | null>(null)
  const loc = useLocation()
  const fix = loc.kind === 'ok' ? loc.fix : demoFix

  // Start the rear camera; stop it when leaving the screen.
  useEffect(() => {
    let stream: MediaStream | null = null
    let cancelled = false
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamera('blocked') // no camera API: plain HTTP on a phone, or an old browser
      return
    }
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } }, audio: false })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((tr) => tr.stop())
        stream = s
        if (videoRef.current) videoRef.current.srcObject = s
        setCamera('on')
      })
      .catch(() => setCamera('blocked'))
    return () => {
      cancelled = true
      stream?.getTracks().forEach((tr) => tr.stop())
    }
  }, [])

  async function shoot() {
    const v = videoRef.current
    if (!v || !v.videoWidth) return
    const blob = await toJpeg(v)
    setPhase({ kind: 'preview', blob, url: URL.createObjectURL(blob) })
  }

  async function fromPhoneCamera(file: File | undefined) {
    if (!file) return
    const blob = await fileToJpeg(file)
    setPhase({ kind: 'preview', blob, url: URL.createObjectURL(blob) })
  }

  async function send(blob: Blob, url: string) {
    if (!fix) return
    setPhase({ kind: 'sending', url })
    const form = new FormData()
    form.append('photo', blob, 'report.jpg')
    form.append('lat', String(fix.lat))
    form.append('lng', String(fix.lng))
    form.append('reporter_id', reporterId())
    if (note.trim()) form.append('note', note.trim())
    try {
      onSent(await api.postReport(form), url)
    } catch {
      setPhase({ kind: 'failed', blob, url })
    }
  }

  const gps = (
    <div className={`chip chip--glass ${fix ? 'chip--ok' : ''}`}>
      <Icon name="pin" size={16} />
      {fix
        ? t('locationOk', { n: Math.round(fix.accuracy) })
        : loc.kind === 'denied' || loc.kind === 'unavailable'
          ? t('locationDenied')
          : t('findingLocation')}
    </div>
  )

  return (
    <div className="capture">
      <header className="capture__top">
        <button className="icon-btn icon-btn--glass" onClick={onClose} aria-label={t('back')}>
          <Icon name="x" />
        </button>
        {gps}
      </header>

      {phase.kind === 'live' && (
        <>
          <div className="capture__stage">
            <video ref={videoRef} autoPlay playsInline muted className={camera === 'on' ? '' : 'hidden'} />
            {camera === 'on' && <div className="capture__frame" aria-hidden="true" />}
            {camera === 'blocked' && (
              <div className="capture__blocked">
                <Icon name="camera" size={36} />
                <p>{t('cameraBlocked')}</p>
                <button className="btn btn--light" onClick={() => fileRef.current?.click()}>
                  {t('openPhoneCamera')}
                </button>
              </div>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              onChange={(e) => fromPhoneCamera(e.target.files?.[0])}
            />
          </div>
          <footer className="capture__bottom">
            <p className="capture__hint">{t('pointCamera')}</p>
            <button className="shutter" onClick={shoot} disabled={camera !== 'on'} aria-label={t('takePhoto')}>
              <span />
            </button>
            <p className="capture__fine">{t('liveOnly')}</p>
            {USE_MOCK && !fix && loc.kind !== 'waiting' && (
              <button
                className="link-btn"
                onClick={() => setDemoFix({ lat: 12.9228, lng: 77.5003, accuracy: 12, at: Date.now() })}
              >
                Use demo location (mock only)
              </button>
            )}
          </footer>
        </>
      )}

      {phase.kind !== 'live' && (
        <>
          <div className="capture__stage">
            <img src={phase.url} alt="" />
            {phase.kind === 'sending' && (
              <div className="scan">
                <div className="scan__line" />
                <div className="scan__text">
                  <strong>{t('reading')}</strong>
                  <span>{t('readingSub')}</span>
                </div>
              </div>
            )}
          </div>
          {phase.kind !== 'sending' && (
            <footer className="capture__bottom capture__bottom--form">
              {phase.kind === 'failed' && <p className="notice notice--bad">{t('sendFailed')}</p>}
              <label className="field">
                <Icon name="pin" size={18} />
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('notePlaceholder')} />
              </label>
              <div className="row">
                <button className="btn btn--ghost-light" onClick={() => setPhase({ kind: 'live' })}>
                  <Icon name="rotate" size={18} />
                  {t('retake')}
                </button>
                <button className="btn btn--primary btn--grow" disabled={!fix} onClick={() => send(phase.blob, phase.url)}>
                  {phase.kind === 'failed' ? t('tryAgain') : t('send')}
                </button>
              </div>
            </footer>
          )}
        </>
      )}
    </div>
  )
}
