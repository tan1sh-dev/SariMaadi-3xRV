import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useT } from '../i18n'
import { fileToJpeg, toJpeg } from '../lib/image'
import { Icon } from './Icon'

// No camera API on plain HTTP (phones) or old browsers, even though the types say it always exists.
const hasCamera = () => typeof (navigator as { mediaDevices?: MediaDevices }).mediaDevices?.getUserMedia === 'function'

interface Props {
  hint: string
  topRight?: ReactNode
  onClose: () => void
  onCapture: (blob: Blob, url: string) => void
}

/** Full-screen live rear camera (no gallery). Falls back to the phone's own camera app. */
export function CameraSheet({ hint, topRight, onClose, onCapture }: Props) {
  const { t } = useT()
  const videoRef = useRef<HTMLVideoElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [camera, setCamera] = useState<'starting' | 'on' | 'blocked'>(() => (hasCamera() ? 'starting' : 'blocked'))

  useEffect(() => {
    if (!hasCamera()) return
    let stream: MediaStream | null = null
    let cancelled = false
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
    if (!v?.videoWidth) return
    const blob = await toJpeg(v)
    onCapture(blob, URL.createObjectURL(blob))
  }

  async function fromPhone(file: File | undefined) {
    if (!file) return
    const blob = await fileToJpeg(file)
    onCapture(blob, URL.createObjectURL(blob))
  }

  return (
    <div className="capture">
      <header className="capture__top">
        <button className="icon-btn icon-btn--glass" onClick={onClose} aria-label={t('back')}>
          <Icon name="x" />
        </button>
        {topRight}
      </header>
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
          onChange={(e) => fromPhone(e.target.files?.[0])}
        />
      </div>
      <footer className="capture__bottom">
        <p className="capture__hint">{hint}</p>
        <button className="shutter" onClick={shoot} disabled={camera !== 'on'} aria-label={t('takePhoto')}>
          <span />
        </button>
        <p className="capture__fine">{t('liveOnly')}</p>
      </footer>
    </div>
  )
}
