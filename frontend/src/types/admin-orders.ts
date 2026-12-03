import type { OrderQuery, OrderStatus } from './order'

// Internal list and detail return the existing Order DTO and accept the same filters.
export type AdminOrderQuery = OrderQuery

export interface ChangeOrderStatusRequest {
  fromStatus: OrderStatus
  toStatus: OrderStatus
  reason: string | null
}

export interface AdminCancelOrderRequest {
  reason: string
}
