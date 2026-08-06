import { NavLink } from 'react-router-dom'
import { LayoutGrid, ArrowLeftRight, ShieldAlert, ShieldCheck, LogOut, Share2, Bell, FileText } from 'lucide-react'
import { useAuth } from '../lib/auth'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutGrid, end: true },
  { to: '/transactions', label: 'Transactions', icon: ArrowLeftRight },
  { to: '/alerts', label: 'Alerts', icon: Bell },
  { to: '/reports', label: 'Reports', icon: FileText },
  { to: '/account', label: 'Account', icon: ShieldCheck },
  { to: '/rules', label: 'Fraud rules', icon: ShieldAlert, adminOnly: true },
  { to: '/graph', label: 'Graph', icon: Share2 },
]

export default function Sidebar() {
  const { user, logout } = useAuth()

  return (
    <aside className="flex h-full w-60 flex-col border-r border-base-border bg-base-surface">
      <div className="flex items-center gap-2 px-5 py-5">
        <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent/15">
          <ShieldCheck size={18} className="text-accent" />
        </div>
        <div>
          <div className="font-display text-sm font-semibold leading-none text-text-primary">
            FraudNetZW
          </div>
          <div className="mt-1 text-[10px] uppercase tracking-wider text-text-muted">
            Fraud Ops Console
          </div>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 px-3">
        {NAV_ITEMS.filter((item) => !item.adminOnly || user?.role === 'administrator').map(
          ({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors ${
                  isActive
                    ? 'bg-accent/15 text-accent'
                    : 'text-text-secondary hover:bg-base-raised hover:text-text-primary'
                }`
              }
            >
              <Icon size={16} strokeWidth={2} />
              {label}
            </NavLink>
          )
        )}
      </nav>

      <div className="border-t border-base-border px-3 py-3">
        <div className="mb-2 px-2">
          <div className="truncate text-sm font-medium text-text-primary">{user?.full_name}</div>
          <div className="truncate text-xs capitalize text-text-muted">
            {user?.role?.replace('_', ' ')}
          </div>
        </div>
        <button
          onClick={logout}
          className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm text-text-secondary transition-colors hover:bg-base-raised hover:text-risk-critical"
        >
          <LogOut size={16} />
          Sign out
        </button>
      </div>
    </aside>
  )
}
