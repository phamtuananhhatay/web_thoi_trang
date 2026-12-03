import type { LoginRequest, RegisterRequest } from '../types/auth'
import type { FieldErrors } from '../types/api'

export function validateLogin(request: LoginRequest): FieldErrors {
  const errors: FieldErrors = {}
  if (!/^[^\s@]+@[^\s@]+$/.test(request.email)) errors.email = 'Vui lòng nhập email hợp lệ.'
  if (!request.password.trim()) errors.password = 'Vui lòng nhập mật khẩu.'
  return errors
}

export function validateRegister(request: RegisterRequest): FieldErrors {
  const errors = validateLogin(request)
  if (request.email.length > 150) errors.email = 'Email tối đa 150 ký tự.'
  if (!request.fullName || request.fullName.length > 100) errors.fullName = 'Họ tên bắt buộc và tối đa 100 ký tự.'
  if (!/^(0|\+84)[35789][0-9]{8}$/.test(request.phone)) errors.phone = 'Số điện thoại không đúng định dạng Việt Nam.'
  if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(request.password)) errors.password = 'Mật khẩu ít nhất 8 ký tự, gồm chữ và số.'
  return errors
}
