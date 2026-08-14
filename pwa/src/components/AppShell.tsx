import { NavLink, Outlet } from 'react-router-dom'
import {
  Bell,
  Building2,
  Gauge,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Receipt,
  Zap,
  type LucideIcon,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext'

interface NavItem {
  to: string
  label: string
  icon: LucideIcon
}

const tenantNav: NavItem[] = [
  { to: '/', label: 'Home', icon: LayoutDashboard },
  { to: '/dues/rent', label: 'Rent', icon: Building2 },
  { to: '/dues/utility', label: 'Utilities', icon: Zap },
  { to: '/history', label: 'History', icon: Receipt },
  { to: '/announcements', label: 'News', icon: Megaphone },
]

const officerNav: NavItem[] = [
  { to: '/officer/readings/upload', label: 'Reading', icon: Gauge },
  { to: '/announcements', label: 'News', icon: Megaphone },
  { to: '/settings/notifications', label: 'Alerts', icon: Bell },
]

export function AppShell() {
  const { profile, logout } = useAuth()
  const isOfficer = profile?.roles.includes('Utility Site Officer') && !profile.roles.includes('Tenant')
  const nav = isOfficer ? officerNav : tenantNav

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-30 border-b border-gray-200 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            {/* icon-192 rather than the larger source logo.png — same mark, already precached as a manifest icon. */}
            <img src="/branding/icon-192.png" alt="APMASI" className="h-8 w-8 rounded-full sm:h-9 sm:w-9" />
            <span className="truncate text-sm font-bold tracking-wide text-brand-navy sm:text-base">
              APMASI <span className="text-brand-orange">TENANT PORTAL</span>
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {profile?.lessee_name && (
              <span className="hidden max-w-[16rem] truncate text-sm text-gray-500 lg:inline">
                {profile.lessee_name}
              </span>
            )}
            <button
              onClick={() => logout()}
              className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm text-gray-500 transition-colors hover:bg-gray-100 hover:text-brand-navy"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>

        {/* Desktop nav sits under the header; mobile gets a bottom bar instead. */}
        <nav className="mx-auto hidden max-w-2xl gap-1 px-4 pb-2 sm:flex">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive ? 'bg-brand-orange/10 text-brand-orange' : 'text-gray-500 hover:bg-gray-100 hover:text-brand-navy'
                }`
              }
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
              {label}
            </NavLink>
          ))}
        </nav>
      </header>

      <main className="flex-1 px-4 py-5 pb-24 sm:pb-8">
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 flex justify-around border-t border-gray-200 bg-white/95 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) =>
              `flex flex-1 flex-col items-center gap-0.5 rounded-lg py-1 text-[11px] font-medium transition-colors ${
                isActive ? 'text-brand-orange' : 'text-gray-400'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} />
                {label}
              </>
            )}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
