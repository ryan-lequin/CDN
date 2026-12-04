import { useEffect } from 'react'

export function Logo({ size = 36 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#e8a317" />
      <path d="M10 35c5-3 10-3 14 0 4-3 9-3 14 0" stroke="#0e2250" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="15" y="23" width="4.5" height="8" rx="1" fill="#0e2250" />
      <rect x="22" y="18" width="4.5" height="13" rx="1" fill="#0e2250" />
      <rect x="29" y="11" width="4.5" height="20" rx="1" fill="#0e2250" />
    </svg>
  )
}

const ICONS = {
  dashboard: 'M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6V11h-6v9Zm0-16v5h6V4h-6Z',
  clients: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm0 2c-3.300 0-8 1.700-8 5v1h16v-1c0-3.300-4.700-5-8-5Z',
  engagements: 'M10 4h4a2 2 0 0 1 2 2v1h4a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4V6a2 2 0 0 1 2-2Zm0 2v1h4V6h-4Z',
}
export function Icon({ name, className = 'h-5 w-5' }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  )
}

export function Spinner() {
  return (
    <div className="flex justify-center py-16">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-rule border-t-brand" />
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-navy-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  )
}

export function Button({ variant = 'primary', className = '', ...props }) {
  const styles = {
    primary: 'bg-brand text-navy-950 hover:bg-brand-dark hover:text-white font-semibold',
    secondary: 'bg-white text-navy-900 border border-rule hover:bg-slate-50',
    danger: 'bg-redink text-white hover:opacity-90',
  }
  return (
    <button
      className={`rounded-md px-4 py-2 text-sm transition-colors disabled:opacity-50 ${styles[variant]} ${className}`}
      {...props}
    />
  )
}

export function Field({ label, children }) {
  return (
    <label className="block">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      {children}
    </label>
  )
}

export const inputCls =
  'w-full rounded-md border border-rule bg-white px-3 py-2 text-sm outline-none transition-colors focus:border-navy-700'

export function EmptyState({ title, hint, action }) {
  return (
    <div className="px-4 py-14 text-center">
      <p className="font-display text-lg font-semibold text-navy-900">{title}</p>
      {hint && <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{hint}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Modal({ title, onClose, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-navy-950/60 p-4 backdrop-blur-[2px]">
      <div className="pop mt-10 w-full max-w-lg overflow-hidden rounded-xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b-[3px] border-double border-navy-900 px-6 py-4">
          <h2 className="text-xl font-semibold text-navy-900">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="text-2xl leading-none text-slate-400 hover:text-slate-700">×</button>
        </div>
        <div className="p-6">{children}</div>
      </div>
    </div>
  )
}

const TONE = {
  new: ['bg-slate-100 text-slate-700', 'bg-slate-400'],
  in_progress: ['bg-blue-50 text-blue-800', 'bg-blue-500'],
  waiting_on_client: ['bg-amber-50 text-amber-800', 'bg-amber-500'],
  waiting_on_agency: ['bg-violet-50 text-violet-800', 'bg-violet-500'],
  completed: ['bg-emerald-50 text-emerald-800', 'bg-emerald-600'],
  cancelled: ['bg-rose-50 text-rose-800', 'bg-rose-500'],
}

export const STATUS_LABELS = {
  new: 'New',
  in_progress: 'In progress',
  waiting_on_client: 'Waiting on client',
  waiting_on_agency: 'Waiting on agency',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export function StatusBadge({ status }) {
  const [box, dot] = TONE[status] ?? TONE.new
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ${box}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {STATUS_LABELS[status] ?? status}
    </span>
  )
}

export const peso = (n) =>
  n == null ? '—' : new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(n)

export const fmtDate = (d) =>
  d ? new Date(d + (d.length === 10 ? 'T00:00:00' : '')).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' }) : '—'
