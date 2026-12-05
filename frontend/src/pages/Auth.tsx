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
  Lock,
  Mail,
  MapPin,
  ScrollText,
  ShieldCheck,
  Shirt,
  UserRound,
  Zap,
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

const STEPS = [
  [
    'Profile',
    'Sector, state, annual output and export share set the emission factors.',
  ],
  [
    'Bills',
    'Electricity, fuel and production records become one review table.',
  ],
  [
    'Decision',
    'A ranked portfolio with capital, payback and tonnes abated.',
  ],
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
      <rect width="32" height="32" rx="3" fill="#111827" />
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
        <span className="mt-1 block text-[9px] font-bold tracking-[0.14em] text-[#64748b]">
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
  icon,
  hint,
  children,
  className = '',
}: {
  id: string
  label: string
  icon?: ReactNode
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label flex items-center gap-1.5">
        {icon && <span className="text-[#8b9bb0]">{icon}</span>}
        {label}
      </label>
      {children}
      {hint && (
        <p className="auth-hint mt-1.5 text-[11px] leading-snug text-[#64748b]">{hint}</p>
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

  // Pull the Google client id from the API.
  useEffect(() => {
    let alive = true
    fetchAuthConfig()
      .then((cfg) => {
        if (!alive) return
        if (cfg.googleClientId) {
          setGoogleClientId((prev) => prev || cfg.googleClientId)
        }
      })
      .catch(() => {
        /* config endpoint unavailable — Google button stays in explain mode */
      })
    return () => {
      alive = false
    }
  }, [])

  // Load Google Identity Services and render the official button.
  useEffect(() => {
    if (!googleClientId) return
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
  }, [googleClientId, signInWithGoogle, navigate])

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

  return (
    <div className="auth-page flex min-h-screen flex-col bg-ink lg:h-screen lg:min-h-0 lg:overflow-hidden">
      {/* ------------------------------------------------------------------ */}
      {/* App-style top bar                                                  */}
      {/* ------------------------------------------------------------------ */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-line bg-white/85 backdrop-blur-xl">
        <div className="auth-topbar mx-auto flex h-[64px] w-full max-w-[1520px] items-center gap-3 px-4 sm:px-8">
          <Brand />
          <div className="ml-auto flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 text-[11.5px] font-medium text-[#52627a] md:inline-flex">
              <ShieldCheck size={13} className="text-jade" />
              Evidence trail, not a verification opinion
            </span>
            <span className="pill num text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#52627a]">
              FY 2026–27
            </span>
          </div>
        </div>
      </header>

      <main className="auth-main relative mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-8 px-4 py-8 sm:px-8 lg:flex-row lg:items-start lg:justify-center lg:gap-16 lg:overflow-y-auto lg:py-6">
        {/* Faint ledger ruling behind the hero */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-full"
          style={{
            backgroundImage:
              'repeating-linear-gradient(to bottom, rgba(148,163,184,0.16) 0 1px, transparent 1px 46px)',
            maskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.9), transparent 92%)',
            WebkitMaskImage:
              'linear-gradient(to bottom, rgba(0,0,0,0.9), transparent 92%)',
          }}
        />

        {/* -------------------------------------------------------------- */}
        {/* Narrative — folds away when the factory form needs room          */}
        {/* -------------------------------------------------------------- */}
        <section
          aria-hidden={isFactoryStep ? true : undefined}
          className={[
            'auth-panel auth-hero min-w-0',
            isFactoryStep
              ? 'hidden lg:block lg:h-0 lg:basis-0 lg:-translate-x-6 lg:overflow-hidden lg:opacity-0 lg:pointer-events-none'
              : 'block lg:h-auto lg:basis-[760px] lg:opacity-100',
          ].join(' ')}
        >
          <div className="lg:my-auto lg:w-[760px]">
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-[#52627a]">
              <span className="h-1.5 w-1.5 rounded-full bg-jade pulse-dot" />
              MFFS Sustainability Hackathon · IIT Indore
            </span>

            <h1 className="auth-hero-title mt-6 max-w-[16ch] font-display text-[34px] font-bold leading-[1.03] tracking-[-0.04em] text-fg sm:text-[46px] lg:text-[56px]">
              Carbon intelligence for Indian manufacturers
              <span className="text-[#0d9488]">.</span>
            </h1>

            <p className="mt-5 max-w-[54ch] text-[15px] leading-relaxed text-fg-dim sm:text-[16px]">
              Turn the bills your factory already has into a plant-level carbon
              baseline — then rank green investment by rupees saved per tonne
              abated.
            </p>

            <ol className="auth-hero-steps mt-8 hidden divide-y divide-line overflow-hidden rounded-[12px] border border-line bg-white md:block">
              {STEPS.map(([title, body], i) => (
                <li key={title} className="flex gap-4 px-5 py-3.5">
                  <span className="num mt-[1px] w-6 shrink-0 text-[12px] font-bold text-[#93a3b8]">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] font-bold tracking-[-0.01em] text-fg">
                      {title}
                    </p>
                    <p className="mt-1 text-[13px] leading-relaxed text-[#5b6b82]">
                      {body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* -------------------------------------------------------------- */}
        {/* Form card — widens into a two/three-column factory layout       */}
        {/* -------------------------------------------------------------- */}
        <section
          className="auth-card mx-auto w-full shrink-0 lg:my-auto"
          style={{ maxWidth: isFactoryStep ? 1080 : 540 }}
        >
          <div className="auth-card-box card p-6 shadow-[0_1px_2px_rgba(10,18,34,0.04),0_40px_72px_-52px_rgba(10,18,34,0.45)] hover:translate-y-0 sm:p-7">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="eyebrow">
                  {isRegister ? 'New workspace' : 'Workspace access'}
                </p>
                <h2 className="mt-2 text-[23px] font-semibold leading-tight tracking-[-0.025em] text-fg">
                  {isRegister
                    ? activeStep === 1
                      ? 'Create your account'
                      : 'Set up your factory'
                    : 'Sign in'}
                </h2>
              </div>
              {isRegister ? (
                <span className="pill num shrink-0 text-[10px] font-semibold text-[#52627a]">
                  Step {activeStep} / 2
                </span>
              ) : (
                <span className="pill shrink-0 text-[10px] font-semibold text-[#52627a]">
                  <span className="h-1.5 w-1.5 rounded-full bg-jade" />
                  Secure
                </span>
              )}
            </div>

            <p className="mt-2 text-[13.5px] leading-relaxed text-[#5b6b82]">
              {isRegister
                ? activeStep === 1
                  ? 'Your workspace stays private to your factory.'
                  : 'These fields set your emission factors and sector benchmark.'
                : 'Open your carbon workspace — bills, baseline and investment plan.'}
            </p>

            {/* Tabs — hidden once the factory step owns the card */}
            {!isFactoryStep && (
              <div
                role="tablist"
                aria-label="Authentication"
                className="auth-tabs relative mt-5 grid grid-cols-2 rounded-[10px] border border-line bg-[#f4f6fa] p-1"
              >
                <span
                  className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-[6px] border border-[#e2e8f0] bg-white shadow-[0_1px_2px_rgba(10,18,34,0.08)] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{
                    transform:
                      mode === 'signin' ? 'translateX(0)' : 'translateX(100%)',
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
                    className={`relative z-10 h-10 rounded-[7px] text-[13px] font-semibold transition-colors ${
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
                  className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-[#f3d3d3] bg-[#fdf4f4] px-3 py-2.5"
                >
                  <AlertCircle size={14} className="mt-0.5 shrink-0 text-red" />
                  <p className="text-[12px] font-medium leading-snug text-[#9f1c1c]">
                    {error}
                  </p>
                </div>
              )}
              {notice && !error && (
                <div className="mt-4 rounded-[8px] border border-[#d8e6f6] bg-[#f3f8fd] px-3 py-2.5 text-[12px] font-medium leading-snug text-[#1e4b78]">
                  {notice}
                </div>
              )}

              {/* ---------------------------- Sign in ---------------------------- */}
              {!isRegister && (
                <form onSubmit={submitSignIn} className="auth-form mt-5 space-y-4" noValidate>
                  <Field id="signin-email" label="Work email" icon={<Mail size={12} />}>
                    <input
                      id="signin-email"
                      type="email"
                      className="field"
                      placeholder="you@company.com"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>

                  <Field
                    id="signin-password"
                    label="Password"
                    icon={<Lock size={12} />}
                  >
                    <div className="relative">
                      <input
                        id="signin-password"
                        type={showPassword ? 'text' : 'password'}
                        className="field pr-11"
                        placeholder="••••••••"
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[6px] text-[#64748b] transition-colors hover:bg-elevated hover:text-fg"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                  </Field>

                  <button
                    type="submit"
                    disabled={busy !== null}
                    className="btn btn-primary !mt-4 h-12 w-full"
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

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={signInDemoWorkspace}
                      disabled={busy !== null}
                      className="cursor-pointer bg-transparent p-0 text-[11.5px] font-medium text-[#9aa7b6] transition-colors hover:text-[#64748b] disabled:cursor-default disabled:opacity-60"
                    >
                      demo-workspace
                    </button>
                  </div>
                </form>
              )}

              {/* ------------------------- Register step 1 ----------------------- */}
              {isRegister && activeStep === 1 && (
                <form
                  onSubmit={submitAccountStep}
                  className="auth-form mt-5 space-y-4"
                  noValidate
                >
                  <Field id="signup-name" label="Full name" icon={<UserRound size={12} />}>
                    <input
                      id="signup-name"
                      className="field"
                      placeholder="Ramesh Kumar"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </Field>

                  <Field id="signup-email" label="Work email" icon={<Mail size={12} />}>
                    <input
                      id="signup-email"
                      type="email"
                      className="field"
                      placeholder="you@company.com"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </Field>

                  <Field
                    id="signup-password"
                    label="Password"
                    icon={<Lock size={12} />}
                    hint="Choose any password you'll remember."
                  >
                    <div className="relative">
                      <input
                        id="signup-password"
                        type={showPassword ? 'text' : 'password'}
                        className="field pr-11"
                        placeholder="Enter a password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-[6px] text-[#64748b] transition-colors hover:bg-elevated hover:text-fg"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                      </button>
                    </div>
                    <div className="auth-strength mt-2 flex gap-1.5" aria-hidden="true">
                      {[0, 1, 2, 3].map((i) => (
                        <span
                          key={i}
                          className={`h-1 flex-1 rounded-full transition-colors ${
                            password && passwordScore > i
                              ? passwordScore <= 1
                                ? 'bg-[#dc2626]'
                                : passwordScore === 2
                                  ? 'bg-[#d97706]'
                                  : 'bg-jade'
                              : 'bg-[#e5eaf2]'
                          }`}
                        />
                      ))}
                    </div>
                  </Field>

                  <button
                    type="submit"
                    disabled={busy !== null}
                    className="btn btn-primary !mt-4 h-12 w-full"
                  >
                    Continue
                    <ArrowRight size={15} />
                  </button>
                </form>
              )}

              {/* ------------------------- Register step 2 ----------------------- */}
              {isFactoryStep && (
                <form
                  onSubmit={submitFactory}
                  className="auth-form auth-form-grid mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
                  noValidate
                >
                  {googleProfile && (
                    <div className="flex items-center gap-2.5 rounded-[8px] border border-[#dcebdf] bg-[#f3fbf5] px-3 py-2.5 sm:col-span-2 lg:col-span-6">
                      <Check size={14} className="shrink-0 text-jade" />
                      <p className="truncate text-[12px] font-medium text-[#166534]">
                        Google linked · {googleProfile.email}
                      </p>
                    </div>
                  )}

                  <Field
                    id="factory-name"
                    label="Factory name"
                    icon={<Building2 size={12} />}
                    className="sm:col-span-2 lg:col-span-6"
                  >
                    <input
                      id="factory-name"
                      className="field"
                      placeholder="Sharma Steel Pvt Ltd"
                      autoComplete="organization"
                      value={factory.name}
                      onChange={(e) =>
                        setFactory((f) => ({ ...f, name: e.target.value }))
                      }
                    />
                  </Field>

                  <div className="sm:col-span-2 lg:col-span-6">
                    <span className="label flex items-center gap-1.5">
                      <span className="text-[#8b9bb0]">
                        <Factory size={12} />
                      </span>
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
                              setFactory((f) => ({ ...f, sector: option.value }))
                            }
                            aria-pressed={selected}
                            className={`relative flex h-[64px] flex-col items-center justify-center gap-2 rounded-[9px] border text-[11.5px] font-semibold transition-all duration-150 ${
                              selected
                                ? 'border-[#0b1324] bg-white text-fg shadow-[0_1px_3px_rgba(10,18,34,0.10)]'
                                : 'border-[#e2e8f0] bg-[#fbfcfe] text-[#5b6b82] hover:border-[#c3cedd] hover:bg-white hover:text-fg'
                            }`}
                          >
                            {selected && (
                              <span className="absolute right-1.5 top-1.5 flex h-3 w-3 items-center justify-center rounded-full bg-[#0b1324]">
                                <Check size={7.5} strokeWidth={3.5} className="text-white" />
                              </span>
                            )}
                            <Icon
                              size={17}
                              strokeWidth={selected ? 2.2 : 1.9}
                              className={selected ? 'text-fg' : 'text-[#64748b]'}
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
                    icon={<MapPin size={12} />}
                    className="lg:col-span-2"
                  >
                    <select
                      id="factory-state"
                      className="field"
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
                    label="Power tariff"
                    icon={<Zap size={12} />}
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
                        className="field pl-7 num"
                        value={factory.powerTariff}
                        onChange={(e) =>
                          setFactory((f) => ({ ...f, powerTariff: e.target.value }))
                        }
                      />
                    </div>
                  </Field>

                  <Field
                    id="factory-production"
                    label="Annual production"
                    icon={<Factory size={12} />}
                    hint="Sets plant intensity."
                    className="sm:col-span-2 lg:col-span-2"
                  >
                    <div className="grid grid-cols-[1fr_100px] gap-2">
                      <input
                        id="factory-production"
                        type="number"
                        min="1"
                        className="field num"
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
                        className="field px-2.5 text-[12.5px]"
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
                    className="flex w-full items-center justify-between rounded-[9px] border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-[12.5px] font-semibold text-fg-dim transition-colors hover:bg-white sm:col-span-2 lg:col-span-6"
                    aria-expanded={showOptional}
                  >
                    Business details
                    <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#7b8ba0]">
                      Optional
                      <ChevronDown
                        size={14}
                        className={`transition-transform duration-300 ${showOptional ? 'rotate-180' : ''}`}
                      />
                    </span>
                  </button>

                  {showOptional && (
                    <div className="auth-step grid grid-cols-2 gap-4 rounded-[10px] border border-[#e2e8f0] bg-[#fbfcfe] p-4 sm:col-span-2 lg:col-span-6 lg:grid-cols-4">
                      <Field id="factory-employees" label="Employees">
                        <input
                          id="factory-employees"
                          type="number"
                          min="0"
                          className="field num"
                          placeholder="400"
                          value={factory.employees}
                          onChange={(e) =>
                            setFactory((f) => ({ ...f, employees: e.target.value }))
                          }
                        />
                      </Field>
                      <Field id="factory-revenue" label="Revenue (₹ Cr)">
                        <input
                          id="factory-revenue"
                          type="number"
                          min="0"
                          step="0.1"
                          className="field num"
                          placeholder="120"
                          value={factory.revenue}
                          onChange={(e) =>
                            setFactory((f) => ({ ...f, revenue: e.target.value }))
                          }
                        />
                      </Field>
                      <Field id="factory-export" label="Export share (%)">
                        <input
                          id="factory-export"
                          type="number"
                          min="0"
                          max="100"
                          className="field num"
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
                      <Field id="factory-destination" label="Main destination">
                        <input
                          id="factory-destination"
                          className="field"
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

                  <div className="flex items-center gap-2 !mt-1 sm:col-span-2 lg:col-span-6">
                    {!googleProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          resetMessages()
                          setStep(1)
                        }}
                        className="btn btn-secondary h-12 px-3"
                        aria-label="Back to account details"
                      >
                        <ArrowLeft size={15} />
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={busy !== null}
                      className="btn btn-primary h-12 flex-1"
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

              {!isFactoryStep && (
                <>
                  <div className="auth-or my-4 flex items-center gap-3">
                    <span className="h-px flex-1 bg-line" />
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#8296b0]">
                      or
                    </span>
                    <span className="h-px flex-1 bg-line" />
                  </div>

                  {googleClientId ? (
                    <div ref={googleButtonRef} className="flex justify-center" />
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        setNotice(
                          'Google sign-in activates once VITE_GOOGLE_CLIENT_ID is set. Email sign-in works right now.',
                        )
                      }
                      className="btn btn-secondary h-12 w-full"
                    >
                      <GoogleIcon className="h-4 w-4" />
                      Continue with Google
                    </button>
                  )}
                </>
              )}
            </div>
          </div>

          <p className="auth-card-note mt-3.5 text-center text-[11.5px] leading-relaxed text-[#8296b0]">
            Your factory data stays inside your workspace. Green Ledger produces
            an evidence trail, not a verification opinion.
          </p>
        </section>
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
