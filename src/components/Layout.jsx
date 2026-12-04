import { NavLink, Outlet } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Icon, Logo } from './ui'

const nav = [
  { to: '/', label: 'Dashboard', icon: 'dashboard', end: true },
  { to: '/clients', label: 'Clients', icon: 'clients' },
  { to: '/engagements', label: 'Engagements', icon: 'engagements' },
]

export default function Layout() {
  const { profile, signOut } = useAuth()
  const initial = (profile?.full_name ?? '?').charAt(0).toUpperCase()

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-64 flex-col bg-navy-900 text-white md:flex">
        <div className="flex items-center gap-3 px-5 py-6">
          <Logo />
          <div className="leading-tight">
            <div className="font-display text-lg font-semibold">Dugenio-Nadela</div>
            <div className="text-xs text-white/60">Accounting and Bookkeeping</div>
          </div>
        </div>
        <nav className="flex-1 space-y-1 px-3">
          {nav.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-sm transition-colors ${
                  isActive
                    ? 'border-brand bg-white/10 font-medium text-white'
                    : 'border-transparent text-white/70 hover:bg-white/5 hover:text-white'
                }`
              }
            >
              <Icon name={n.icon} className="h-[18px] w-[18px]" />
              {n.label}
            </NavLink>
          ))}
        </nav>
        <div className="m-3 flex items-center gap-3 rounded-lg bg-white/5 p-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand font-display font-semibold text-navy-950">{initial}</div>
          <div className="min-w-0 flex-1 text-sm leading-tight">
            <div className="truncate font-medium">{profile?.full_name ?? '…'}</div>
            <button onClick={signOut} className="text-xs text-white/60 hover:text-brand">Sign out</button>
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between bg-navy-900 px-4 py-3 text-white md:hidden">
          <Logo size={28} />
          <nav className="flex gap-4 text-sm">
            {nav.map((n) => (
              <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? 'text-brand' : 'text-white/75')}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <button onClick={signOut} className="text-xs text-white/70">Sign out</button>
        </header>
        <main className="mx-auto max-w-6xl p-4 md:p-10">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
