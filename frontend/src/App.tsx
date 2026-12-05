import { useState } from 'react'
import { api, USE_MOCK } from './api/client'
import { LangProvider } from './i18n'
import { ResidentApp } from './resident/ResidentApp'
import { WorkerApp } from './worker/WorkerApp'
import './worker/worker.css'

const ROLES = ['resident', 'worker', 'officer', 'review'] as const
type Role = (typeof ROLES)[number]

const LABEL: Record<Role, string> = { resident: 'Resident', worker: 'Worker', officer: 'Officer', review: 'Review' }

// The role can be fixed by the URL (?role=resident) so the QR code opens straight
// into the resident app without the demo switcher.
function initialRole(): { role: Role; locked: boolean } {
  const q = new URLSearchParams(location.search).get('role') as Role | null
  return q && ROLES.includes(q) ? { role: q, locked: true } : { role: 'resident', locked: false }
}

export default function App() {
  const [{ role, locked }] = useState(initialRole)
  const [current, setCurrent] = useState<Role>(role)

  return (
    <LangProvider>
      <div className="shell">
        {!locked && (
          <nav className="roles" aria-label="Demo role">
            {ROLES.map((r) => (
              <button key={r} className={r === current ? 'on' : ''} onClick={() => setCurrent(r)}>
                {LABEL[r]}
              </button>
            ))}
            {USE_MOCK && (
              <button
                className="roles__reset"
                title="Reset mock data"
                onClick={async () => {
                  await api.reset()
                  localStorage.removeItem('sarimaadi.myReports')
                  location.reload()
                }}
              >
                Reset
              </button>
            )}
          </nav>
        )}
        <main className="device">
          {current === 'resident' ? (
            <ResidentApp />
          ) : current === 'worker' ? (
            <WorkerApp />
          ) : (
            <div className="placeholder">
              <p className="eyebrow">{LABEL[current]}</p>
              <p>Not built yet.</p>
            </div>
          )}
        </main>
      </div>
    </LangProvider>
  )
}
