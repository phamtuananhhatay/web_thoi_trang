export type UserRole = 'CUSTOMER' | 'STAFF' | 'ADMIN'
export interface UpdateProfileRequest { fullName: string; phone: string }
export interface ChangePasswordRequest { oldPassword: string; newPassword: string }

export interface RegisterRequest {
  email: string
  password: string
  fullName: string
  phone: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface UserResponse {
  id: number
  email: string
  fullName: string
  phone: string | null
  role: UserRole
  isActive: boolean
  createdAt: string
}

export interface AuthResponse {
  accessToken: string
  tokenType: 'Bearer'
  expiresIn: number
  user: UserResponse
}
