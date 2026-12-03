import { CanceledError } from 'axios'
import type { AxiosRequestTransformer } from 'axios'
import { api } from './client'
import type { ApiResponse } from '../types/api'
import type { AddCartItem, Cart } from '../types/cart'
import { ApiError } from '../utils/api-error'
import { getAccessToken } from '../utils/token-storage'

export interface CartSessionRequestOptions {
  signal?: AbortSignal
  expectedToken?: string | null
}

function withExpectedToken(expectedToken: string | null | undefined): AxiosRequestTransformer[] | undefined {
  if (expectedToken === undefined) return undefined
  const defaults = api.defaults.transformRequest
  const defaultTransformers: AxiosRequestTransformer[] = Array.isArray(defaults)
    ? defaults
    : defaults
      ? [defaults]
      : []

  // Chạy sau request interceptor và ngay trước khi gửi HTTP để ngăn batch cũ dùng token phiên mới.
  const guard: AxiosRequestTransformer = (data, headers) => {
    if (getAccessToken() !== expectedToken) {
      throw new CanceledError('Phiên đăng nhập đã thay đổi trước khi gửi yêu cầu.')
    }
    if (expectedToken) {
      headers.set('Authorization', `Bearer ${expectedToken}`)
    }
    return data
  }

  return [guard, ...defaultTransformers]
}

export async function getCart(signal?: AbortSignal, expectedToken?: string | null): Promise<Cart> {
  const response = await api.get<ApiResponse<Cart>>('/cart', {
    signal,
    transformRequest: withExpectedToken(expectedToken),
  })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về giỏ hàng.')
  return response.data.data
}

export async function addCartItem(
  { variantId, quantity }: AddCartItem,
  options?: CartSessionRequestOptions,
): Promise<Cart> {
  const response = await api.post<ApiResponse<Cart>>(
    '/cart/items',
    { variantId, quantity },
    {
      signal: options?.signal,
      transformRequest: withExpectedToken(options?.expectedToken),
    },
  )
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về giỏ hàng sau cập nhật.')
  return response.data.data
}

export async function updateCartItem(itemId: number, quantity: number): Promise<Cart> {
  const response = await api.put<ApiResponse<Cart>>(`/cart/items/${itemId}`, { quantity })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về giỏ hàng sau cập nhật.')
  return response.data.data
}

export async function deleteCartItem(itemId: number): Promise<void> {
  await api.delete(`/cart/items/${itemId}`)
}
