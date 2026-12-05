import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Boxes,
  Building2,
  Car,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  Factory,
  FlaskConical,
  Hammer,
  Loader2,
  Play,
  ScrollText,
  Shirt,
} from 'lucide-react'
import { useAuth } from '../lib/auth'
import { fetchAuthConfig } from '../lib/api'

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            callback: (response: { credential?: string }) => void
          }) => void
          renderButton: (
            parent: HTMLElement,
            options: Record<string, unknown>,
          ) => void
          prompt: () => void
        }
      }
    }
  }
}

const SECTOR_OPTIONS: {
  value: string
  label: string
  icon: typeof Factory
}[] = [
  { value: 'steel', label: 'Steel', icon: Factory },
  { value: 'cement', label: 'Cement', icon: Boxes },
  { value: 'textile', label: 'Textile', icon: Shirt },
  { value: 'chemical', label: 'Chemicals', icon: FlaskConical },
  { value: 'auto-component', label: 'Auto parts', icon: Car },
  { value: 'foundry', label: 'Foundry', icon: Hammer },
  { value: 'paper', label: 'Paper', icon: ScrollText },
  { value: 'other', label: 'Other', icon: Building2 },
]

const STATES = [
  'Chhattisgarh',
  'Jharkhand',
  'Odisha',
  'Maharashtra',
  'Gujarat',
  'Tamil Nadu',
  'Karnataka',
  'Andhra Pradesh',
  'Telangana',
  'Uttar Pradesh',
  'Madhya Pradesh',
  'Rajasthan',
  'West Bengal',
  'Punjab',
  'Haryana',
  'Kerala',
  'Goa',
  'Delhi',
  'Bihar',
]

const HIGHLIGHTS = [
  'AI-verified utility bill extraction with line-level evidence trail',
  'State-wise CEA v19 grid, IPCC 2006 fuels & EU CBAM exposure',
  'Capex optimiser ranked by rupees saved per tonne CO₂ abated',
] as const

interface FactoryForm {
  name: string
  sector: string
  state: string
  annualProduction: string
  productionUnit: string
  powerTariff: string
  employees: string
  revenue: string
  exportShare: string
  exportDestination: string
}

const EMPTY_FACTORY: FactoryForm = {
  name: '',
  sector: 'steel',
  state: 'Chhattisgarh',
  annualProduction: '',
  productionUnit: 'tonnes',
  powerTariff: '8',
  employees: '',
  revenue: '',
  exportShare: '',
  exportDestination: 'Germany',
}

function BrandMark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <rect width="32" height="32" rx="4" fill="#111827" />
      <path
        d="M8.5 10.5h15M8.5 16h15M8.5 21.5h8.5"
        stroke="#F7F8FA"
        strokeWidth="1.7"
        strokeLinecap="square"
      />
      <circle cx="23" cy="21.5" r="2.1" fill="#5EEAD4" />
    </svg>
  )
}

function Brand() {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <BrandMark className="h-8 w-8 shrink-0" />
      <span className="min-w-0">
        <span
          className="block truncate text-[19px] font-semibold leading-none tracking-[-0.02em] text-fg"
          style={{ fontFamily: "'Newsreader', Georgia, serif" }}
        >
          Green Ledger
        </span>
        <span className="mt-1 block text-[9px] font-bold tracking-[0.15em] text-[#64748b]">
          CARBON INTELLIGENCE
        </span>
      </span>
    </span>
  )
}

function GoogleIcon({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47a5.57 5.57 0 0 1-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09A11.99 11.99 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29a7.2 7.2 0 0 1 0-4.58V6.62H1.29a12 12 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.7 0 3.99 2.47 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
      />
    </svg>
  )
}

function Field({
  id,
  label,
  hint,
  children,
  className = '',
}: {
  id: string
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[12.5px] font-medium text-[#334155]"
      >
        {label}
      </label>
      {children}
      {hint && (
        <p className="mt-1.5 text-[11px] leading-snug text-[#64748b]">{hint}</p>
      )}
    </div>
  )
}

function strengthOf(password: string) {
  let score = 0
  if (password.length >= 8) score += 1
  if (password.length >= 12) score += 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1
  return score
}

export function AuthPage() {
  const navigate = useNavigate()
  const { user, signIn, signUp, signInWithGoogle } = useAuth()

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [step, setStep] = useState<1 | 2>(1)
  const [busy, setBusy] = useState<'form' | 'google' | 'demo' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [fullName, setFullName] = useState('')
  const [factory, setFactory] = useState<FactoryForm>(EMPTY_FACTORY)
  const [showOptional, setShowOptional] = useState(false)

  const [googleClientId, setGoogleClientId] = useState<string>(
    import.meta.env.VITE_GOOGLE_CLIENT_ID || '',
  )
  const [googleProfile, setGoogleProfile] = useState<{
    email: string
    name: string
    picture?: string
    googleId: string
  } | null>(null)
  const googleCredential = useRef<string | null>(null)
  const googleButtonRef = useRef<HTMLDivElement>(null)

  const isRegister = mode === 'signup'
  const activeStep = googleProfile ? 2 : step
  const isFactoryStep = isRegister && activeStep === 2

  useEffect(() => {
    if (user) navigate('/', { replace: true })
  }, [user, navigate])

  useEffect(() => {
    let alive = true
    fetchAuthConfig()
      .then((cfg) => {
        if (!alive) return
        if (cfg.googleClientId) {
          setGoogleClientId((prev) => prev || cfg.googleClientId)
        }
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    if (!googleClientId || isFactoryStep) return
    let alive = true

    const render = () => {
      if (!alive || !window.google || !googleButtonRef.current) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) return
          googleCredential.current = response.credential
          setBusy('google')
          setError(null)
          try {
            const result = await signInWithGoogle(response.credential)
            if (result.needsProfile && result.profile) {
              setGoogleProfile(result.profile)
              setFullName(result.profile.name)
              setEmail(result.profile.email)
              setMode('signup')
              setStep(2)
            } else {
              navigate('/', { replace: true })
            }
          } catch (err) {
            setError(messageOf(err, 'Google sign-in failed. Please try again.'))
          } finally {
            setBusy(null)
          }
        },
      })
      googleButtonRef.current.innerHTML = ''
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        type: 'standard',
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rect',
        logo_alignment: 'left',
        width: 360,
      })
    }

    const existing = document.getElementById('google-gsi')
    if (existing) {
      render()
    } else {
      const script = document.createElement('script')
      script.id = 'google-gsi'
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      script.onload = render
      document.head.appendChild(script)
    }

    return () => {
      alive = false
    }
  }, [googleClientId, isFactoryStep, mode, signInWithGoogle, navigate])

  if (user) return <Navigate to="/" replace />

  const resetMessages = () => {
    setError(null)
    setNotice(null)
  }

  const switchMode = (next: 'signin' | 'signup') => {
    resetMessages()
    setMode(next)
    setStep(1)
    setGoogleProfile(null)
    googleCredential.current = null
  }

  async function submitSignIn(e: FormEvent) {
    e.preventDefault()
    resetMessages()
    if (!email.trim() || !password) {
      setError('Enter your email and password to continue.')
      return
    }
    setBusy('form')
    try {
      await signIn(email.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(messageOf(err, 'Could not sign in. Please check your details.'))
    } finally {
      setBusy(null)
    }
  }

  async function signInDemoWorkspace() {
    resetMessages()
    setBusy('demo')
    try {
      await signIn('ramesh@gmail.com', 'Ramesh@2026')
      navigate('/', { replace: true })
    } catch (err) {
      setError(messageOf(err, 'Could not open the demo workspace.'))
    } finally {
      setBusy(null)
    }
  }

  function submitAccountStep(e: FormEvent) {
    e.preventDefault()
    resetMessages()
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Enter a valid email address.')
      return
    }
    if (!password) {
      setError('Please enter a password.')
      return
    }
    setStep(2)
  }

  async function submitFactory(e: FormEvent) {
    e.preventDefault()
    resetMessages()

    if (factory.name.trim().length < 2) {
      setError('Please enter your factory name.')
      return
    }
    const production = Number(factory.annualProduction)
    if (!Number.isFinite(production) || production <= 0) {
      setError('Annual production must be greater than zero.')
      return
    }

    const companyPayload = {
      name: factory.name.trim(),
      sector: factory.sector,
      state: factory.state,
      annualProduction: production,
      productionUnit: factory.productionUnit,
      powerTariff: Number(factory.powerTariff) || 8,
      employees: factory.employees ? Number(factory.employees) : undefined,
      revenue: factory.revenue ? Number(factory.revenue) : undefined,
      exportShare: factory.exportShare ? Number(factory.exportShare) : 0,
      exportDestination: factory.exportDestination.trim(),
    }

    setBusy('form')
    try {
      if (googleProfile) {
        if (!googleCredential.current) {
          throw new Error('Google session expired. Please try again.')
        }
        await signInWithGoogle(googleCredential.current, companyPayload)
      } else {
        await signUp({
          name: fullName.trim(),
          email: email.trim(),
          password,
          company: companyPayload,
        })
      }
      navigate('/', { replace: true })
    } catch (err) {
      setError(messageOf(err, 'Could not create your workspace. Please try again.'))
    } finally {
      setBusy(null)
    }
  }

  const passwordScore = strengthOf(password)
  const strengthLabel =
    passwordScore <= 1
      ? 'Weak'
      : passwordScore === 2
        ? 'Fair'
        : passwordScore === 3
          ? 'Good'
          : 'Strong'

  return (
    <div className="flex min-h-screen flex-col bg-ink text-fg lg:h-screen lg:overflow-hidden">
      {/* Minimal Top Bar */}
      <header className="sticky top-0 z-20 shrink-0 border-b border-line/80 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between px-5 sm:px-8">
          <Brand />
          <div className="flex items-center gap-2.5">
            <span className="hidden text-[12px] text-[#64748b] sm:inline">
              MFFS Sustainability · IIT Indore
            </span>
            <span className="rounded-full border border-line bg-[#f8fafc] px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#475569]">
              FY 2026–27
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-center px-5 py-6 sm:px-8 lg:min-h-0 lg:py-4">
        <div
          className={`w-full ${
            isFactoryStep
              ? 'flex justify-center'
              : 'grid items-center gap-10 lg:grid-cols-[1.05fr_430px] lg:gap-14'
          }`}
        >
          {/* Left Editorial Column (hidden on Step 2 so factory form stays centered & spacious) */}
          {!isFactoryStep && (
            <section className="max-w-[560px]">
              <div className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1 text-[11.5px] font-medium text-[#475569] shadow-[0_1px_2px_rgba(10,18,34,0.03)]">
                <span className="h-1.5 w-1.5 rounded-full bg-jade" />
                Industrial decarbonisation decision engine
              </div>

              <h1 className="mt-4 font-display text-[34px] font-bold leading-[1.06] tracking-[-0.035em] text-fg sm:text-[40px]">
                Turn utility bills into a ranked decarbonisation plan.
              </h1>

              <p className="mt-3.5 max-w-[48ch] text-[15px] leading-relaxed text-[#475569]">
                Build a traceable Scope 1 &amp; 2 baseline from existing plant
                records, quantify EU CBAM exposure, and simulate green capex by
                rupees saved per tonne abated.
              </p>

              {/* Minimal Proof Strip */}
              <div className="mt-6 grid grid-cols-3 divide-x divide-line overflow-hidden rounded-[12px] border border-line bg-white shadow-[0_1px_2px_rgba(10,18,34,0.03)]">
                <div className="px-4 py-3 sm:px-5">
                  <p className="text-[11px] font-medium text-[#64748b]">
                    Baseline
                  </p>
                  <p className="num mt-0.5 text-[18px] font-bold text-fg sm:text-[19px]">
                    19,800
                  </p>
                  <p className="text-[11px] text-[#64748b]">tCO₂e / yr</p>
                </div>
                <div className="px-4 py-3 sm:px-5">
                  <p className="text-[11px] font-medium text-[#64748b]">
                    CBAM exposure
                  </p>
                  <p className="num mt-0.5 text-[18px] font-bold text-fg sm:text-[19px]">
                    ₹2.69 Cr
                  </p>
                  <p className="text-[11px] text-[#64748b]">at €70/t CO₂</p>
                </div>
                <div className="px-4 py-3 sm:px-5">
                  <p className="text-[11px] font-medium text-[#64748b]">
                    Blended payback
                  </p>
                  <p className="num mt-0.5 text-[18px] font-bold text-jade sm:text-[19px]">
                    2.14 yrs
                  </p>
                  <p className="text-[11px] text-[#64748b]">−935 t/yr abated</p>
                </div>
              </div>

              {/* Clean Highlights */}
              <ul className="mt-5 space-y-2">
                {HIGHLIGHTS.map((item) => (
                  <li
                    key={item}
                    className="flex items-start gap-2.5 text-[13px] text-[#334155]"
                  >
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-jade-light text-jade">
                      <Check size={11} strokeWidth={2.8} />
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Right Auth Card */}
          <section
            className="w-full"
            style={{ maxWidth: isFactoryStep ? 740 : 430 }}
          >
            <div className="rounded-[14px] border border-[#dfe6f0] bg-white p-5 shadow-[0_1px_2px_rgba(10,18,34,0.04),0_20px_44px_-28px_rgba(10,18,34,0.14)] sm:p-6 lg:max-h-[calc(100vh-104px)] lg:overflow-y-auto">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-[21px] font-bold tracking-[-0.025em] text-fg">
                    {isRegister
                      ? activeStep === 1
                        ? 'Create your account'
                        : 'Set up your factory'
                      : 'Sign in'}
                  </h2>
                  <p className="mt-0.5 text-[13px] text-[#64748b]">
                    {isRegister
                      ? activeStep === 1
                        ? 'Step 1 of 2 · Account credentials'
                        : 'Step 2 of 2 · Sets grid factors & sector benchmark'
                      : 'Access your plant baseline and simulations'}
                  </p>
                </div>

                {isRegister && (
                  <span className="num shrink-0 rounded-full border border-line bg-[#f8fafc] px-2.5 py-0.5 text-[11px] font-semibold text-[#475569]">
                    {activeStep} / 2
                  </span>
                )}
              </div>

              {/* Segmented Tabs */}
              {!isFactoryStep && (
                <div
                  role="tablist"
                  aria-label="Authentication"
                  className="relative mt-4 grid grid-cols-2 rounded-[9px] border border-line bg-[#f4f6fa] p-1"
                >
                  <span
                    className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[6px] border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(10,18,34,0.06)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                    style={{
                      transform:
                        mode === 'signin'
                          ? 'translateX(0)'
                          : 'translateX(100%)',
                    }}
                    aria-hidden="true"
                  />
                  {(
                    [
                      ['signin', 'Sign in'],
                      ['signup', 'Create account'],
                    ] as const
                  ).map(([value, label]) => (
                    <button
                      key={value}
                      role="tab"
                      aria-selected={mode === value}
                      onClick={() => switchMode(value)}
                      className={`relative z-10 h-8.5 rounded-[6px] text-[13px] font-semibold transition-colors ${
                        mode === value
                          ? 'text-fg'
                          : 'text-[#64748b] hover:text-fg-dim'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              <div key={`${mode}-${activeStep}`} className="auth-step">
                {error && (
                  <div
                    role="alert"
                    className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-[#fecaca] bg-[#fef2f2] px-3 py-2.5"
                  >
                    <AlertCircle
                      size={15}
                      className="mt-0.5 shrink-0 text-red"
                    />
                    <p className="text-[12.5px] font-medium leading-snug text-[#991b1b]">
                      {error}
                    </p>
                  </div>
                )}

                {notice && !error && (
                  <div className="mt-4 rounded-[8px] border border-[#bfdbfe] bg-[#eff6ff] px-3 py-2.5 text-[12.5px] font-medium leading-snug text-[#1e40af]">
                    {notice}
                  </div>
                )}

                {/* ------------------------ Sign In ------------------------ */}
                {!isRegister && (
                  <form
                    onSubmit={submitSignIn}
                    className="mt-4 space-y-3"
                    noValidate
                  >
                    <Field id="signin-email" label="Work email">
                      <input
                        id="signin-email"
                        type="email"
                        className="field h-10"
                        placeholder="you@company.com"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </Field>

                    <Field id="signin-password" label="Password">
                      <div className="relative">
                        <input
                          id="signin-password"
                          type={showPassword ? 'text' : 'password'}
                          className="field h-10 pr-10"
                          placeholder="••••••••"
                          autoComplete="current-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-1.5 top-1/2 flex h-7.5 w-7.5 -translate-y-1/2 items-center justify-center rounded-[6px] text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-fg"
                          aria-label={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={15} />
                          ) : (
                            <Eye size={15} />
                          )}
                        </button>
                      </div>
                    </Field>

                    <button
                      type="submit"
                      disabled={busy !== null}
                      className="btn btn-primary h-10 w-full text-[13.5px]"
                    >
                      {busy === 'form' ? (
                        <Loader2 size={15} className="animate-spin" />
                      ) : (
                        <>
                          Sign in
                          <ArrowRight size={15} />
                        </>
                      )}
                    </button>
                  </form>
                )}

                {/* -------------------- Register Step 1 -------------------- */}
                {isRegister && activeStep === 1 && (
                  <form
                    onSubmit={submitAccountStep}
                    className="mt-4 space-y-3"
                    noValidate
                  >
                    <Field id="signup-name" label="Full name">
                      <input
                        id="signup-name"
                        className="field h-10"
                        placeholder="Ramesh Kumar"
                        autoComplete="name"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                      />
                    </Field>

                    <Field id="signup-email" label="Work email">
                      <input
                        id="signup-email"
                        type="email"
                        className="field h-10"
                        placeholder="you@company.com"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                      />
                    </Field>

                    <Field id="signup-password" label="Password">
                      <div className="relative">
                        <input
                          id="signup-password"
                          type={showPassword ? 'text' : 'password'}
                          className="field h-10 pr-10"
                          placeholder="Create a password"
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          className="absolute right-1.5 top-1/2 flex h-7.5 w-7.5 -translate-y-1/2 items-center justify-center rounded-[6px] text-[#64748b] transition-colors hover:bg-[#f1f5f9] hover:text-fg"
                          aria-label={
                            showPassword ? 'Hide password' : 'Show password'
                          }
                        >
                          {showPassword ? (
                            <EyeOff size={15} />
                          ) : (
                            <Eye size={15} />
                          )}
                        </button>
                      </div>
                      {password && (
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className="flex flex-1 gap-1.5" aria-hidden="true">
                            {[0, 1, 2, 3].map((i) => (
                              <span
                                key={i}
                                className={`h-1 flex-1 rounded-full transition-colors ${
                                  passwordScore > i
                                    ? passwordScore <= 1
                                      ? 'bg-red'
                                      : passwordScore === 2
                                        ? 'bg-amber'
                                        : 'bg-jade'
                                    : 'bg-line'
                                }`}
                              />
                            ))}
                          </div>
                          <span className="text-[11px] font-medium text-[#64748b]">
                            {strengthLabel}
                          </span>
                        </div>
                      )}
                    </Field>

                    <button
                      type="submit"
                      disabled={busy !== null}
                      className="btn btn-primary h-10 w-full text-[13.5px]"
                    >
                      Continue
                      <ArrowRight size={15} />
                    </button>
                  </form>
                )}

                {/* -------------------- Register Step 2 -------------------- */}
                {isFactoryStep && (
                  <form
                    onSubmit={submitFactory}
                    className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
                    noValidate
                  >
                    {googleProfile && (
                      <div className="flex items-center gap-2.5 rounded-[8px] border border-[#bbf7d0] bg-[#f0fdf4] px-3.5 py-2.5 sm:col-span-2 lg:col-span-6">
                        <Check size={15} className="shrink-0 text-jade" />
                        <p className="truncate text-[12.5px] font-medium text-[#166534]">
                          Google linked · {googleProfile.email}
                        </p>
                      </div>
                    )}

                    <Field
                      id="factory-name"
                      label="Factory name"
                      className="sm:col-span-2 lg:col-span-6"
                    >
                      <input
                        id="factory-name"
                        className="field h-10.5"
                        placeholder="Sharma Steel Pvt Ltd"
                        autoComplete="organization"
                        value={factory.name}
                        onChange={(e) =>
                          setFactory((f) => ({ ...f, name: e.target.value }))
                        }
                      />
                    </Field>

                    <div className="sm:col-span-2 lg:col-span-6">
                      <span className="mb-1.5 block text-[12.5px] font-medium text-[#334155]">
                        Factory type
                      </span>
                      <div className="grid grid-cols-4 gap-2 lg:grid-cols-8">
                        {SECTOR_OPTIONS.map((option) => {
                          const Icon = option.icon
                          const selected = factory.sector === option.value
                          return (
                            <button
                              key={option.value}
                              type="button"
                              onClick={() =>
                                setFactory((f) => ({
                                  ...f,
                                  sector: option.value,
                                }))
                              }
                              aria-pressed={selected}
                              className={`relative flex h-[60px] flex-col items-center justify-center gap-1.5 rounded-[9px] border text-[11px] font-semibold transition-all duration-150 ${
                                selected
                                  ? 'border-[#0b1324] bg-[#f8fafc] text-fg shadow-[0_1px_2px_rgba(10,18,34,0.06)]'
                                  : 'border-line bg-white text-[#5b6b82] hover:border-line-strong hover:text-fg'
                              }`}
                            >
                              {selected && (
                                <span className="absolute right-1.5 top-1.5 flex h-3 w-3 items-center justify-center rounded-full bg-[#0b1324]">
                                  <Check
                                    size={7.5}
                                    strokeWidth={3.5}
                                    className="text-white"
                                  />
                                </span>
                              )}
                              <Icon
                                size={16}
                                strokeWidth={selected ? 2.1 : 1.75}
                                className={
                                  selected ? 'text-fg' : 'text-[#64748b]'
                                }
                              />
                              {option.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <Field
                      id="factory-state"
                      label="Plant state"
                      className="lg:col-span-2"
                    >
                      <select
                        id="factory-state"
                        className="field h-10.5"
                        value={factory.state}
                        onChange={(e) =>
                          setFactory((f) => ({ ...f, state: e.target.value }))
                        }
                      >
                        {STATES.map((state) => (
                          <option key={state} value={state}>
                            {state}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <Field
                      id="factory-tariff"
                      label="Power tariff (₹/kWh)"
                      className="lg:col-span-2"
                    >
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 num text-[12px] font-medium text-[#64748b]">
                          ₹
                        </span>
                        <input
                          id="factory-tariff"
                          type="number"
                          min="0"
                          step="0.1"
                          className="field num h-10.5 pl-7"
                          value={factory.powerTariff}
                          onChange={(e) =>
                            setFactory((f) => ({
                              ...f,
                              powerTariff: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </Field>

                    <Field
                      id="factory-production"
                      label="Annual production"
                      hint="Sets plant carbon intensity."
                      className="sm:col-span-2 lg:col-span-2"
                    >
                      <div className="grid grid-cols-[1fr_92px] gap-2">
                        <input
                          id="factory-production"
                          type="number"
                          min="1"
                          className="field num h-10.5"
                          placeholder="18000"
                          value={factory.annualProduction}
                          onChange={(e) =>
                            setFactory((f) => ({
                              ...f,
                              annualProduction: e.target.value,
                            }))
                          }
                        />
                        <select
                          className="field h-10.5 px-2 text-[12.5px]"
                          aria-label="Production unit"
                          value={factory.productionUnit}
                          onChange={(e) =>
                            setFactory((f) => ({
                              ...f,
                              productionUnit: e.target.value,
                            }))
                          }
                        >
                          <option value="tonnes">tonnes</option>
                          <option value="units">units</option>
                          <option value="kilolitres">kilolitres</option>
                          <option value="metres">metres</option>
                        </select>
                      </div>
                    </Field>

                    <button
                      type="button"
                      onClick={() => setShowOptional((v) => !v)}
                      className="flex w-full items-center justify-between rounded-[8px] border border-line bg-[#f8fafc] px-3.5 py-2.5 text-[12.5px] font-medium text-fg-dim transition-colors hover:bg-white sm:col-span-2 lg:col-span-6"
                      aria-expanded={showOptional}
                    >
                      Business &amp; export details
                      <span className="flex items-center gap-1.5 text-[11.5px] text-[#64748b]">
                        Optional
                        <ChevronDown
                          size={14}
                          className={`transition-transform duration-300 ${
                            showOptional ? 'rotate-180' : ''
                          }`}
                        />
                      </span>
                    </button>

                    {showOptional && (
                      <div className="auth-step grid grid-cols-2 gap-4 rounded-[9px] border border-line bg-[#fbfcfe] p-4 sm:col-span-2 lg:col-span-6 lg:grid-cols-4">
                        <Field id="factory-employees" label="Employees">
                          <input
                            id="factory-employees"
                            type="number"
                            min="0"
                            className="field num h-10"
                            placeholder="400"
                            value={factory.employees}
                            onChange={(e) =>
                              setFactory((f) => ({
                                ...f,
                                employees: e.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Field id="factory-revenue" label="Revenue (₹ Cr)">
                          <input
                            id="factory-revenue"
                            type="number"
                            min="0"
                            step="0.1"
                            className="field num h-10"
                            placeholder="120"
                            value={factory.revenue}
                            onChange={(e) =>
                              setFactory((f) => ({
                                ...f,
                                revenue: e.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Field id="factory-export" label="Export share (%)">
                          <input
                            id="factory-export"
                            type="number"
                            min="0"
                            max="100"
                            className="field num h-10"
                            placeholder="20"
                            value={factory.exportShare}
                            onChange={(e) =>
                              setFactory((f) => ({
                                ...f,
                                exportShare: e.target.value,
                              }))
                            }
                          />
                        </Field>
                        <Field
                          id="factory-destination"
                          label="Main destination"
                        >
                          <input
                            id="factory-destination"
                            className="field h-10"
                            placeholder="Germany"
                            value={factory.exportDestination}
                            onChange={(e) =>
                              setFactory((f) => ({
                                ...f,
                                exportDestination: e.target.value,
                              }))
                            }
                          />
                        </Field>
                      </div>
                    )}

                    <div className="mt-1 flex items-center gap-2.5 sm:col-span-2 lg:col-span-6">
                      {!googleProfile && (
                        <button
                          type="button"
                          onClick={() => {
                            resetMessages()
                            setStep(1)
                          }}
                          className="btn btn-secondary h-10.5 px-3.5"
                          aria-label="Back to account details"
                        >
                          <ArrowLeft size={15} />
                        </button>
                      )}
                      <button
                        type="submit"
                        disabled={busy !== null}
                        className="btn btn-primary h-10.5 flex-1 text-[13.5px]"
                      >
                        {busy === 'form' ? (
                          <Loader2 size={15} className="animate-spin" />
                        ) : (
                          <>
                            Create workspace
                            <ArrowRight size={15} />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}

                {/* ---------------- Google + Demo Entry ---------------- */}
                {!isFactoryStep && (
                  <>
                    <div className="my-3.5 flex items-center gap-3">
                      <span className="h-px flex-1 bg-line" />
                      <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#94a3b8]">
                        or
                      </span>
                      <span className="h-px flex-1 bg-line" />
                    </div>

                    {googleClientId ? (
                      <div
                        ref={googleButtonRef}
                        className="flex justify-center"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          setNotice(
                            'Google sign-in activates once VITE_GOOGLE_CLIENT_ID is set. Email sign-in works right now.',
                          )
                        }
                        className="btn btn-secondary h-10 w-full"
                      >
                        <GoogleIcon className="h-4 w-4" />
                        Continue with Google
                      </button>
                    )}

                    {!isRegister && (
                      <div className="mt-3.5 flex items-center justify-between border-t border-line pt-3 text-[12px]">
                        <span className="text-[#64748b]">
                          Want to preview first?
                        </span>
                        <button
                          type="button"
                          onClick={signInDemoWorkspace}
                          disabled={busy !== null}
                          className="inline-flex items-center gap-1.5 font-semibold text-fg transition-colors hover:text-forge disabled:opacity-60"
                        >
                          {busy === 'demo' ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Play size={11} className="fill-current text-jade" />
                          )}
                          Open Sharma Steel demo
                        </button>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>

            <p className="mt-2.5 text-center text-[11px] text-[#64748b]">
              Produces a traceable evidence trail, not a third-party verification opinion.
            </p>
          </section>
        </div>
      </main>
    </div>
  )
}

function messageOf(err: unknown, fallback: string) {
  const e = err as {
    response?: { data?: { error?: string } }
    message?: string
  }
  return e?.response?.data?.error || e?.message || fallback
}
