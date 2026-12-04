import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Button, Field, Logo, inputCls } from '../components/ui'

export default function Login() {
  const { session, signIn } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function onSubmit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await signIn(email, password)
    setBusy(false)
    if (error) setError(error.message)
    else navigate('/')
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.1fr_1fr]">
      <section className="ledger hidden flex-col justify-between p-12 pl-28 text-white lg:flex">
        <div className="flex items-center gap-3">
          <Logo size={44} />
          <div className="font-display text-xl font-semibold">Dugenio-Nadela</div>
        </div>
        <div className="max-w-md">
          <h1 className="text-5xl font-semibold leading-[1.05] tracking-tight">
            Every client’s books and deadlines, in one ledger.
          </h1>
          <p className="mt-5 text-lg text-white/70">
            Track filings, registrations and permits, and see what is due before it is late.
          </p>
        </div>
        <p className="text-sm text-white/50">Accounting and Bookkeeping Services · Since 2022</p>
      </section>

      <section className="flex items-center justify-center p-6">
        <div className="settle w-full max-w-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <Logo />
            <div className="font-display text-lg font-semibold text-navy-900">Dugenio-Nadela</div>
          </div>
          <h2 className="text-3xl font-semibold text-navy-900">Sign in</h2>
          <p className="mb-8 mt-1 text-sm text-slate-500">For Dugenio-Nadela staff.</p>
          <form onSubmit={onSubmit} className="space-y-4">
            <Field label="Email">
              <input type="email" required autoComplete="email" className={inputCls} value={email} onChange={(e) => setEmail(e.target.value)} />
            </Field>
            <Field label="Password">
              <input type="password" required autoComplete="current-password" className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} />
            </Field>
            {error && <p role="alert" className="rounded-md border border-redink/30 bg-redink/5 px-3 py-2 text-sm text-redink">{error}</p>}
            <Button type="submit" disabled={busy} className="w-full py-2.5">
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </div>
      </section>
    </div>
  )
}
