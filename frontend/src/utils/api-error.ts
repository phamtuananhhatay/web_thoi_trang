import axios from 'axios'
import type { ApiResponse, FieldErrors } from '../types/api'

export class ApiError extends Error {
  readonly status: number | undefined
  readonly code: number | undefined
  readonly fieldErrors: FieldErrors

  constructor(
    message: string,
    status?: number,
    code?: number,
    fieldErrors: FieldErrors = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
  }
}

export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error

  if (!axios.isAxiosError<ApiResponse<unknown>>(error)) {
    return new ApiError('Đã có lỗi xảy ra. Vui lòng thử lại.')
  }

  if (!error.response) {
    const message = error.code === 'ECONNABORTED'
      ? 'Yêu cầu quá thời gian chờ. Vui lòng thử lại.'
      : 'Chưa kết nối được máy chủ. Vui lòng kiểm tra kết nối và thử lại.'
    return new ApiError(message)
  }

  const body = error.response.data
  const fields = body?.data
  const fieldErrors: FieldErrors = {}

  if (fields && typeof fields === 'object' && !Array.isArray(fields)) {
    for (const [field, message] of Object.entries(fields)) {
      if (typeof message === 'string') fieldErrors[field] = message
    }
  }

  return new ApiError(
    typeof body?.message === 'string' && body.message.trim()
      ? body.message
      : 'Không thể hoàn tất yêu cầu. Vui lòng thử lại.',
    error.response.status,
    body?.code,
    fieldErrors,
  )
}
