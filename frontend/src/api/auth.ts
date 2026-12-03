import { api } from './client'
import type { ApiResponse } from '../types/api'
import type { AuthResponse, LoginRequest, RegisterRequest, UserResponse, UpdateProfileRequest, ChangePasswordRequest } from '../types/auth'
import { ApiError } from '../utils/api-error'

export async function register(
  request: RegisterRequest,
  signal?: AbortSignal,
): Promise<UserResponse> {
  const response = await api.post<ApiResponse<UserResponse>>('/auth/register', {
    email: request.email,
    password: request.password,
    fullName: request.fullName,
    phone: request.phone,
  }, { signal })

  if (!response.data.data) {
    throw new ApiError('Máy chủ chưa trả về thông tin tài khoản đã đăng ký.')
  }

  return response.data.data
}

export async function login(
  request: LoginRequest,
  signal?: AbortSignal,
): Promise<AuthResponse> {
  const response = await api.post<ApiResponse<AuthResponse>>('/auth/login', {
    email: request.email,
    password: request.password,
  }, { signal })

  if (!response.data.data) {
    throw new ApiError('Máy chủ chưa trả về thông tin đăng nhập.')
  }

  return response.data.data
}

export async function getCurrentUser(signal?: AbortSignal): Promise<UserResponse> {
  const response = await api.get<ApiResponse<UserResponse>>('/auth/me', { signal })

  if (!response.data.data) {
    throw new ApiError('Máy chủ chưa trả về thông tin tài khoản hiện tại.')
  }

  return response.data.data
}

export async function updateProfile(request: UpdateProfileRequest, signal?: AbortSignal): Promise<UserResponse> {
  const response = await api.put<ApiResponse<UserResponse>>('/auth/me', { fullName: request.fullName, phone: request.phone }, { signal })
  if (!response.data.data) throw new ApiError('Máy chủ chưa trả về hồ sơ sau cập nhật.')
  return response.data.data
}
export async function changePassword(request: ChangePasswordRequest, signal?: AbortSignal): Promise<void> {
  await api.put('/auth/change-password', { oldPassword: request.oldPassword, newPassword: request.newPassword }, { signal })
}
