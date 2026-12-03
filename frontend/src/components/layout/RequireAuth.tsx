import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../../contexts/useAuth'
import type { UserRole } from '../../types/auth'
import { getReturnPath } from '../../utils/return-path'
import { LoadingState, ErrorState } from '../ui/DataState'

export function RequireAuth({ roles }: { roles: UserRole[] }) {
  const { state, retrySession } = useAuth()
  const location = useLocation()
  if (state.status === 'checking') return <LoadingState message="Đang kiểm tra phiên…" />
  if (state.status === 'error') {
    return <ErrorState message={state.message} onRetry={() => void retrySession()} />
  }
  if (state.status === 'guest') {
    const returnTo = getReturnPath(`${location.pathname}${location.search}${location.hash}`)
    return <Navigate to={`/login?${new URLSearchParams({ returnTo })}`} replace />
  }
  if (!roles.includes(state.user.role)) return <Navigate to="/forbidden" replace />
  return <Outlet />
}
