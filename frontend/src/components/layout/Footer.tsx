import { Link } from 'react-router'
const currentYear = new Date().getFullYear()

export function Footer() {
  return (
    <footer id="footer" className="border-t border-stone-200 bg-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 md:grid-cols-[2fr_1fr_1fr]">
        <div className="space-y-4"><Link to="/" className="font-brand text-3xl">Aura &amp; Gem</Link><p className="max-w-sm text-stone-600">Thời trang và trang sức cho phong cách của riêng bạn.</p></div>
        <nav aria-label="Khám phá" className="space-y-3"><h2 className="font-medium">Khám phá</h2><Link to="/" className="block">Trang chủ</Link><Link to="/shop" className="block">Sản phẩm</Link><Link to="/#our-story" className="block">Câu chuyện thương hiệu</Link></nav>
        <nav aria-label="Tài khoản khách hàng" className="space-y-3"><h2 className="font-medium">Tài khoản</h2><Link to="/account" className="block">Tài khoản của tôi</Link><Link to="/login" className="block">Đăng nhập</Link><Link to="/register" className="block">Đăng ký</Link></nav>
      </div>
      <p className="border-t border-stone-200 px-5 py-5 text-center text-sm text-stone-600">© {currentYear} Aura &amp; Gem</p>
    </footer>
  )
}
