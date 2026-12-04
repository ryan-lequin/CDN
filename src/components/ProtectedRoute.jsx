import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { Spinner } from './ui'

export default function ProtectedRoute({ children }) {
  const { session, profile, loading, signOut } = useAuth()

  if (loading) return <Spinner />
  if (!session) return <Navigate to="/login" replace />

  if (profile && !profile.is_active) {
    return (
      <div className="mx-auto mt-24 max-w-md rounded-xl bg-white p-8 text-center shadow">
        <h1 className="mb-2 text-xl font-bold text-navy-900">Account deactivated</h1>
        <p className="mb-4 text-sm text-slate-500">Please contact an administrator.</p>
        <button onClick={signOut} className="text-sm text-brand-dark underline">Sign out</button>
      </div>
    )
  }
  return children
}
