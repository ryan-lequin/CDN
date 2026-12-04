import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { PageHeader, Spinner, StatusBadge } from '../components/ui'

const today = () => new Date().toISOString().slice(0, 10)
const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)

async function loadDashboard() {
  const count = (q) => q.then(({ count, error }) => { if (error) throw error; return count ?? 0 })

  const [clients, open, overdueEng, overdueTax, upcoming, filings] = await Promise.all([
    count(supabase.from('clients').select('*', { count: 'exact', head: true }).eq('is_active', true)),
    count(supabase.from('engagements').select('*', { count: 'exact', head: true }).not('status', 'in', '(completed,cancelled)')),
    count(supabase.from('engagements').select('*', { count: 'exact', head: true }).not('status', 'in', '(completed,cancelled)').lt('due_date', today())),
    count(supabase.from('tax_filings').select('*', { count: 'exact', head: true }).in('status', ['pending', 'prepared', 'overdue']).lt('due_date', today())),
    supabase
      .from('engagements')
      .select('id, status, due_date, clients(name), service_types(name)')
      .not('status', 'in', '(completed,cancelled)')
      .gte('due_date', today())
      .lte('due_date', inDays(14))
      .order('due_date')
      .limit(8),
    supabase
      .from('tax_filings')
      .select('id, form_code, period_label, due_date, clients(name)')
      .in('status', ['pending', 'prepared'])
      .gte('due_date', today())
      .lte('due_date', inDays(14))
      .order('due_date')
      .limit(8),
  ])

  return {
    clients, open, overdueEng, overdueTax,
    upcoming: upcoming.data ?? [],
    filings: filings.data ?? [],
  }
}

const greeting = () => {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function Summary({ data }) {
  const items = [
    ['Active clients', data.clients, false],
    ['Open engagements', data.open, false],
    ['Overdue engagements', data.overdueEng, true],
    ['Overdue tax filings', data.overdueTax, true],
  ]
  return (
    <div className="mb-8 grid grid-cols-2 overflow-hidden rounded-lg border border-rule bg-white lg:grid-cols-4">
      {items.map(([label, value, alert], i) => (
        <div key={label} className={`border-rule p-5 ${i < 2 ? 'border-b lg:border-b-0' : ''} ${i % 2 === 0 ? 'border-r' : 'lg:border-r'} ${i === 3 ? 'lg:border-r-0' : ''}`}>
          <div className={`font-display text-4xl font-semibold ${alert && value > 0 ? 'text-redink' : 'text-navy-900'}`}>{value}</div>
          <div className="mt-1 text-sm text-slate-500">{label}</div>
        </div>
      ))}
    </div>
  )
}

function DateChip({ d }) {
  const dt = new Date(d + 'T00:00:00')
  return (
    <div className="w-12 shrink-0 text-center">
      <div className="font-display text-2xl font-semibold leading-none text-navy-900">{dt.getDate()}</div>
      <div className="mt-0.5 text-xs text-slate-500">{dt.toLocaleDateString('en-PH', { month: 'short' })}</div>
    </div>
  )
}

function Panel({ title, link, children }) {
  return (
    <section className="rounded-lg border border-rule border-t-[4px] border-double border-t-navy-900 bg-white p-5">
      <div className="mb-2 flex items-baseline justify-between">
        <h2 className="text-lg font-semibold text-navy-900">{title}</h2>
        {link}
      </div>
      {children}
    </section>
  )
}

export default function Dashboard() {
  const { profile } = useAuth()
  const { data, isLoading, error } = useQuery({ queryKey: ['dashboard'], queryFn: loadDashboard })

  if (isLoading) return <Spinner />
  if (error) return <p className="text-redink">Could not load the dashboard: {error.message}</p>

  const first = profile?.full_name?.split(' ')[0]
  const today = new Date().toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <>
      <PageHeader title={first ? `${greeting()}, ${first}` : greeting()} subtitle={today} />
      <Summary data={data} />

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Engagements due soon"
          link={<Link to="/engagements" className="text-sm text-navy-700 hover:underline">View all</Link>}
        >
          {data.upcoming.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">Nothing is due in the next two weeks.</p>
          ) : (
            <ul className="divide-y divide-rule">
              {data.upcoming.map((e) => (
                <li key={e.id} className="flex items-center gap-4 py-3">
                  <DateChip d={e.due_date} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-navy-900">{e.clients?.name}</div>
                    <div className="truncate text-sm text-slate-500">{e.service_types?.name}</div>
                  </div>
                  <StatusBadge status={e.status} />
                </li>
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Tax filings due soon">
          {data.filings.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No filings are due in the next two weeks.</p>
          ) : (
            <ul className="divide-y divide-rule">
              {data.filings.map((f) => (
                <li key={f.id} className="flex items-center gap-4 py-3">
                  <DateChip d={f.due_date} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-navy-900">{f.clients?.name}</div>
                    <div className="text-sm text-slate-500">Form {f.form_code}, {f.period_label}</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  )
}
