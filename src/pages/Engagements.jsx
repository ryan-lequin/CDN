import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import {
  Button, Field, Modal, PageHeader, Spinner, StatusBadge, STATUS_LABELS,
  inputCls, peso, fmtDate,
} from '../components/ui'

const today = () => new Date().toISOString().slice(0, 10)

function useLookups() {
  return useQuery({
    queryKey: ['lookups'],
    queryFn: async () => {
      const [clients, services, staff] = await Promise.all([
        supabase.from('clients').select('id, name').eq('is_active', true).order('name'),
        supabase.from('service_types').select('id, name, category').eq('is_active', true).order('category').order('name'),
        supabase.from('profiles').select('id, full_name').eq('is_active', true).order('full_name'),
      ])
      for (const r of [clients, services, staff]) if (r.error) throw r.error
      return { clients: clients.data, services: services.data, staff: staff.data }
    },
  })
}

function EngagementForm({ onClose }) {
  const qc = useQueryClient()
  const { session } = useAuth()
  const { data: lookups, isLoading } = useLookups()
  const [form, setForm] = useState({
    client_id: '', service_type_id: '', assigned_to: session.user.id,
    due_date: '', fee_amount: '', notes: '',
  })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('engagements').insert({
        client_id: form.client_id,
        service_type_id: Number(form.service_type_id),
        assigned_to: form.assigned_to || null,
        due_date: form.due_date || null,
        fee_amount: form.fee_amount === '' ? null : Number(form.fee_amount),
        notes: form.notes.trim() || null,
        created_by: session.user.id,
      })
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['engagements'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      onClose()
    },
  })

  // group services by category for the dropdown
  const grouped = (lookups?.services ?? []).reduce((acc, s) => {
    ;(acc[s.category] ||= []).push(s)
    return acc
  }, {})

  return (
    <Modal title="New engagement" onClose={onClose}>
      {isLoading ? <Spinner /> : (
        <form onSubmit={(e) => { e.preventDefault(); save.mutate() }} className="space-y-4">
          <Field label="Client *">
            <select required className={inputCls} value={form.client_id} onChange={set('client_id')}>
              <option value="">Select client…</option>
              {lookups.clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Service *">
            <select required className={inputCls} value={form.service_type_id} onChange={set('service_type_id')}>
              <option value="">Select service…</option>
              {Object.entries(grouped).map(([cat, list]) => (
                <optgroup key={cat} label={cat}>
                  {list.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </optgroup>
              ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Assigned to">
              <select className={inputCls} value={form.assigned_to} onChange={set('assigned_to')}>
                <option value="">Unassigned</option>
                {lookups.staff.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
              </select>
            </Field>
            <Field label="Due date">
              <input type="date" className={inputCls} value={form.due_date} onChange={set('due_date')} />
            </Field>
          </div>
          <Field label="Fee (PHP)">
            <input type="number" step="0.01" min="0" className={inputCls} value={form.fee_amount} onChange={set('fee_amount')} />
          </Field>
          <Field label="Notes">
            <textarea rows={3} className={inputCls} value={form.notes} onChange={set('notes')} />
          </Field>
          {save.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{save.error.message}</p>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Create'}</Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

export default function Engagements() {
  const qc = useQueryClient()
  const [filter, setFilter] = useState('open') // open | all | <status>
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)

  const { data, isLoading, error } = useQuery({
    queryKey: ['engagements'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('engagements')
        .select(`
          id, status, due_date, fee_amount, notes, created_at,
          clients(name),
          service_types(name),
          assignee:profiles!engagements_assigned_to_fkey(full_name)
        `)
        .order('due_date', { ascending: true, nullsFirst: false })
      if (error) throw error
      return data
    },
  })

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }) => {
      const { error } = await supabase
        .from('engagements')
        .update({ status, completed_at: status === 'completed' ? new Date().toISOString() : null })
        .eq('id', id)
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['engagements'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
    },
  })

  const rows = (data ?? []).filter((e) => {
    const isOpen = !['completed', 'cancelled'].includes(e.status)
    if (filter === 'open' && !isOpen) return false
    if (!['open', 'all'].includes(filter) && e.status !== filter) return false
    const q = search.toLowerCase()
    return !q || e.clients?.name.toLowerCase().includes(q) || e.service_types?.name.toLowerCase().includes(q)
  })

  return (
    <>
      <PageHeader
        title="Engagements"
        subtitle="Services in progress for your clients"
        action={<Button onClick={() => setCreating(true)}>+ New engagement</Button>}
      />

      <div className="mb-4 flex flex-wrap gap-3">
        <input
          className={`${inputCls} max-w-xs`}
          placeholder="Search client or service…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className={`${inputCls} max-w-[200px]`} value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="open">Open only</option>
          <option value="all">All</option>
          {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
      </div>

      {isLoading ? <Spinner /> : error ? (
        <p className="text-redink">{error.message}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-rule bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-rule bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">Assigned</th>
                <th className="px-4 py-3">Due</th>
                <th className="px-4 py-3">Fee</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {rows.map((e) => {
                const overdue = e.due_date && e.due_date < today() && !['completed', 'cancelled'].includes(e.status)
                return (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-navy-900">{e.clients?.name}</td>
                    <td className="px-4 py-3">{e.service_types?.name}</td>
                    <td className="px-4 py-3 text-slate-600">{e.assignee?.full_name ?? '—'}</td>
                    <td className={`px-4 py-3 ${overdue ? 'font-semibold text-redink' : ''}`}>
                      {fmtDate(e.due_date)}{overdue && ' (overdue)'}
                    </td>
                    <td className="px-4 py-3">{peso(e.fee_amount)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={e.status} />
                        <select
                          className="rounded border border-slate-200 bg-white px-1 py-0.5 text-xs"
                          value={e.status}
                          onChange={(ev) => updateStatus.mutate({ id: e.id, status: ev.target.value })}
                        >
                          {Object.entries(STATUS_LABELS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                        </select>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">No engagements match. Change the filter or create a new engagement.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {creating && <EngagementForm onClose={() => setCreating(false)} />}
    </>
  )
}
