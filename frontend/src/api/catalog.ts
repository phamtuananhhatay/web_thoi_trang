import { api } from './client'
import type { ApiResponse, PagedResponse } from '../types/api'
import type { Brand, Category, ProductQuery, PublicProduct } from '../types/catalog'
import { ApiError } from '../utils/api-error'

export async function getProducts(
  params: ProductQuery = {},
  signal?: AbortSignal,
): Promise<PagedResponse<PublicProduct>> {
  const response = await api.get<ApiResponse<PagedResponse<PublicProduct>>>('/products', {
    params,
    signal,
  })

  if (!response.data.data) {
    throw new ApiError('Máy chủ chưa trả về danh sách sản phẩm.')
  }

  return response.data.data
}

export async function getCategories(signal?: AbortSignal): Promise<Category[]> {
  const response = await api.get<ApiResponse<Category[]>>('/categories', { signal })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về danh mục.')
  return response.data.data
}

export async function getBrands(signal?: AbortSignal): Promise<Brand[]> {
  const response = await api.get<ApiResponse<Brand[]>>('/brands', { signal })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về thương hiệu.')
  return response.data.data
}

export async function getProduct(id: number, signal?: AbortSignal): Promise<PublicProduct> {
  const response = await api.get<ApiResponse<PublicProduct>>(`/products/${id}`, { signal })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về sản phẩm.')
  return response.data.data
}
