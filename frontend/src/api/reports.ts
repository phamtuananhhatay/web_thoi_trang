import { api } from './client'
import { requireAdminData } from './admin-response'
import type { ApiResponse, PagedResponse } from '../types/api'
import type { InventoryItem } from '../types/inventory'
import type { Revenue, OrderSummary, TopSelling } from '../types/reports'

export type ReportQuery = { from: string; to: string }
const path = '/admin/reports'
export async function getRevenue(params: ReportQuery & { groupBy: 'day' | 'month' }, signal?: AbortSignal) {
  const response = await api.get<ApiResponse<Revenue>>(`${path}/revenue`, { params, signal })
  return requireAdminData(response.data, 'doanh thu')
}
export async function getOrderSummary(params: ReportQuery, signal?: AbortSignal) {
  const response = await api.get<ApiResponse<OrderSummary>>(`${path}/order-summary`, { params, signal })
  return requireAdminData(response.data, 'thống kê đơn')
}
export async function getTopSelling(params: ReportQuery, signal?: AbortSignal) {
  const response = await api.get<ApiResponse<TopSelling>>(`${path}/top-selling`, { params, signal })
  return requireAdminData(response.data, 'sản phẩm bán chạy')
}
export async function getLowStock(page: number, signal?: AbortSignal) {
  const response = await api.get<ApiResponse<PagedResponse<InventoryItem>>>(`${path}/low-stock`, { params: { page, size: 20 }, signal })
  return requireAdminData(response.data, 'hàng tồn thấp')
}
