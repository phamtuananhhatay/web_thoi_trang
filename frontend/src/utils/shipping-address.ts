import type { Address, AddressFields } from '../types/address'
import { validateAddress } from './address-validation'
import { ApiError } from './api-error'

export type ShippingSelection = { addressId: number; shippingAddress?: never } |
  { shippingAddress: AddressFields; addressId?: never }

// Gọi lại với danh sách mới nhất trước khi gửi checkout.
export function shippingSelection(selection: ShippingSelection, addresses: Address[]): ShippingSelection {
  if (selection.addressId !== undefined) {
    if (selection.shippingAddress !== undefined || !Number.isSafeInteger(selection.addressId) || selection.addressId <= 0 ||
        !addresses.some((address) => address.id === selection.addressId)) throw new ApiError('Địa chỉ đã chọn không còn khả dụng. Vui lòng chọn lại.')
    return { addressId: selection.addressId }
  }
  const source = selection.shippingAddress
  if (!source) throw new ApiError('Vui lòng chọn hoặc nhập địa chỉ nhận hàng.')
  const fields: AddressFields = {
    receiverName: source.receiverName.trim(), receiverPhone: source.receiverPhone.trim(),
    province: source.province.trim(), district: source.district.trim(), ward: source.ward.trim(), streetAddress: source.streetAddress.trim(),
  }
  const errors = validateAddress(fields)
  if (Object.keys(errors).length) throw new ApiError('Kiểm tra thông tin nhận hàng.', 400, undefined, errors)
  // Không gửi isDefault, id, userId hoặc dữ liệu sổ địa chỉ vào shippingAddress.
  return { shippingAddress: fields }
}
