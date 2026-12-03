import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { Menu } from 'lucide-react'
import type { Category } from '../../types/catalog'
import { Button } from '../ui/Button'
import { Modal } from '../ui/Modal'
import { SearchForm } from './SearchForm'

export function MobileMenu({ categories }: { categories: Category[] }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const desktop = window.matchMedia('(min-width: 1024px)')
    const resize = (event: MediaQueryListEvent) => { if (event.matches) setOpen(false) }
    desktop.addEventListener('change', resize)
    return () => desktop.removeEventListener('change', resize)
  }, [])

  return <>
    <Button variant="ghost" className="lg:hidden" aria-label="Mở menu" aria-expanded={open}
      aria-controls="mobile-navigation" onClick={() => setOpen(true)}>
      <Menu size={22} aria-hidden="true" />
    </Button>
    <Modal open={open} onClose={() => setOpen(false)} title="Khám phá Aura & Gem">
      <nav id="mobile-navigation" aria-label="Điều hướng điện thoại" className="flex flex-col gap-5">
        <Link to="/" onClick={() => setOpen(false)}>Trang chủ</Link>
        <Link to="/shop" onClick={() => setOpen(false)}>Tất cả sản phẩm</Link>
        {categories.map((category) => (
          <Link key={category.id} to={`/shop?${new URLSearchParams({ categoryId: String(category.id) })}`}
            onClick={() => setOpen(false)}>{category.name}</Link>
        ))}
        <Link to="/#our-story" onClick={() => setOpen(false)}>Câu chuyện thương hiệu</Link>
      </nav>
      <div className="mt-8"><SearchForm onSearch={() => setOpen(false)} /></div>
    </Modal>
  </>
}
