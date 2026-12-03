import { ApiError } from './api-error'

const ACCESS_TOKEN_KEY = 'aura-gem.access-token'

export function getAccessToken(): string | null {
  try {
    return window.localStorage.getItem(ACCESS_TOKEN_KEY)?.trim() || null
  } catch {
    return null
  }
}

export function setAccessToken(token: string): void {
  const value = token.trim()
  if (!value) throw new ApiError('Token đăng nhập không hợp lệ.')

  try {
    window.localStorage.setItem(ACCESS_TOKEN_KEY, value)
  } catch {
    throw new ApiError('Không thể lưu phiên đăng nhập. Vui lòng kiểm tra quyền lưu trữ của trình duyệt.')
  }
}

export function removeAccessToken(): void {
  try {
    window.localStorage.removeItem(ACCESS_TOKEN_KEY)
  } catch {
    throw new ApiError('Không thể xóa phiên đăng nhập. Vui lòng kiểm tra quyền lưu trữ của trình duyệt.')
  }
}
