import { api } from './client'
import { requireAdminData } from './admin-response'
import type { ApiResponse, PagedResponse } from '../types/api'
import type {
  AdminBrand, AdminCategory, AdminProduct, AdminProductDetail, AdminProductImage,
  AdminProductQuery, AdminVariant, BrandRequest, CatalogStatusRequest,
  CategoryRequest, CreateProductRequest, ProductRequest, VariantRequest,
} from '../types/admin-catalog'

const productsPath = '/admin/products'

export async function getAdminProductImages(productId: number, signal?: AbortSignal): Promise<AdminProductImage[]> {
  const response = await api.get<ApiResponse<AdminProductImage[]>>(`${productsPath}/${productId}/images`, { signal })
  return requireAdminData(response.data, 'danh sách ảnh sản phẩm')
}

export async function getAdminProducts(params: AdminProductQuery = {}, signal?: AbortSignal): Promise<PagedResponse<AdminProduct>> {
  const response = await api.get<ApiResponse<PagedResponse<AdminProduct>>>(productsPath, { params, signal })
  return requireAdminData(response.data, 'danh sách sản phẩm')
}

export async function getAdminProduct(id: number, signal?: AbortSignal): Promise<AdminProductDetail> {
  const response = await api.get<ApiResponse<AdminProductDetail>>(`${productsPath}/${id}`, { signal })
  return requireAdminData(response.data, 'chi tiết sản phẩm')
}

export async function createAdminProduct(request: CreateProductRequest): Promise<AdminProductDetail> {
  const response = await api.post<ApiResponse<AdminProductDetail>>(productsPath, request)
  return requireAdminData(response.data, 'sản phẩm mới')
}

export async function updateAdminProduct(id: number, request: ProductRequest): Promise<AdminProduct> {
  const response = await api.put<ApiResponse<AdminProduct>>(`${productsPath}/${id}`, request)
  return requireAdminData(response.data, 'sản phẩm sau cập nhật')
}

export async function setAdminProductStatus(id: number, request: CatalogStatusRequest): Promise<AdminProduct> {
  const response = await api.patch<ApiResponse<AdminProduct>>(`${productsPath}/${id}/status`, request)
  return requireAdminData(response.data, 'trạng thái sản phẩm')
}

export async function addAdminVariant(productId: number, request: VariantRequest): Promise<AdminVariant> {
  const response = await api.post<ApiResponse<AdminVariant>>(`${productsPath}/${productId}/variants`, request)
  return requireAdminData(response.data, 'biến thể mới')
}

export async function updateAdminVariant(variantId: number, request: VariantRequest): Promise<AdminVariant> {
  const response = await api.put<ApiResponse<AdminVariant>>(`${productsPath}/variants/${variantId}`, request)
  return requireAdminData(response.data, 'biến thể sau cập nhật')
}

export async function setAdminVariantStatus(variantId: number, request: CatalogStatusRequest): Promise<AdminVariant> {
  const response = await api.patch<ApiResponse<AdminVariant>>(`${productsPath}/variants/${variantId}/status`, request)
  return requireAdminData(response.data, 'trạng thái biến thể')
}

export async function uploadAdminProductImage(productId: number, file: File, options: { color?: string; isThumbnail?: boolean } = {}): Promise<AdminProductImage> {
  const form = new FormData()
  form.append('file', file)
  if (options.color !== undefined) form.append('color', options.color)
  if (options.isThumbnail !== undefined) form.append('isThumbnail', String(options.isThumbnail))
  const response = await api.post<ApiResponse<AdminProductImage>>(`${productsPath}/${productId}/images`, form)
  return requireAdminData(response.data, 'ảnh sản phẩm')
}

export async function deleteAdminProductImage(imageId: number): Promise<void> {
  await api.delete(`${productsPath}/images/${imageId}`)
}

// Admin categories are a flat list; parentId carries the hierarchy.
export async function getAdminCategories(signal?: AbortSignal): Promise<AdminCategory[]> {
  const response = await api.get<ApiResponse<AdminCategory[]>>('/admin/categories', { signal })
  return requireAdminData(response.data, 'danh mục quản trị')
}

export async function getAdminBrands(signal?: AbortSignal): Promise<AdminBrand[]> {
  const response = await api.get<ApiResponse<AdminBrand[]>>('/admin/brands', { signal })
  return requireAdminData(response.data, 'thương hiệu quản trị')
}
export async function createAdminCategory(request: CategoryRequest): Promise<AdminCategory> {
  const response = await api.post<ApiResponse<AdminCategory>>('/admin/categories', request)
  return requireAdminData(response.data, 'danh mục mới')
}

export async function updateAdminCategory(id: number, request: CategoryRequest): Promise<AdminCategory> {
  const response = await api.put<ApiResponse<AdminCategory>>(`/admin/categories/${id}`, request)
  return requireAdminData(response.data, 'danh mục sau cập nhật')
}

export async function createAdminBrand(request: BrandRequest): Promise<AdminBrand> {
  const response = await api.post<ApiResponse<AdminBrand>>('/admin/brands', request)
  return requireAdminData(response.data, 'thương hiệu mới')
}

export async function updateAdminBrand(id: number, request: BrandRequest): Promise<AdminBrand> {
  const response = await api.put<ApiResponse<AdminBrand>>(`/admin/brands/${id}`, request)
  return requireAdminData(response.data, 'thương hiệu sau cập nhật')
}
