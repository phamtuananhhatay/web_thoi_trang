import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router'
import { useAuth } from '../../contexts/useAuth'
import type { CategoryData } from '../../hooks/useCategories'
import { toApiError } from '../../utils/api-error'
import { Button } from '../ui/Button'
import { CartPreview } from './CartPreview'
import { SearchForm } from './SearchForm'
import { MobileMenu } from './MobileMenu'

export function Header({ catalog }: { catalog: CategoryData }) {
  const { state, logout, retrySession } = useAuth()
  const [message, setMessage] = useState('')
  const location = useLocation()
  function signOut() {
    try { logout(); setMessage('') } catch (error) { setMessage(toApiError(error).message) }
  }
  const categoryLinks = catalog.categories.map((category) => <Link key={category.id} to={`/shop?${new URLSearchParams({ categoryId: String(category.id) })}`}>{category.name}</Link>)
  return (
    <header className="border-b border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-4 px-5 py-5 sm:px-8">
        <Link to="/" className="font-brand text-3xl leading-relaxed" aria-label="Aura & Gem — trang chủ">Aura &amp; Gem</Link>
        <nav aria-label="Điều hướng chính" className="hidden flex-wrap items-center gap-6 text-sm lg:flex"><NavLink to="/" end>Trang chủ</NavLink><NavLink to="/shop">Sản phẩm</NavLink>{categoryLinks}<Link to="/#our-story">Về Aura &amp; Gem</Link></nav>
        <div className="flex items-center gap-1"><Link to="/mix-and-match" className="text-sm underline">Phối đồ</Link><CartPreview /><MobileMenu key={location.key} categories={catalog.categories} /></div>
        <div className="flex w-full flex-wrap items-center justify-between gap-4 border-t border-stone-100 pt-4">
          <div className="hidden w-full max-w-xs lg:block"><SearchForm /></div>
          <nav aria-label="Tài khoản" className="flex flex-wrap items-center gap-4 text-sm">
            {state.status === 'guest' && <><Link to="/login">Đăng nhập</Link><Link to="/register">Đăng ký</Link></>}
            {state.status === 'checking' && <span role="status">Đang kiểm tra phiên…</span>}
            {state.status === 'authenticated' && <><span>{state.user.fullName}</span>{state.user.role === 'CUSTOMER' ? <Link to="/account">Tài khoản</Link> : <Link to="/admin" className="button button-secondary">Tổng quan quản trị</Link>}<Button variant="secondary" onClick={signOut}>Đăng xuất</Button></>}
            {state.status === 'error' && <><span role="alert">{state.message}</span><Button variant="secondary" onClick={() => void retrySession()}>Thử lại phiên</Button><Link to="/login">Đăng nhập</Link></>}
          </nav>
        </div>
        {message && <p role="alert" className="text-red-800">{message}</p>}
        {catalog.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm"><span>Chưa tải được danh mục.</span><Button variant="ghost" onClick={catalog.retry}>Thử lại danh mục</Button></div>}
      </div>
    </header>
  )
}
