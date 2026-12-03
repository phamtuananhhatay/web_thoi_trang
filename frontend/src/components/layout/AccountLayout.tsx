import { NavLink, Outlet } from 'react-router'
export function AccountLayout() {
  return <div className="space-y-8"><nav aria-label="Quản lý tài khoản" className="flex flex-wrap gap-4 border-b border-stone-200 pb-4">
    <NavLink end to="/account" className={({ isActive }) => isActive ? 'font-medium underline' : 'hover:underline'}>Hồ sơ</NavLink>
    <NavLink to="/account/password" className={({ isActive }) => isActive ? 'font-medium underline' : 'hover:underline'}>Đổi mật khẩu</NavLink>
    <NavLink to="/account/addresses" className={({ isActive }) => isActive ? 'font-medium underline' : 'hover:underline'}>Sổ địa chỉ</NavLink>
    <NavLink to="/account/orders" className={({ isActive }) => isActive ? 'font-medium underline' : 'hover:underline'}>Đơn mua</NavLink>
  </nav><Outlet /></div>
}
