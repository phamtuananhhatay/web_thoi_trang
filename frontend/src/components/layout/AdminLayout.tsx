import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../contexts/useAuth'
import { adminNavigation } from '../../app/admin-navigation'
import { Button } from '../ui/Button'
import { useState } from 'react'
import { toApiError } from '../../utils/api-error'

export function AdminLayout() {
  const { state, logout } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  function signOut() {
    try { logout(); navigate('/login', { replace: true }) }
    catch (error) { setMessage(toApiError(error).message) }
  }
  if (state.status !== 'authenticated') return null
  const links = adminNavigation.filter((item) => item.roles.includes(state.user.role))
  const current = [...links].reverse().find((item) => location.pathname === item.path || location.pathname.startsWith(`${item.path}/`))
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
      <a href="#admin-content" className="sr-only focus:not-sr-only focus:p-3">Đến nội dung quản trị</a>
      <aside className="border-b border-stone-300 bg-white p-5 lg:border-r lg:border-b-0">
        <Link to="/admin" className="text-xl font-medium">Aura &amp; Gem · Quản trị</Link>
        <nav aria-label="Quản trị" className="mt-6 flex flex-wrap gap-2 lg:flex-col">
          {links.map((item) => <NavLink key={item.path} to={item.path} end className={({ isActive }) => `px-3 py-2 ${isActive ? 'bg-nude font-medium' : 'hover:bg-stone-100'}`}>{item.label}</NavLink>)}
        </nav>
        <Link to="/" className="mt-6 inline-block underline">Xem cửa hàng</Link>
      </aside>
      <div className="min-w-0">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-300 bg-white px-5 py-4 sm:px-8">
          <p className="font-medium">{current?.label ?? 'Quản trị'}</p>
          <div className="flex flex-wrap items-center gap-3">
            <span>{state.user.fullName} · {state.user.role === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên'}</span>
            <Button variant="secondary" onClick={signOut}>Đăng xuất</Button>
          </div>
        </header>
        <main id="admin-content" className="min-w-0 p-5 sm:p-8">
          {message && <p role="alert" className="mb-4 text-red-800">{message}</p>}
          <Outlet key={state.user.id} />
        </main>
      </div>
    </div>
  )
}
