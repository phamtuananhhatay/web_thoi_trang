import type { ShippingSelection } from '../utils/shipping-address'
export type CheckoutRequest = ShippingSelection & { note?: string }
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'SHIPPING' | 'DELIVERED' | 'CANCELLED' | 'DELIVERY_FAILED' | 'RETURNED'
export interface OrderItem {
  id: number; variantId: number; productName: string; sku: string
  color: string | null; size: string | null; material: string | null
  unitPrice: number; quantity: number; subtotal: number
}
export interface OrderHistory {
  id: number; fromStatus: OrderStatus | null; toStatus: OrderStatus
  actorType: 'USER' | 'SYSTEM'; changedBy: number | null; reason: string | null; createdAt: string
}
export interface Order {
  id: number; orderCode: string; userId: number; orderStatus: OrderStatus
  paymentStatus: 'UNPAID' | 'PAID'; paymentMethod: 'COD'
  receiverName: string; receiverPhone: string; shippingAddress: string; note: string | null
  totalItemAmount: number; shippingFee: number; totalAmount: number; version: number
  createdAt: string; expiresAt: string; updatedAt: string
  deliveredAt: string | null; cancelledAt: string | null; items: OrderItem[]; history: OrderHistory[]
}
export interface CheckoutResult { order: Order; created: boolean }
export interface OrderQuery { status?: OrderStatus; from?: string; to?: string; receiverPhone?: string; orderCode?: string; page: number; size: number }
export interface CancelOrderRequest { reason?: string }
