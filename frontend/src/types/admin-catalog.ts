import type { Brand, Category } from './catalog'
import type { ProductImage } from './catalog'

// Admin responses use the same category, brand and image DTOs as the public catalog.
export type AdminCategory = Category
export type AdminBrand = Brand
export type AdminProductImage = ProductImage

export interface CategoryRequest {
  name: string
  slug: string
  parentId: number | null
  isActive: boolean
}

export interface BrandRequest {
  name: string
  isActive: boolean
}

export interface ProductRequest {
  categoryId: number
  brandId: number | null
  name: string
  slug: string
  description: string | null
  basePrice: number
}

export interface VariantRequest {
  sku: string
  color: string | null
  size: string | null
  material: string | null
  priceOverride: number | null
}

export interface CreateProductRequest extends ProductRequest {
  variants: VariantRequest[]
}

export interface CatalogStatusRequest {
  isActive: boolean
}

export interface AdminProduct extends ProductRequest {
  id: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface InventorySnapshot {
  id: number
  variantId: number
  quantityAvailable: number
  lowStockThreshold: number
}

export interface AdminVariant extends VariantRequest {
  id: number
  productId: number
  effectivePrice: number
  isActive: boolean
  inventory: InventorySnapshot
}

// ProductDetailResponse uses @JsonUnwrapped on ProductResponse.
export interface AdminProductDetail extends AdminProduct {
  variants: AdminVariant[]
}

export interface AdminProductQuery {
  page?: number
  size?: number
}
