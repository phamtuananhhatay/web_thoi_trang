export interface ApiResponse<T = void> {
  code: number
  message: string
  data?: T
  timestamp: string
}

export interface PagedResponse<T> {
  items: T[]
  page: number
  size: number
  totalElements: number
  totalPages: number
  last: boolean
}

export type FieldErrors = Record<string, string>
