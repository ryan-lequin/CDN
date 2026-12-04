import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Modal, PageHeader, Spinner, inputCls } from '../components/ui'

const TYPES = [
  ['individual', 'Individual'],
  ['sole_proprietor', 'Sole proprietor'],
  ['partnership', 'Partnership'],
  ['corporation', 'Corporation'],
  ['cooperative', 'Cooperative'],
  ['other', 'Other'],
]
const typeLabel = Object.fromEntries(TYPES)

const empty = {
  client_type: 'individual', name: '', trade_name: '', tin: '',
  contact_person: '', email: '', phone: '', address: '', notes: '',
}

function ClientForm({ initial, onClose }) {
  const qc = useQueryClient()
  const { session } = useAuth()
  const [form, setForm] = useState({ ...empty, ...initial })
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const save = useMutation({
    mutationFn: async () => {
      const payload = Object.fromEntries(
        Object.entries(form).map(([k, v]) => [k, typeof v === 'string' && v.trim() === '' && k !== 'name' ? null : v])
      )
      delete payload.id
      delete payload.created_at
      delete payload.updated_at
      const q = form.id
        ? supabase.from('clients').update(payload).eq('id', form.id)
        : supabase.from('clients').insert({ ...payload, created_by: session.user.id })
      const { error } = await q
      if (error) throw error
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['clients'] })
      qc.invalidateQueries({ queryKey: ['dashboard'] })
      onClose()
    },
  })

  return (
    <Modal title={form.id ? 'Edit client' : 'New client'} onClose={onClose}>
      <form
        onSubmit={(e) => { e.preventDefault(); save.mutate() }}
        className="space-y-4"
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Client type">
            <select required className={inputCls} value={form.client_type} onChange={set('client_type')}>
              {TYPES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </Field>
          <Field label="TIN">
            <input required className={inputCls} value={form.tin ?? ''} onChange={set('tin')} placeholder="000-000-000-000" />
          </Field>
        </div>
        <Field label="Name *">
          <input required className={inputCls} value={form.name} onChange={set('name')} />
        </Field>
        <Field label="Trade name">
          <input required className={inputCls} value={form.trade_name ?? ''} onChange={set('trade_name')} />
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Contact person">
            <input required className={inputCls} value={form.contact_person ?? ''} onChange={set('contact_person')} />
          </Field>
          <Field label="Phone">
            <input required className={inputCls} value={form.phone ?? ''} onChange={set('phone')} />
          </Field>
        </div>
        <Field label="Facebook">
          <input required type="url" className={inputCls} value={form.facebook ?? ''} onChange={set('facebook')} />
        </Field>
        <Field label="Email">
          <input type="email" className={inputCls} value={form.email ?? ''} onChange={set('email')} />
        </Field>
        <Field label="Address/LandMark">
          <textarea required rows={1} className={inputCls} value={form.address ?? ''} onChange={set('address')} />
        </Field>
        <Field label="Registration Fee">
          <input placeholder='₱'required className={inputCls} value={form.registration_fee ?? ''} onChange={set('registration_fee')} />
        </Field>
        <Field label="Notes">
          <textarea rows={2} className={inputCls} value={form.notes ?? ''} onChange={set('notes')} />
        </Field>
        {save.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{save.error.message}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save'}</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function Clients() {
  const qc = useQueryClient()
  const { isAdmin } = useAuth()
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState(null) // null = closed, {} = new, {...} = edit

  const { data, isLoading, error } = useQuery({
    queryKey: ['clients'],
    queryFn: async () => {
      const { data, error } = await supabase.from('clients').select('*').order('name')
      if (error) throw error
      return data
    },
  })

  const toggleActive = useMutation({
    mutationFn: async (c) => {
      const { error } = await supabase.from('clients').update({ is_active: !c.is_active }).eq('id', c.id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients'] }),
  })

  const remove = useMutation({
    mutationFn: async (c) => {
      const { error } = await supabase.from('clients').delete().eq('id', c.id)
      if (error) throw error
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['clients'] }),
    onError: (e) => alert(e.message),
  })

  const rows = (data ?? []).filter((c) =>
    [c.name, c.trade_name, c.tin, c.contact_person].some((v) => v?.toLowerCase().includes(search.toLowerCase()))
  )

  return (
    <>
      <PageHeader
        title="Clients"
        subtitle={`${data?.length ?? 0} total`}
        action={<Button onClick={() => setEditing({})}>+ New client</Button>}
      />

      <input
        className={`${inputCls} mb-4 max-w-sm`}
        placeholder="Search name, TIN, contact…"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {isLoading ? <Spinner /> : error ? (
        <p className="text-redink">{error.message}</p>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-rule bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-rule bg-slate-50 text-xs font-semibold text-slate-500">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">TIN</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Address/LandMark</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-rule">
              {rows.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <div className="font-medium text-navy-900">{c.name}</div>
                    {c.trade_name && <div className="text-xs text-slate-500">{c.trade_name}</div>}
                  </td>
                  <td className="px-4 py-3">{typeLabel[c.client_type]}</td>
                  <td className="px-4 py-3 font-mono text-xs">{c.tin ?? '—'}</td>
                  <td className="px-4 py-3">
                    <div>{c.contact_person ?? '—'}</div>
                    <div className="text-xs text-slate-500">{c.phone ?? c.email}</div>
                  </td>
                  <td>
                    <div className="text-s text-slate-500">{c.address}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${c.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      {c.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="space-x-3 whitespace-nowrap px-4 py-3 text-right text-xs">
                    <button className="text-navy-700 hover:underline" onClick={() => setEditing(c)}>Edit</button>
                    <button className="text-slate-500 hover:underline" onClick={() => toggleActive.mutate(c)}>
                      {c.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                    {isAdmin && (
                      <button
                        className="text-redink hover:underline"
                        onClick={() => confirm(`Delete ${c.name} and ALL their records?`) && remove.mutate(c)}
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400">No clients match your search. Try another name or add a new client.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {editing && <ClientForm initial={editing} onClose={() => setEditing(null)} />}
    </>
  )
}
