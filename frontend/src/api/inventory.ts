import { api } from './client'
import { requireAdminData } from './admin-response'
import type { ApiResponse, PagedResponse } from '../types/api'
import type {
  AdjustStockRequest, ExportStockRequest, ImportStockRequest, InventoryHistoryQuery,
  InventoryItem, InventoryQuery, InventoryTransaction, UpdateThresholdRequest,
} from '../types/inventory'

const inventoryPath = '/admin/inventory'

export async function getInventory(params: InventoryQuery = {}, signal?: AbortSignal): Promise<PagedResponse<InventoryItem>> {
  const response = await api.get<ApiResponse<PagedResponse<InventoryItem>>>(inventoryPath, { params, signal })
  return requireAdminData(response.data, 'danh sách tồn kho')
}

export async function getInventoryTransactions(params: InventoryHistoryQuery = {}, signal?: AbortSignal): Promise<PagedResponse<InventoryTransaction>> {
  const response = await api.get<ApiResponse<PagedResponse<InventoryTransaction>>>(`${inventoryPath}/transactions`, { params, signal })
  return requireAdminData(response.data, 'lịch sử kho')
}

export async function importStock(request: ImportStockRequest): Promise<InventoryTransaction> {
  const response = await api.post<ApiResponse<InventoryTransaction>>(`${inventoryPath}/import`, request)
  return requireAdminData(response.data, 'giao dịch nhập kho')
}

export async function exportStock(request: ExportStockRequest): Promise<InventoryTransaction> {
  const response = await api.post<ApiResponse<InventoryTransaction>>(`${inventoryPath}/export`, request)
  return requireAdminData(response.data, 'giao dịch xuất kho')
}

export async function adjustStock(request: AdjustStockRequest): Promise<InventoryTransaction> {
  const response = await api.post<ApiResponse<InventoryTransaction>>(`${inventoryPath}/adjust`, request)
  return requireAdminData(response.data, 'giao dịch kiểm kê')
}

export async function updateInventoryThreshold(request: UpdateThresholdRequest): Promise<InventoryItem> {
  const response = await api.patch<ApiResponse<InventoryItem>>(`${inventoryPath}/threshold`, request)
  return requireAdminData(response.data, 'ngưỡng cảnh báo tồn kho')
}
