import type { IncidentStatus } from '../api/types'
import { statusKey, useT, type StringKey } from '../i18n'

// Four plain steps the resident understands; the detailed status sits under them.
const STEPS: StringKey[] = ['step_reported', 'step_planned', 'step_fixing', 'step_fixed']

export function stepOf(s: IncidentStatus): number {
  switch (s) {
    case 'open':
      return 0
    case 'planned':
    case 'posted':
      return 1
    case 'paid':
      return 3
    default:
      return 2
  }
}

export function tone(s: IncidentStatus): 'ok' | 'warn' | 'bad' | 'idle' {
  if (s === 'paid') return 'ok'
  if (s === 'rejected' || s === 'redo') return 'bad'
  if (s === 'open') return 'idle'
  return 'warn'
}

export function StatusSteps({ status, compact = false }: { status: IncidentStatus; compact?: boolean }) {
  const { t } = useT()
  const current = stepOf(status)
  return (
    <div className={`steps ${compact ? 'steps--compact' : ''}`} data-tone={tone(status)}>
      <ol>
        {STEPS.map((k, i) => (
          <li key={k} className={i < current ? 'done' : i === current ? 'now' : ''}>
            <span className="dot" />
            {!compact && <span className="label">{t(k)}</span>}
          </li>
        ))}
      </ol>
      <p className="steps__now">{t(statusKey(status))}</p>
    </div>
  )
}
