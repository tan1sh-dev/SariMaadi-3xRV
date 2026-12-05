import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { ReportResponse } from '../api/types'
import { useT } from '../i18n'
import { loadMyReports, saveMyReports, type MyReport } from '../lib/myReports'
import { useAppState } from '../lib/useAppState'
import { Capture } from './Capture'
import { Home } from './Home'
import { ReportDetail } from './ReportDetail'
import { ReportSent } from './ReportSent'

type View =
  | { kind: 'home' }
  | { kind: 'capture' }
  | { kind: 'sent'; res: ReportResponse; photoUrl: string }
  | { kind: 'detail'; incidentId: string }

export function ResidentApp() {
  const { lang, setLang, t } = useT()
  const { state, refresh } = useAppState()
  const [view, setView] = useState<View>({ kind: 'home' })
  const [mine, setMine] = useState<MyReport[]>(loadMyReports)
  const [busy, setBusy] = useState(false)

  // Each screen starts at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [view.kind])

  const update = (list: MyReport[]) => {
    setMine(list)
    saveMyReports(list)
  }

  async function sent(res: ReportResponse, photoUrl: string) {
    update([
      ...mine,
      { report_id: res.report_id, incident_id: res.incident_id, merged: res.merged, summary: res.ai.summary, at: new Date().toISOString() },
    ])
    await refresh()
    setView({ kind: 'sent', res, photoUrl })
  }

  async function confirm(incidentId: string, clean: boolean) {
    setBusy(true)
    try {
      await api.confirm(incidentId, clean)
      update(mine.map((m) => (m.incident_id === incidentId ? { ...m, confirmed: clean ? 'clean' : 'dirty' } : m)))
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  if (view.kind === 'capture') {
    return <Capture onClose={() => setView({ kind: 'home' })} onSent={sent} />
  }

  return (
    <div className="resident">
      {view.kind === 'home' && (
        <header className="appbar">
          <span className="brand">
            <span className="brand__mark" aria-hidden="true" />
            {t('appName')}
          </span>
          <button className="lang" onClick={() => setLang(lang === 'en' ? 'kn' : 'en')}>
            {lang === 'en' ? 'ಕನ್ನಡ' : 'English'}
          </button>
        </header>
      )}

      {view.kind === 'home' && (
        <Home
          state={state}
          mine={mine}
          onReport={() => setView({ kind: 'capture' })}
          onOpen={(id) => setView({ kind: 'detail', incidentId: id })}
        />
      )}

      {view.kind === 'sent' && (
        <ReportSent
          res={view.res}
          photoUrl={view.photoUrl}
          reportsAtSpot={state?.incidents.find((i) => i.id === view.res.incident_id)?.reports ?? 1}
          onTrack={() => setView({ kind: 'detail', incidentId: view.res.incident_id })}
          onDone={() => setView({ kind: 'home' })}
        />
      )}

      {view.kind === 'detail' &&
        (() => {
          const inc = state?.incidents.find((i) => i.id === view.incidentId)
          if (!inc) return null
          return (
            <ReportDetail
              incident={inc}
              job={state?.jobs.find((j) => j.id === inc.job_id)}
              mine={mine.find((m) => m.incident_id === inc.id)}
              busy={busy}
              onBack={() => setView({ kind: 'home' })}
              onConfirm={(clean) => confirm(inc.id, clean)}
            />
          )
        })()}
    </div>
  )
}
