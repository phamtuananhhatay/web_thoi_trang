import type { InventorySnapshot } from './admin-catalog'

export type { InventorySnapshot }

export interface InventoryItem {
  id: number
  variantId: number
  sku: string
  productId: number
  productName: string
  variantActive: boolean
  productActive: boolean
  quantityAvailable: number
  lowStockThreshold: number
  lowStock: boolean
  updatedAt: string
}

export type InventoryTransactionType =
  | 'IMPORT'
  | 'EXPORT'
  | 'ADJUST'
  | 'ORDER_DEDUCT'
  | 'ORDER_RESTOCK'

export interface InventoryTransaction {
  id: number
  variantId: number
  sku: string
  type: InventoryTransactionType
  quantityChange: number
  quantityAfter: number
  orderId: number | null
  note: string | null
  createdBy: number | null
  createdByName: string | null
  createdAt: string
  actorType: 'USER' | 'SYSTEM'
}

export interface InventoryQuery {
  keyword?: string
  lowStock?: boolean
  page?: number
  size?: number
}

export interface InventoryHistoryQuery {
  sku?: string
  type?: InventoryTransactionType
  from?: string
  to?: string
  page?: number
  size?: number
}

export interface ImportStockRequest {
  variantId: number
  quantity: number
  note?: string
}

export interface ExportStockRequest {
  variantId: number
  quantity: number
  note: string
}

export interface AdjustStockRequest {
  variantId: number
  newQuantity: number
  note: string
}

export interface UpdateThresholdRequest {
  variantId: number
  lowStockThreshold: number
}
