import type { UserRole } from '../types/auth'

export const adminNavigation: { path: string; label: string; roles: UserRole[] }[] = [
  { path: '/admin', label: 'Tổng quan', roles: ['ADMIN', 'STAFF'] },
  { path: '/admin/products', label: 'Sản phẩm', roles: ['ADMIN', 'STAFF'] },
  { path: '/admin/inventory', label: 'Tồn kho', roles: ['ADMIN', 'STAFF'] },
  { path: '/admin/inventory/transactions', label: 'Lịch sử kho', roles: ['ADMIN', 'STAFF'] },
  { path: '/admin/orders', label: 'Đơn hàng', roles: ['ADMIN', 'STAFF'] },
  { path: '/admin/customers', label: 'Khách hàng', roles: ['ADMIN', 'STAFF'] },
  { path: '/admin/categories', label: 'Danh mục', roles: ['ADMIN'] },
  { path: '/admin/brands', label: 'Thương hiệu', roles: ['ADMIN'] },
  { path: '/admin/staff', label: 'Nhân viên', roles: ['ADMIN'] },
]
