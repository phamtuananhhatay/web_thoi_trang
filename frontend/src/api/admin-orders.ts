import { api } from './client'
import { requireAdminData } from './admin-response'
import type { ApiResponse, PagedResponse } from '../types/api'
import type { Order } from '../types/order'
import type { AdminCancelOrderRequest, AdminOrderQuery, ChangeOrderStatusRequest } from '../types/admin-orders'

const ordersPath = '/admin/orders'

export async function getAdminOrders(params: AdminOrderQuery, signal?: AbortSignal): Promise<PagedResponse<Order>> {
  const response = await api.get<ApiResponse<PagedResponse<Order>>>(ordersPath, { params, signal })
  return requireAdminData(response.data, 'danh sách đơn hàng')
}

export async function getAdminOrder(orderCode: string, signal?: AbortSignal): Promise<Order> {
  const response = await api.get<ApiResponse<Order>>(`${ordersPath}/${encodeURIComponent(orderCode)}`, { signal })
  return requireAdminData(response.data, 'chi tiết đơn hàng')
}

export async function changeAdminOrderStatus(orderCode: string, request: ChangeOrderStatusRequest): Promise<Order> {
  const response = await api.patch<ApiResponse<Order>>(`${ordersPath}/${encodeURIComponent(orderCode)}/status`, request)
  return requireAdminData(response.data, 'đơn hàng sau chuyển trạng thái')
}

export async function cancelAdminOrder(orderCode: string, request: AdminCancelOrderRequest): Promise<Order> {
  const response = await api.post<ApiResponse<Order>>(`${ordersPath}/${encodeURIComponent(orderCode)}/cancel`, request)
  return requireAdminData(response.data, 'đơn hàng sau hủy')
}
