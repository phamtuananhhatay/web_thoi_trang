import { api } from './client'
import type { ApiResponse, PagedResponse } from '../types/api'
import type { CheckoutRequest, CheckoutResult, Order, OrderQuery, CancelOrderRequest } from '../types/order'
import { ApiError } from '../utils/api-error'
import { shippingSelection } from '../utils/shipping-address'
export async function checkout(request: CheckoutRequest, key: string): Promise<CheckoutResult> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) throw new ApiError('Mã xác nhận đặt hàng không hợp lệ.')
  if (request.note !== undefined && request.note.length > 2000) throw new ApiError('Ghi chú tối đa 2.000 ký tự.')
  if (request.addressId !== undefined && request.shippingAddress !== undefined) throw new ApiError('Chỉ chọn một cách nhập địa chỉ.')
  if (request.addressId !== undefined && (!Number.isSafeInteger(request.addressId) || request.addressId <= 0)) throw new ApiError('Địa chỉ không hợp lệ.')
  // Không kiểm tra lại sự tồn tại của địa chỉ/giỏ ở đây: replay phải dùng nguyên snapshot cũ.
  const selection = request.addressId !== undefined
    ? { addressId: request.addressId }
    : shippingSelection(request, [])
  const response = await api.post<ApiResponse<Order>>('/orders/checkout', { ...selection, ...(request.note !== undefined ? { note: request.note } : {}) }, { headers: { 'Idempotency-Key': key } })
  if (![200, 201].includes(response.status) || !response.data.data) throw new ApiError('Máy chủ chưa trả về đơn hàng. Cần xác minh lại kết quả trước khi tạo lượt mới.')
  return { order: response.data.data, created: response.status === 201 }
}
export async function getOrder(orderCode: string, signal?: AbortSignal): Promise<Order> {
  const response = await api.get<ApiResponse<Order>>(`/orders/${encodeURIComponent(orderCode)}`, { signal })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về đơn hàng.')
  return response.data.data
}

export async function getMyOrders(params: OrderQuery, signal?: AbortSignal): Promise<PagedResponse<Order>> {
  const response = await api.get<ApiResponse<PagedResponse<Order>>>('/orders/my-orders', { params, signal })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về danh sách đơn hàng.')
  return response.data.data
}
export async function cancelOrder(orderCode: string, request: CancelOrderRequest = {}): Promise<Order> {
  if (request.reason !== undefined && request.reason.length > 1000) throw new ApiError('Lý do tối đa 1.000 ký tự.')
  const response = await api.post<ApiResponse<Order>>(`/orders/${encodeURIComponent(orderCode)}/cancel`, request.reason === undefined ? {} : { reason: request.reason })
  if (!response.data.data) throw new ApiError('Chưa nhận được đơn sau thao tác. Vui lòng đọc lại trạng thái đơn.')
  return response.data.data
}
