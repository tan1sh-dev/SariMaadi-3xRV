import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'
import type { AppState } from '../api/types'

/** Polls GET /api/state every 3 s (PLAN.md: live updates by polling). */
export function useAppState(intervalMs = 3000) {
  const [state, setState] = useState<AppState | null>(null)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      setState(await api.getState())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  useEffect(() => {
    refresh()
    const t = setInterval(refresh, intervalMs)
    return () => clearInterval(t)
  }, [refresh, intervalMs])

  return { state, error, refresh }
}
