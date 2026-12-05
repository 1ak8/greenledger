import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  Bell,
  Building2,
  ChevronRight,
  FileText,
  Files,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Recycle,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { API_BASE } from '../lib/api'
import { useAlerts } from '../lib/alerts'
import { useAuth } from '../lib/auth'
import { useSession } from '../lib/session'

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/company', label: 'Company profile', icon: Building2 },
  { to: '/upload', label: 'Documents', icon: Files },
  { to: '/baseline', label: 'Baseline', icon: Activity },
  { to: '/simulate', label: 'Simulation', icon: SlidersHorizontal },
  { to: '/circular', label: 'Circular economy', icon: Recycle },
  { to: '/library', label: 'Intervention library', icon: Library },
  { to: '/report', label: 'Report', icon: FileText },
]

const SECTOR_LABEL: Record<string, string> = {
  steel: 'Steel',
  cement: 'Cement',
  textile: 'Textile',
  chemical: 'Chemicals',
  'auto-component': 'Auto components',
  foundry: 'Foundry',
  paper: 'Paper & pulp',
  other: 'Manufacturing',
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
    <span className="flex min-w-0 items-center gap-3">
      <BrandMark className="brand-mark h-8 w-8 shrink-0" />
      <span className="min-w-0">
        <span
          className="block truncate text-[21px] font-semibold leading-none tracking-[-0.02em] text-fg"
          style={{ fontFamily: "'Newsreader', Georgia, serif" }}
        >
          Green Ledger
        </span>
        <span className="mt-1 block text-[9.5px] font-bold tracking-[0.14em] text-[#64748b]">
          CARBON INTELLIGENCE
        </span>
      </span>
    </span>
  )
}

export function AppShell() {
  const { company, reset, loadDemo } = useSession()
  const { user, isDemo, signOut } = useAuth()
  const { visible: alerts, count: alertCount, dismissedCount, dismiss, restoreAll } = useAlerts()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [store, setStore] = useState<'file' | 'mongodb' | null>(null)

  const initials = (user?.name || company?.name || 'GL')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')

  useEffect(() => {
    setOpen(false)
    setAlertsOpen(false)
  }, [location.pathname])

  useEffect(() => {
    let alive = true
    fetch(`${API_BASE}/api/health`)
      .then((r) => r.json())
      .then((d) => alive && setStore(d.store))
      .catch(() => alive && setStore(null))
    return () => {
      alive = false
    }
  }, [])

  const current =
    [...NAV]
      .reverse()
      .find((item) =>
        item.end
          ? location.pathname === item.to
          : location.pathname.startsWith(item.to),
      ) ?? NAV[0]

  return (
    <div className="flex min-h-screen">
      {open && (
        <button
          aria-label="Close navigation"
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-30 bg-[#0a1222]/40 backdrop-blur-[2px] lg:hidden"
        />
      )}

      <aside
        className={[
          'fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-[#dde4ee] bg-[#f4f6fa]/95 backdrop-blur-xl sidebar-in',
          'transition-transform duration-200 lg:sticky lg:top-0 lg:h-screen',
          open ? 'translate-x-0' : '-translate-x-full lg:translate-x-0',
        ].join(' ')}
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-[#dde4ee] px-5">
          <button
            onClick={() => navigate('/')}
            className="brand flex min-w-0 items-center text-left"
            aria-label="Green Ledger overview"
          >
            <Brand />
          </button>

          <button
            onClick={() => setOpen(false)}
            className="ml-auto flex h-8 w-8 items-center justify-center rounded-[7px] text-fg-dim transition-colors hover:bg-[#e5eaf2] hover:text-fg lg:hidden"
            aria-label="Close menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav
          aria-label="Workspace"
          className="flex-1 overflow-y-auto px-3 pb-4 pt-5"
        >
          <p className="eyebrow mb-2.5 px-2.5">Workspace</p>
          <ul className="stagger-list space-y-1">
            {NAV.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      [
                        'nav-item group relative flex h-10 items-center gap-3 rounded-[8px] px-3 text-[13px] font-semibold transition-all duration-150',
                        isActive
                          ? 'border border-[#d4dce7] bg-white text-[#0f172a] shadow-[0_1px_3px_rgba(15,23,42,0.06),0_1px_2px_rgba(15,23,42,0.04)]'
                          : 'border border-transparent text-[#556477] hover:bg-white/60 hover:text-[#0f172a]',
                      ].join(' ')
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span
                          className={[
                            'flex h-6 w-6 shrink-0 items-center justify-center transition-colors',
                            isActive
                              ? 'text-[#0f172a]'
                              : 'text-[#64748b] group-hover:text-[#0f172a]',
                          ].join(' ')}
                        >
                          <Icon size={16} strokeWidth={isActive ? 2.2 : 2} />
                        </span>
                        <span className="flex-1 truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="border-t border-[#dde4ee] p-3">
          {user && (
            <div className="mb-2 flex items-center gap-2.5 rounded-[9px] border border-[#dde4ee] bg-white px-2.5 py-2">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#0b1324] text-[11px] font-bold text-white">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="h-full w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  initials
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[12.5px] font-bold leading-tight text-fg">
                  {user.name}
                </p>
                <p className="mt-0.5 truncate text-[11px] font-medium text-[#64748b]">
                  {user.email}
                </p>
              </div>
              <button
                onClick={() => {
                  signOut()
                  navigate('/auth')
                }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] text-[#64748b] transition-colors hover:bg-[#fdf2f2] hover:text-red"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut size={14} />
              </button>
            </div>
          )}

          {isDemo && !user && (
            <div className="mb-2 flex items-center gap-2 rounded-[8px] border border-[#f0e2c8] bg-[#fffaf0] px-2.5 py-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d97706]" />
              <span className="text-[11px] font-bold text-[#92400e]">
                Demo mode
              </span>
              <button
                onClick={() => {
                  signOut()
                  navigate('/auth')
                }}
                className="ml-auto text-[11px] font-semibold text-[#92400e] underline-offset-2 hover:underline"
              >
                Exit
              </button>
            </div>
          )}

          {company ? (
            <div className="rounded-[10px] border border-[#dde4ee] bg-white p-3.5 shadow-[0_2px_8px_rgba(10,18,34,0.04)]">
              <div className="flex items-start gap-2.5">
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border border-[#d4ebdc] bg-[#f2fbf5] text-jade">
                  <Building2 size={14} strokeWidth={2.2} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-bold leading-tight text-fg">
                    {company.name}
                  </div>
                  <p className="mt-1 truncate text-[11.5px] font-medium text-[#64748b]">
                    {SECTOR_LABEL[company.sector] ?? company.sector} ·{' '}
                    {company.state}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-1 border-t border-line pt-2.5">
                {user ? (
                  <button
                    onClick={() => navigate('/company')}
                    className="rounded-[5px] px-2 py-1 text-[11.5px] font-bold text-jade transition-colors hover:bg-[#eaf7ee]"
                  >
                    Company profile
                  </button>
                ) : (
                  <>
                    <button
                      onClick={() => loadDemo()}
                      className="rounded-[5px] px-2 py-1 text-[11.5px] font-bold text-jade transition-colors hover:bg-[#eaf7ee]"
                    >
                      Load demo
                    </button>
                    <span className="h-3 w-px bg-line" aria-hidden="true" />
                    <button
                      onClick={() => {
                        reset()
                        navigate('/company')
                      }}
                      className="rounded-[5px] px-2 py-1 text-[11.5px] font-semibold text-[#64748b] transition-colors hover:bg-elevated hover:text-fg"
                    >
                      Switch
                    </button>
                  </>
                )}
                <span className="ml-auto font-mono text-[10px] font-medium text-[#64748b]">
                  FY26
                </span>
              </div>
            </div>
          ) : (
            <div className="rounded-[10px] border border-[#dde4ee] bg-white p-3.5 shadow-[0_2px_8px_rgba(10,18,34,0.04)]">
              <p className="text-[12.5px] font-semibold text-fg-dim">
                No workspace loaded
              </p>
              <div className="mt-2.5 flex flex-col gap-2">
                <button
                  onClick={() => loadDemo()}
                  className="btn btn-primary h-9 w-full text-[12px]"
                >
                  Load demo workspace
                </button>
                <button
                  onClick={() => navigate('/company')}
                  className="text-left text-[11.5px] font-semibold text-[#64748b] transition-colors hover:text-fg"
                >
                  Create company profile
                </button>
              </div>
            </div>
          )}
          <p className="mt-3 flex items-center gap-1.5 px-1 text-[10.5px] font-medium text-[#5b6b82]">
            <span className="h-1 w-1 rounded-full bg-jade" aria-hidden="true" />
            Carbon figures in tCO₂e · output in declared units
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-[60px] shrink-0 items-center gap-3 border-b border-line bg-white/80 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            onClick={() => setOpen(true)}
            className="btn btn-quiet h-9 w-9 p-0 lg:hidden"
            aria-label="Open menu"
          >
            <Menu size={18} />
          </button>

          <div className="flex min-w-0 items-center gap-2 text-[13px]">
            <span className="hidden font-medium text-[#5b6b82] sm:inline">
              Workspace
            </span>
            <ChevronRight
              size={13}
              className="hidden shrink-0 text-[#b6c2d2] sm:block"
              aria-hidden="true"
            />
            <span className="truncate font-semibold text-fg">
              {current.label}
            </span>
            {company && (
              <>
                <span className="mx-1 hidden h-3.5 w-px bg-line md:block" />
                <span className="hidden max-w-[240px] truncate text-[12.5px] font-medium text-[#64748b] md:block">
                  {company.name}
                </span>
              </>
            )}
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
            <button
              onClick={() => setAlertsOpen(true)}
              className="relative flex h-8 w-8 items-center justify-center rounded-[7px] border border-line bg-white text-fg-dim transition-colors hover:bg-elevated hover:text-fg"
              aria-label={
                alertCount > 0
                  ? `Open alerts, ${alertCount} critical`
                  : 'Open alerts'
              }
              title="Alerts"
            >
              <Bell size={15} strokeWidth={2} />
              {alertCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-[#dc2626] px-1 text-[9.5px] font-bold leading-none text-white ring-2 ring-white">
                  {alertCount}
                </span>
              )}
            </button>
            {company && (
              <span className="num hidden text-[12.5px] font-semibold text-[#52627a] lg:inline">
                Output {company.annualProduction.toLocaleString('en-IN')}{' '}
                {company.productionUnit}/yr
              </span>
            )}
            {store && (
              <span
                className="hidden items-center gap-1.5 rounded-[6px] border border-line bg-white px-2 py-1 text-[11.5px] font-semibold text-fg-dim sm:inline-flex"
                title={
                  store === 'mongodb'
                    ? 'Connected to MongoDB Atlas'
                    : 'Running on the local file store'
                }
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    store === 'mongodb'
                      ? 'bg-[#16a34a] pulse-dot'
                      : 'bg-[#d97706]'
                  }`}
                />
                {store === 'mongodb' ? 'MongoDB Atlas' : 'Local store'}
              </span>
            )}
            <span className="rounded-[6px] border border-line bg-white px-2 py-1 text-[11.5px] font-semibold text-fg-dim">
              FY 2026–27
            </span>
          </div>
        </header>

        <main className="flex-1">
          <div
            key={location.pathname}
            className="page-in mx-auto w-full max-w-[1500px] px-4 py-7 sm:px-6 lg:px-8 lg:py-9"
          >
            <Outlet />
          </div>
        </main>
      </div>

      {alertsOpen && (
        <>
          <button
            aria-label="Close alerts"
            onClick={() => setAlertsOpen(false)}
            className="fixed inset-0 z-40 bg-[#0a1222]/40 backdrop-blur-[2px]"
          />
          <aside
            role="dialog"
            aria-label="Alerts"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[420px] flex-col border-l border-line bg-white shadow-[-24px_0_64px_-24px_rgba(10,18,34,0.35)]"
          >
            <div className="flex h-16 shrink-0 items-center gap-3 border-b border-line px-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#f3d6d6] bg-[#fef5f5] text-[#b91c1c]">
                <AlertTriangle size={15} strokeWidth={2.1} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[14px] font-bold leading-tight text-fg">
                  Alerts
                </p>
                <p className="mt-0.5 text-[11.5px] font-medium text-[#64748b]">
                  {alertCount > 0
                    ? `${alertCount} critical issue${alertCount > 1 ? 's' : ''} need attention`
                    : 'No critical issues right now'}
                </p>
              </div>
              <button
                onClick={() => setAlertsOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-[7px] text-fg-dim transition-colors hover:bg-elevated hover:text-fg"
                aria-label="Close alerts"
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {alerts.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-8 text-center">
                  <span className="flex h-12 w-12 items-center justify-center rounded-full border border-[#d4ebdc] bg-[#f2fbf5] text-jade">
                    <Activity size={20} strokeWidth={1.9} />
                  </span>
                  <p className="mt-4 text-[13.5px] font-bold text-fg">
                    All clear
                  </p>
                  <p className="mt-1.5 max-w-[32ch] text-[12.5px] leading-relaxed text-[#64748b]">
                    No critical alerts on this workspace. Your baseline and
                    plan are within range.
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {alerts.map((alert) => (
                    <li key={alert.id} className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#f3d6d6] bg-[#fef5f5] text-[#b91c1c]">
                          <AlertTriangle size={13.5} strokeWidth={2.2} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-[12.5px] font-bold text-fg">
                            {alert.title}
                          </p>
                          <p className="mt-1 text-[12.5px] leading-relaxed text-[#5b6b82]">
                            {alert.body}
                          </p>
                          <div className="mt-2.5 flex items-center gap-3">
                            {alert.action && (
                              <button
                                onClick={() => {
                                  setAlertsOpen(false)
                                  navigate(alert.action!.to)
                                }}
                                className="text-[12px] font-bold text-forge hover:underline"
                              >
                                {alert.action.label}
                              </button>
                            )}
                            <button
                              onClick={() => dismiss(alert)}
                              className="ml-auto text-[11.5px] font-semibold text-[#64748b] transition-colors hover:text-fg"
                            >
                              Dismiss
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-[#fbfcfe] px-5 py-3">
              <span className="text-[11px] font-medium text-[#64748b]">
                Critical only · recalculated from live figures
              </span>
              {dismissedCount > 0 && (
                <button
                  onClick={restoreAll}
                  className="text-[11.5px] font-semibold text-jade hover:underline"
                >
                  Restore dismissed
                </button>
              )}
            </div>
          </aside>
        </>
      )}
    </div>
  )
}
