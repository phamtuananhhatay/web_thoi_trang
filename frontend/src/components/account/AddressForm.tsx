import type { FormEvent } from 'react'
import type { AddressRequest } from '../../types/address'
import type { FieldErrors } from '../../types/api'
import { Input } from '../ui/Input'
import { Button } from '../ui/Button'
import { addressFields } from '../../utils/address-validation'
export function AddressForm({ initial, busy, errors, onSubmit, onCancel, showDefault = true, submitLabel = 'Lưu địa chỉ', onDirty }: {
  initial?: AddressRequest; busy: boolean; errors: FieldErrors
  onSubmit: (request: AddressRequest) => void; onCancel: () => void
  showDefault?: boolean; submitLabel?: string; onDirty?: () => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const data = new FormData(event.currentTarget)
    const request: AddressRequest = { receiverName: '', receiverPhone: '', province: '', district: '', ward: '', streetAddress: '', isDefault: data.get('isDefault') === 'on' }
    for (const field of addressFields) request[field.name] = String(data.get(field.name) ?? '').trim()
    onSubmit(request)
  }
  return <form noValidate onSubmit={submit} onChange={onDirty} aria-busy={busy}>
    <fieldset disabled={busy} className="space-y-4">
      {addressFields.map((field) => <Input key={field.name} {...field} type={field.name === 'receiverPhone' ? 'tel' : 'text'} required defaultValue={initial?.[field.name] ?? ''} error={errors[field.name]} />)}
      {showDefault && <label className="flex items-center gap-3"><input name="isDefault" type="checkbox" defaultChecked={initial?.isDefault ?? false} />Đặt làm địa chỉ mặc định</label>}
      <div className="flex flex-wrap gap-3"><Button type="submit" loading={busy}>{submitLabel}</Button><Button variant="secondary" onClick={onCancel}>Hủy</Button></div>
    </fieldset>
  </form>
}

