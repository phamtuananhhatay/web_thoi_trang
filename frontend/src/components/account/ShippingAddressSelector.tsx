import { useEffect, useId, useMemo, useState } from 'react'
import type { Address, AddressRequest } from '../../types/address'
import type { FieldErrors } from '../../types/api'
import type { ShippingSelection } from '../../utils/shipping-address'
import { shippingSelection } from '../../utils/shipping-address'
import { validateAddress } from '../../utils/address-validation'
import { AddressForm } from './AddressForm'

// Parent chỉ mount sau GET thành công, remount theo user/token. Đặt ngoài form đặt đơn.
export function ShippingAddressSelector({ addresses, disabled = false, onChange }: {
  addresses: Address[]; disabled?: boolean; onChange: (selection: ShippingSelection | null) => void
}) {
  const id = useId()
  const [mode, setMode] = useState<'auto' | 'saved' | 'new'>('auto')
  const [selectedId, setSelectedId] = useState<number | undefined>(() => addresses.find((address) => address.isDefault)?.id)
  const [draft, setDraft] = useState<AddressRequest | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const useNew = mode === 'new' || (mode === 'auto' && addresses.length === 0)
  const selected = addresses.find((address) => address.id === selectedId)
  const choice = useMemo(() => {
    if (disabled) return null
    if (useNew) return draft ? shippingSelection({ shippingAddress: draft }, addresses) : null
    return selected ? { addressId: selected.id } : null
  }, [disabled, useNew, draft, addresses, selected])
  useEffect(() => { onChange(choice) }, [onChange, choice])
  function apply(request: AddressRequest) {
    const fields = validateAddress(request); setErrors(fields)
    if (!Object.keys(fields).length) setDraft(request)
  }
  return <fieldset disabled={disabled} className="space-y-5">
    <legend className="mb-4 text-2xl">Địa chỉ nhận hàng</legend>
    <div className="flex flex-wrap gap-4">
      <label><input type="radio" name={`${id}-mode`} checked={!useNew} disabled={!addresses.length} onChange={() => { setMode('saved'); setSelectedId(undefined); setDraft(null) }} /> Địa chỉ đã lưu</label>
      <label><input type="radio" name={`${id}-mode`} checked={useNew} onChange={() => { setMode('new'); setSelectedId(undefined) }} /> Nhập địa chỉ mới</label>
    </div>
    {useNew ? <>
      <p>Thông tin này chỉ dùng cho lượt nhận hàng, chưa lưu vào sổ địa chỉ.</p>
      <AddressForm busy={disabled} errors={errors} showDefault={false} submitLabel="Dùng địa chỉ này" onSubmit={apply} onDirty={() => setDraft(null)} onCancel={() => { setDraft(null); setErrors({}); if (addresses.length) { setMode('saved'); setSelectedId(undefined) } }} />
      {draft && <p role="status">Đã chọn thông tin nhận hàng mới.</p>}
    </> : <>
      <label className="block font-medium">Chọn địa chỉ<select className="input mt-2" value={selected?.id ?? ''} onChange={(event) => { setMode('saved'); setSelectedId(Number(event.target.value) || undefined) }}>
        <option value="">Chọn địa chỉ nhận hàng</option>{addresses.map((address) => <option key={address.id} value={address.id}>{address.receiverName} · {address.streetAddress}{address.isDefault ? ' · Mặc định' : ''}</option>)}
      </select></label>
      {!selected && <p role="alert">Vui lòng chọn địa chỉ còn khả dụng hoặc nhập địa chỉ mới.</p>}
      {selected && <p className="break-words">{[selected.receiverName, selected.receiverPhone, selected.streetAddress, selected.ward, selected.district, selected.province].join(', ')}</p>}
    </>}
  </fieldset>
}
