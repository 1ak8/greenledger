import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  COMPANY_KEY,
  DEMO_KEY,
  TOKEN_KEY,
  USER_KEY,
  fetchMe,
  googleAuth,
  loginAccount,
  registerAccount,
  type AuthCompanyInput,
  type AuthResponse,
  type AuthUser,
} from './api'
import type { Company } from './types'

interface GoogleProfile {
  email: string
  name: string
  picture?: string
  googleId: string
}

interface GoogleResult {
  needsProfile?: boolean
  profile?: GoogleProfile
  user?: AuthUser
}

interface AuthContextValue {
  user: AuthUser | null
  company: Company | null
  ready: boolean
  isDemo: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (payload: {
    name: string
    email: string
    password: string
    company: AuthCompanyInput
  }) => Promise<void>
  signInWithGoogle: (
    credential: string,
    company?: AuthCompanyInput,
  ) => Promise<GoogleResult>
  signOut: () => void
  enterDemo: () => void
  exitDemo: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readJson<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* storage blocked — session stays in memory */
  }
}

function clearAuthStorage() {
  try {
    window.localStorage.removeItem(TOKEN_KEY)
    window.localStorage.removeItem(USER_KEY)
    window.localStorage.removeItem(COMPANY_KEY)
    window.localStorage.removeItem(DEMO_KEY)
    window.localStorage.removeItem('carbontwin.company')
    window.localStorage.removeItem('carbontwin.baseline')
    window.sessionStorage.removeItem('carbontwin.simulationId')
  } catch {
    /* ignore */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readJson(USER_KEY))
  const [company, setCompany] = useState<Company | null>(() =>
    readJson(COMPANY_KEY),
  )
  const [isDemo, setIsDemo] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(DEMO_KEY) === '1'
    } catch {
      return false
    }
  })
  const [ready, setReady] = useState(false)

  const persist = useCallback((data: AuthResponse) => {
    try {
      window.localStorage.setItem(TOKEN_KEY, data.token)
    } catch {
      /* ignore */
    }
    writeJson(USER_KEY, data.user)
    writeJson(COMPANY_KEY, data.company)
    try {
      window.localStorage.removeItem(DEMO_KEY)
      window.localStorage.setItem('carbontwin.company', JSON.stringify(data.company))
      window.localStorage.removeItem('carbontwin.baseline')
      window.sessionStorage.removeItem('carbontwin.simulationId')
    } catch {
      /* ignore */
    }
    setUser(data.user)
    setCompany(data.company)
    setIsDemo(false)
  }, [])

  // Validate the cached session once on boot. A network failure keeps the
  // cached session; an explicit 401 clears it.
  useEffect(() => {
    let alive = true
    const token = (() => {
      try {
        return window.localStorage.getItem(TOKEN_KEY)
      } catch {
        return null
      }
    })()
    if (!token) {
      setReady(true)
      return () => {
        alive = false
      }
    }
    fetchMe()
      .then((data) => {
        if (!alive) return
        setUser(data.user)
        if (data.company) setCompany(data.company)
        writeJson(USER_KEY, data.user)
        if (data.company) writeJson(COMPANY_KEY, data.company)
      })
      .catch((err) => {
        if (!alive) return
        const status = (err as { response?: { status?: number } }).response?.status
        if (status === 401) {
          clearAuthStorage()
          setUser(null)
          setCompany(null)
          setIsDemo(false)
        }
      })
      .finally(() => {
        if (alive) setReady(true)
      })
    return () => {
      alive = false
    }
  }, [])

  const signIn = useCallback(
    async (email: string, password: string) => {
      const data = await loginAccount({ email, password })
      persist(data)
    },
    [persist],
  )

  const signUp = useCallback(
    async (payload: {
      name: string
      email: string
      password: string
      company: AuthCompanyInput
    }) => {
      const data = await registerAccount(payload)
      persist(data)
    },
    [persist],
  )

  const signInWithGoogle = useCallback(
    async (credential: string, companyInput?: AuthCompanyInput) => {
      const data = await googleAuth({
        credential,
        company: companyInput,
      })
      if ((data as { code?: string }).code === 'PROFILE_REQUIRED') {
        return {
          needsProfile: true,
          profile: (data as { profile?: GoogleProfile }).profile,
        }
      }
      persist(data as AuthResponse)
      return { user: (data as AuthResponse).user }
    },
    [persist],
  )

  const signOut = useCallback(() => {
    clearAuthStorage()
    setUser(null)
    setCompany(null)
    setIsDemo(false)
  }, [])

  const enterDemo = useCallback(() => {
    try {
      window.localStorage.setItem(DEMO_KEY, '1')
    } catch {
      /* ignore */
    }
    setIsDemo(true)
  }, [])

  const exitDemo = useCallback(() => {
    try {
      window.localStorage.removeItem(DEMO_KEY)
    } catch {
      /* ignore */
    }
    setIsDemo(false)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      company,
      ready,
      isDemo,
      signIn,
      signUp,
      signInWithGoogle,
      signOut,
      enterDemo,
      exitDemo,
    }),
    [user, company, ready, isDemo, signIn, signUp, signInWithGoogle, signOut, enterDemo, exitDemo],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
