import type { OrderStatus } from '../types/order'
export const orderStatusLabels: Record<OrderStatus, string> = {
  PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', PREPARING: 'Đang chuẩn bị hàng', SHIPPING: 'Đang giao hàng',
  DELIVERED: 'Đã giao hàng', CANCELLED: 'Đã hủy', DELIVERY_FAILED: 'Giao hàng thất bại', RETURNED: 'Đã nhận hàng hoàn',
}
export function formatOrderTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Chưa có thông tin' : new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(date)
}
