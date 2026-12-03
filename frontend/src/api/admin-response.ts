import type { ApiResponse } from '../types/api'
import { ApiError } from '../utils/api-error'

export function requireAdminData<T>(response: ApiResponse<T>, subject: string): T {
  if (response.data == null) {
    throw new ApiError(`Máy chủ chưa trả về ${subject}.`)
  }
  return response.data
}
