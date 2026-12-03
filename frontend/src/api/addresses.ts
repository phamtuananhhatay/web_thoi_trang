import { api } from './client'
import type { ApiResponse } from '../types/api'
import type { Address, AddressRequest } from '../types/address'
import { ApiError } from '../utils/api-error'
function body(request: AddressRequest): AddressRequest {
  const { receiverName, receiverPhone, province, district, ward, streetAddress, isDefault } = request
  return { receiverName, receiverPhone, province, district, ward, streetAddress, isDefault }
}
function requireData<T>(response: ApiResponse<T>): T {
  if (response.data === undefined || response.data === null) throw new ApiError('Máy chủ chưa trả về dữ liệu địa chỉ.')
  return response.data
}
export async function getAddresses(signal?: AbortSignal): Promise<Address[]> {
  return requireData((await api.get<ApiResponse<Address[]>>('/addresses', { signal })).data)
}
export async function createAddress(request: AddressRequest): Promise<Address> {
  return requireData((await api.post<ApiResponse<Address>>('/addresses', body(request))).data)
}
export async function updateAddress(id: number, request: AddressRequest): Promise<Address> {
  return requireData((await api.put<ApiResponse<Address>>(`/addresses/${id}`, body(request))).data)
}
export async function deleteAddress(id: number): Promise<void> { await api.delete(`/addresses/${id}`) }
export async function setDefaultAddress(id: number): Promise<Address> {
  return requireData((await api.patch<ApiResponse<Address>>(`/addresses/${id}/default`)).data)
}
