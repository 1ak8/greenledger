import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { useLocation } from 'react-router-dom'
import { getSimulations } from './api'
import { inr } from './format'
import { useSession } from './session'
import type { Baseline, Company, Simulation } from './types'

export type AlertSeverity = 'critical'

export interface AlertItem {
  id: string
  /** Changes whenever the underlying figure moves, so a fresh issue re-surfaces. */
  signature: string
  severity: AlertSeverity
  title: string
  body: string
  action?: { label: string; to: string }
}

/** A material CBAM bill: ₹1 crore or more a year. */
const CBAM_CRITICAL = 1_00_00_000
/** Intensity this far above the sector median is a red flag. */
const INTENSITY_FACTOR = 1.2
/** Savings covering under this share of CBAM exposure leaves the gap open. */
const SAVINGS_COVERAGE = 0.05

export function computeAlerts(
  company: Company | null,
  baseline: Baseline | null,
  latest: Simulation | null,
): AlertItem[] {
  if (!company || !baseline) return []
  const alerts: AlertItem[] = []

  const cbam = baseline.cbamExposure
  const exports = company.exportShare > 0

  if (exports && cbam >= CBAM_CRITICAL) {
    alerts.push({
      id: 'cbam-exposure',
      signature: `cbam:${Math.round(cbam / 1e6)}`,
      severity: 'critical',
      title: 'CBAM exposure is material',
      body: `${inr(cbam)} a year rides on ${company.exportShare}% exports to ${
        company.exportDestination || 'EU buyers'
      }. Left unaddressed, it eats straight into your landed margin.`,
      action: { label: 'See the exposure', to: '/baseline' },
    })
  }

  const median = baseline.sectorMedian
  if (median > 0 && baseline.carbonIntensity > median * INTENSITY_FACTOR) {
    const pct = Math.round(((baseline.carbonIntensity - median) / median) * 100)
    alerts.push({
      id: 'intensity-above-median',
      signature: `int:${baseline.carbonIntensity.toFixed(2)}@${median.toFixed(2)}`,
      severity: 'critical',
      title: 'Carbon intensity is above the sector',
      body: `At ${baseline.carbonIntensity.toFixed(
        2,
      )} tCO2e/t you sit ${pct}% above the ${median.toFixed(
        2,
      )} sector median. Buyers comparing suppliers notice, and CBAM scales with this number.`,
      action: { label: 'Compare baseline', to: '/baseline' },
    })
  }

  if (latest) {
    if (cbam > 0 && latest.totalSavings < cbam * SAVINGS_COVERAGE) {
      alerts.push({
        id: 'savings-thin',
        signature: `save:${Math.round(latest.totalSavings / 1e5)}`,
        severity: 'critical',
        title: 'Plan savings are too thin',
        body: `Your latest plan recovers ${inr(
          latest.totalSavings,
        )} a year — under 5% of the ${inr(
          cbam,
        )} CBAM exposure. The gap stays open at this run-rate.`,
        action: { label: 'Rework the plan', to: '/simulate' },
      })
    }
  } else if (cbam >= CBAM_CRITICAL) {
    alerts.push({
      id: 'no-plan',
      signature: `noplan:${Math.round(cbam / 1e6)}`,
      severity: 'critical',
      title: 'No abatement plan yet',
      body: `With ${inr(
        cbam,
      )} of CBAM exposure and no saved investment plan, nothing is committed against the risk.`,
      action: { label: 'Run a simulation', to: '/simulate' },
    })
  }

  return alerts
}

interface AlertsValue {
  alerts: AlertItem[]
  visible: AlertItem[]
  count: number
  dismissedCount: number
  dismiss: (alert: AlertItem) => void
  restoreAll: () => void
}

const AlertsContext = createContext<AlertsValue | null>(null)

const DISMISS_KEY = 'carbontwin.alerts.dismissed'

function readDismissed(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return []
    const raw = window.localStorage.getItem(DISMISS_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as string[]) : []
  } catch {
    return []
  }
}

function dismissKey(companyId: string | undefined, alert: AlertItem) {
  return `${companyId ?? 'workspace'}:${alert.id}:${alert.signature}`
}

export function AlertsProvider({ children }: { children: ReactNode }) {
  const { company, baseline } = useSession()
  const location = useLocation()
  const companyId = company?._id

  const [latest, setLatest] = useState<Simulation | null>(null)
  const [dismissed, setDismissed] = useState<string[]>(readDismissed)

  // Refresh the newest plan whenever the workspace or route changes.
  useEffect(() => {
    if (!companyId) {
      setLatest(null)
      return
    }
    let alive = true
    getSimulations(companyId)
      .then((sims) => {
        if (alive) setLatest(Array.isArray(sims) && sims.length > 0 ? sims[0] : null)
      })
      .catch(() => {
        if (alive) setLatest(null)
      })
    return () => {
      alive = false
    }
  }, [companyId, location.pathname])

  const alerts = useMemo(
    () => computeAlerts(company, baseline, latest),
    [company, baseline, latest],
  )

  const persist = useCallback((next: string[]) => {
    setDismissed(next)
    try {
      window.localStorage?.setItem(DISMISS_KEY, JSON.stringify(next))
    } catch {
      // Storage may be blocked; dismissal simply stays in-memory.
    }
  }, [])

  const dismiss = useCallback(
    (alert: AlertItem) => {
      const key = dismissKey(companyId, alert)
      if (dismissed.includes(key)) return
      persist([...dismissed, key].slice(-60))
    },
    [companyId, dismissed, persist],
  )

  const restoreAll = useCallback(() => persist([]), [persist])

  const value = useMemo<AlertsValue>(() => {
    const visible = alerts.filter(
      (a) => !dismissed.includes(dismissKey(companyId, a)),
    )
    return {
      alerts,
      visible,
      count: visible.length,
      dismissedCount: alerts.length - visible.length,
      dismiss,
      restoreAll,
    }
  }, [alerts, companyId, dismissed, dismiss, restoreAll])

  return <AlertsContext.Provider value={value}>{children}</AlertsContext.Provider>
}

export function useAlerts() {
  const ctx = useContext(AlertsContext)
  if (!ctx) throw new Error('useAlerts must be used inside AlertsProvider')
  return ctx
}
