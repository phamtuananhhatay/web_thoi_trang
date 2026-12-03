import { api } from './client'
import { requireAdminData } from './admin-response'
import type { ApiResponse, PagedResponse } from '../types/api'
import type { Customer, CustomerDetail, CustomerOrdersQuery, CustomerQuery, CustomerStatusRequest } from '../types/customers'

const customersPath = '/admin/customers'

export async function getCustomers(params: CustomerQuery = {}, signal?: AbortSignal): Promise<PagedResponse<Customer>> {
  const response = await api.get<ApiResponse<PagedResponse<Customer>>>(customersPath, { params, signal })
  return requireAdminData(response.data, 'danh sách khách hàng')
}

export async function getCustomer(id: number, params: CustomerOrdersQuery = {}, signal?: AbortSignal): Promise<CustomerDetail> {
  const response = await api.get<ApiResponse<CustomerDetail>>(`${customersPath}/${id}`, { params, signal })
  return requireAdminData(response.data, 'chi tiết khách hàng')
}

export async function setCustomerStatus(id: number, request: CustomerStatusRequest): Promise<Customer> {
  const response = await api.patch<ApiResponse<Customer>>(`${customersPath}/${id}/status`, request)
  return requireAdminData(response.data, 'trạng thái khách hàng')
}
