import { api } from './client'
import { requireAdminData } from './admin-response'
import type { ApiResponse, PagedResponse } from '../types/api'
import type { CreateStaffRequest, Staff, StaffQuery, UpdateStaffStatusRequest } from '../types/staff'

const staffPath = '/admin/staff'

export async function getStaff(params: StaffQuery = {}, signal?: AbortSignal): Promise<PagedResponse<Staff>> {
  const response = await api.get<ApiResponse<PagedResponse<Staff>>>(staffPath, { params, signal })
  return requireAdminData(response.data, 'danh sách nhân viên')
}

export async function createStaff(request: CreateStaffRequest): Promise<Staff> {
  const response = await api.post<ApiResponse<Staff>>(staffPath, request)
  return requireAdminData(response.data, 'nhân viên mới')
}

export async function setStaffStatus(id: number, request: UpdateStaffStatusRequest): Promise<Staff> {
  const response = await api.patch<ApiResponse<Staff>>(`${staffPath}/${id}/status`, request)
  return requireAdminData(response.data, 'trạng thái nhân viên')
}
