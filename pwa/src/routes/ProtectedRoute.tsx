import { Navigate, Outlet } from 'react-router-dom'
import { useAuth, type Role } from '../context/AuthContext'

export function ProtectedRoute({ allow }: { allow?: Role[] }) {
  const { profile, loading } = useAuth()

  if (loading) {
    return <div className="flex h-svh items-center justify-center text-gray-500">Loading…</div>
  }

  if (!profile) {
    return <Navigate to="/login" replace />
  }

  if (allow && !profile.roles.some((r) => allow.includes(r))) {
    return <Navigate to="/" replace />
  }

  return <Outlet />
}
