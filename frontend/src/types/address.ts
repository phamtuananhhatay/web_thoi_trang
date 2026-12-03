export interface AddressFields {
  receiverName: string
  receiverPhone: string
  province: string
  district: string
  ward: string
  streetAddress: string
}
export interface AddressRequest extends AddressFields { isDefault: boolean }
export interface Address extends AddressRequest { id: number; createdAt: string; updatedAt: string }
