import type { CheckoutRequest } from '../types/order'
import { ApiError } from './api-error'
import { shippingSelection } from './shipping-address'
const storageKey = 'aura-gem.checkout-attempt.v1'
export interface CheckoutAttempt { userId: number; key: string; request: CheckoutRequest; orderCode?: string }
export function checkoutBody(request: CheckoutRequest): CheckoutRequest {
  if (request.note !== undefined && (typeof request.note !== 'string' || request.note.length > 2000)) throw new ApiError('Ghi chú tối đa 2.000 ký tự.')
  if (request.addressId !== undefined && request.shippingAddress !== undefined) throw new ApiError('Chỉ chọn một cách nhập địa chỉ.')
  let selection
  if (request.addressId !== undefined) {
    if (!Number.isSafeInteger(request.addressId) || request.addressId <= 0) throw new ApiError('Địa chỉ không hợp lệ.')
    selection = { addressId: request.addressId }
  } else selection = shippingSelection(request, [])
  return { ...selection, ...(request.note !== undefined ? { note: request.note } : {}) }
}
export function loadCheckoutAttempt(userId: number): CheckoutAttempt | null {
  try {
    const raw = sessionStorage.getItem(storageKey)
    if (!raw) return null
    const value = JSON.parse(raw) as CheckoutAttempt
    if (value.userId !== userId) { sessionStorage.removeItem(storageKey); return null }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value.key) || !value.request ||
        (value.orderCode !== undefined && (typeof value.orderCode !== 'string' || !value.orderCode))) throw new Error('Invalid attempt')
    return { userId, key: value.key, request: checkoutBody(value.request), ...(value.orderCode ? { orderCode: value.orderCode } : {}) }
  } catch { throw new ApiError('Không đọc được lượt đặt hàng đã lưu. Vui lòng kiểm tra phiên lưu trữ trước khi tiếp tục.') }
}
export function saveCheckoutAttempt(attempt: CheckoutAttempt): void {
  try { sessionStorage.setItem(storageKey, JSON.stringify(attempt)) }
  catch { throw new ApiError('Không lưu được thông tin khôi phục. Chưa gửi yêu cầu đặt hàng.') }
}
export function clearCheckoutAttempt(): void {
  try { sessionStorage.removeItem(storageKey) }
  catch { throw new ApiError('Không xóa được thông tin lượt đặt hàng. Vui lòng kiểm tra lại phiên lưu trữ.') }
}
