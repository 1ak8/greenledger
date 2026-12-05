import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { getBaseline, getDemoWorkspace } from './api'
import { useAuth } from './auth'
import type { Baseline, Company } from './types'

export const DEMO_COMPANY: Company = {
  _id: 'demo-sharma-steel',
  name: 'Sharma Steel Pvt Ltd',
  sector: 'steel',
  state: 'Chhattisgarh',
  annualProduction: 18000,
  productionUnit: 'tonnes',
  employees: 400,
  revenue: 120,
  exportShare: 20,
  exportDestination: 'Germany',
  powerTariff: 8,
  esg: {
    womenWorkforce: 22,
    safetyIncidents: 1,
    localSourcing: 55,
    esgPolicy: true,
    antiCorruption: true,
    grievance: true,
    boardClimate: false,
  },
}

export const DEMO_BASELINE: Baseline = {
  _id: 'demo-baseline',
  companyId: 'demo-sharma-steel',
  scope1: 11503,
  scope2: 8297,
  scope3: 0,
  totalEmissions: 19800,
  carbonIntensity: 1.1,
  sectorMedian: 1.35,
  cbamExposure: 26888398,
  euCarbonPrice: 70,
  evidenceTrail: [
    {
      figure: 'Electricity 7,85,675 kWh Â· 2026-11 Ã— 0.88 tCOâ‚‚e/MWh',
      value: 4148.36,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'CEA_v19_National_Grid_2024',
      calculation: '7,85,675 kWh Ã— 0.88 / 1,000 Ã— 6 months',
    },
    {
      figure: 'Electricity 7,85,675 kWh Â· 2026-10 Ã— 0.88 tCOâ‚‚e/MWh',
      value: 4148.36,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'CEA_v19_National_Grid_2024',
      calculation: '7,85,675 kWh Ã— 0.88 / 1,000 Ã— 6 months',
    },
    {
      figure: 'Coal 1,08,333 kg Â· 2026-11 Ã— 2.42 kgCOâ‚‚e/kg',
      value: 1573.0,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'IPCC_2006_SubBituminous_Coal',
      calculation: '1,08,333 kg Ã— 2.42 / 1,000 Ã— 6 months',
    },
    {
      figure: 'Coal 1,08,333 kg Â· 2026-10 Ã— 2.42 kgCOâ‚‚e/kg',
      value: 1573.0,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'IPCC_2006_SubBituminous_Coal',
      calculation: '1,08,333 kg Ã— 2.42 / 1,000 Ã— 6 months',
    },
    {
      figure: 'Diesel 8,000 litre Â· 2026-11 Ã— 2.68 kgCOâ‚‚e/litre',
      value: 128.64,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'IPCC_2006_Gas_Diesel_Oil',
      calculation: '8,000 L Ã— 2.68 / 1,000 Ã— 6 months',
    },
    {
      figure: 'Diesel 8,000 litre Â· 2026-10 Ã— 2.68 kgCOâ‚‚e/litre',
      value: 128.64,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'IPCC_2006_Gas_Diesel_Oil',
      calculation: '8,000 L Ã— 2.68 / 1,000 Ã— 6 months',
    },
    {
      figure: 'Process 18,000 t Ã— 0.45 tCOâ‚‚e/t',
      value: 8100.0,
      unit: 'tCOâ‚‚e',
      emissionFactorId: 'IPCC_2006_EAF_Steel_Direct',
      calculation: '18,000 t Ã— 0.45',
    },
  ],
}

interface Session {
  company: Company | null
  baseline: Baseline | null
  setCompany: (c: Company | null) => void
  setBaseline: (b: Baseline | null) => void
  reset: () => void
  loadDemo: () => Promise<void>
}

const SessionContext = createContext<Session | null>(null)

const COMPANY_KEY = 'carbontwin.company'
const BASELINE_KEY = 'carbontwin.baseline'

function read<T>(key: string): T | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const { company: authCompany, user } = useAuth()
  const [company, setCompany] = useState<Company | null>(
    () => authCompany || read(COMPANY_KEY) || DEMO_COMPANY,
  )
  const [baseline, setBaseline] = useState<Baseline | null>(() => read(BASELINE_KEY) || DEMO_BASELINE)

  // A signed-in account always owns the workspace.
  const authCompanyId = authCompany?._id
  useEffect(() => {
    if (authCompany) {
      setCompany((prev) => (prev?._id === authCompany._id ? prev : authCompany))
      setBaseline(null)
    }
  }, [authCompanyId])

  // Hydrate the signed-in company's own baseline so direct links to the
  // Simulation, Report or Baseline pages do not render an empty state.
  useEffect(() => {
    if (!authCompanyId) return
    let alive = true
    getBaseline(authCompanyId)
      .then((data) => {
        if (alive) setBaseline(data)
      })
      .catch(() => {
        if (alive) setBaseline(null)
      })
    return () => {
      alive = false
    }
  }, [authCompanyId])

  // Demo mode keeps whatever demo workspace is already loaded.

  useEffect(() => {
    try {
      if (company) window.localStorage?.setItem(COMPANY_KEY, JSON.stringify(company))
      else window.localStorage?.removeItem(COMPANY_KEY)
    } catch {
      // Safe fallback when storage quota or privacy mode blocks access
    }
  }, [company])

  useEffect(() => {
    try {
      if (baseline) window.localStorage?.setItem(BASELINE_KEY, JSON.stringify(baseline))
      else window.localStorage?.removeItem(BASELINE_KEY)
    } catch {
      // Safe fallback
    }
  }, [baseline])

  // Sync with live backend demo on mount â€” only for unauthenticated/demo sessions.
  useEffect(() => {
    if (user) return
    let alive = true
    getDemoWorkspace()
      .then((data) => {
        if (!alive) return
        if (data.company) {
          setCompany((prev) =>
            !prev || prev.name === 'Sharma Steel Pvt Ltd' || prev._id === DEMO_COMPANY._id
              ? data.company
              : prev,
          )
        }
        if (data.baseline) {
          setBaseline((prev) =>
            !prev || prev._id === DEMO_BASELINE._id || prev.companyId === DEMO_COMPANY._id
              ? data.baseline
              : prev,
          )
        }
        if (data.simulation?._id) {
          try {
            if (!sessionStorage.getItem('carbontwin.simulationId')) {
              sessionStorage.setItem('carbontwin.simulationId', data.simulation._id)
            }
          } catch {
            // Safe fallback
          }
        }
      })
      .catch(() => {
        // Fallback to in-memory demo already set
      })
    return () => {
      alive = false
    }
  }, [])

  const loadDemo = async () => {
    try {
      const data = await getDemoWorkspace()
      setCompany(data.company)
      setBaseline(data.baseline)
      if (data.simulation?._id) {
        try {
          sessionStorage.setItem('carbontwin.simulationId', data.simulation._id)
        } catch {
          // Safe fallback
        }
      }
    } catch {
      setCompany(DEMO_COMPANY)
      setBaseline(DEMO_BASELINE)
    }
  }

  const reset = () => {
    setCompany(null)
    setBaseline(null)
    try {
      window.localStorage?.removeItem(COMPANY_KEY)
      window.localStorage?.removeItem(BASELINE_KEY)
      window.sessionStorage?.removeItem('carbontwin.simulationId')
    } catch {
      // Safe fallback
    }
  }

  return (
    <SessionContext.Provider
      value={{ company, baseline, setCompany, setBaseline, reset, loadDemo }}
    >
      {children}
    </SessionContext.Provider>
  )
}

export function useSession() {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}

