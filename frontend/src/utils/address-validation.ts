import type { AddressFields } from '../types/address'
import type { FieldErrors } from '../types/api'
export const addressFields: { name: keyof AddressFields; label: string; maxLength?: number; autoComplete: string }[] = [
  { name: 'receiverName', label: 'Người nhận', maxLength: 100, autoComplete: 'name' },
  { name: 'receiverPhone', label: 'Số điện thoại người nhận', autoComplete: 'tel' },
  { name: 'province', label: 'Tỉnh/Thành phố', maxLength: 100, autoComplete: 'address-level1' },
  { name: 'district', label: 'Quận/Huyện', maxLength: 100, autoComplete: 'address-level2' },
  { name: 'ward', label: 'Phường/Xã', maxLength: 100, autoComplete: 'address-level3' },
  { name: 'streetAddress', label: 'Địa chỉ chi tiết', maxLength: 255, autoComplete: 'street-address' },
]
export function validateAddress(request: AddressFields): FieldErrors {
  const errors: FieldErrors = {}
  for (const field of addressFields) {
    const value = request[field.name].trim()
    if (!value) errors[field.name] = `${field.label} không được để trống.`
    else if (field.maxLength && value.length > field.maxLength) errors[field.name] = `Tối đa ${field.maxLength} ký tự.`
  }
  if (request.receiverPhone && !/^(0|\+84)[35789][0-9]{8}$/.test(request.receiverPhone)) errors.receiverPhone = 'Nhập số điện thoại Việt Nam hợp lệ.'
  return errors
}

