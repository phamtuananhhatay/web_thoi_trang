import { Outlet, useLocation } from 'react-router'
import { useEffect } from 'react'
import { Header } from './Header'
import { Footer } from './Footer'
import { useCategories } from '../../hooks/useCategories'

export function AppLayout() {
  const catalog = useCategories()
  const location = useLocation()
  // Mỗi lần điều hướng đều xử lý lại vị trí cuộn, kể cả cùng một hash.
  useEffect(() => {
    if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView()
    else window.scrollTo(0, 0)
  }, [location.key, location.pathname, location.hash])
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:p-3">Đến nội dung chính</a>
      <Header catalog={catalog} />
      <main id="main-content" className={location.pathname === '/' ? 'w-full flex-1' : 'mx-auto w-full max-w-6xl flex-1 px-5 py-12 sm:px-8 sm:py-16'}>
        <Outlet context={catalog} />
      </main>
      <Footer />
    </div>
  )
}
