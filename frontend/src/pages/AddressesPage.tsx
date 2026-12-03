import { useCallback, useEffect, useRef, useState } from 'react'
import { isCancel } from 'axios'
import { getAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress } from '../api/addresses'
import type { Address, AddressRequest } from '../types/address'
import type { FieldErrors } from '../types/api'
import { useAuth } from '../contexts/useAuth'
import { getAccessToken } from '../utils/token-storage'
import { toApiError } from '../utils/api-error'
import { AddressForm } from '../components/account/AddressForm'
import { validateAddress } from '../utils/address-validation'
import { Button } from '../components/ui/Button'
import { Modal } from '../components/ui/Modal'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'
type ListState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'success'; items: Address[] }
type Editor = { kind: 'new' } | { kind: 'edit'; address: Address }
function AddressBook({ token }: { token: string | null }) {
  const [state, setState] = useState<ListState>({ status: 'loading' })
  const [editor, setEditor] = useState<Editor | null>(null)
  const [deleting, setDeleting] = useState<Address | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [busy, setBusy] = useState(false)
  const alive = useRef(false)
  const locked = useRef(false)
  const sequence = useRef(0)
  const pending = useRef<AbortController | null>(null)
  const valid = useCallback(() => alive.current && getAccessToken() === token, [token])
  const cancel = useCallback(() => { alive.current = false; ++sequence.current; pending.current?.abort() }, [])
  const load = useCallback(async () => {
    const version = ++sequence.current
    pending.current?.abort()
    const controller = new AbortController(); pending.current = controller
    try {
      const items = await getAddresses(controller.signal)
      if (!valid() || version !== sequence.current) return false
      setState({ status: 'success', items }); return true
    } catch (failure) {
      if (valid() && version === sequence.current && !controller.signal.aborted) setState({ status: 'error', message: toApiError(failure).message })
      return false
    }
  }, [valid])
  useEffect(() => { alive.current = true; void Promise.resolve().then(load); return cancel }, [load, cancel])
  async function mutate(action: () => Promise<unknown>, text: string) {
    if (locked.current || !valid()) return
    locked.current = true; setBusy(true); setMessage(''); setSuccess(false)
    ++sequence.current; pending.current?.abort()
    try {
      await action()
      if (!valid()) return
      setEditor(null); setDeleting(null)
      const confirmed = await load()
      if (valid()) { setSuccess(confirmed); setMessage(confirmed ? text : 'Đã gửi thay đổi nhưng chưa tải lại được danh sách. Vui lòng tải lại để xác nhận.') }
    } catch (failure) {
      if (!valid() || isCancel(failure)) return
      const error = toApiError(failure)
      setErrors(error.fieldErrors); setMessage(error.message)
      if ([403, 404].includes(error.status ?? 0) || !error.status) {
        setEditor(null); setDeleting(null)
        if (!error.status) setMessage('Chưa xác nhận được kết quả. Hãy kiểm tra danh sách trước khi thao tác lại.')
      }
      await load()
    } finally { locked.current = false; if (valid()) setBusy(false) }
  }
  function save(request: AddressRequest) {
    if (locked.current) return
    const fields = validateAddress(request); setErrors(fields)
    if (Object.keys(fields).length || !editor) return
    void mutate(() => editor.kind === 'new' ? createAddress(request) : updateAddress(editor.address.id, request), 'Đã lưu địa chỉ.')
  }
  function openEditor(next: Editor) { setErrors({}); setMessage(''); setEditor(next) }
  return <section className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-4"><h1 className="font-brand text-4xl">Sổ địa chỉ</h1><Button disabled={busy || state.status !== 'success'} onClick={() => openEditor({ kind: 'new' })}>Thêm địa chỉ</Button></div>
    {message && <p role={success ? 'status' : 'alert'} className={success ? 'text-green-800' : 'text-red-800'}>{message}</p>}
    {busy && <LoadingState message="Đang lưu thay đổi…" />}
    {state.status === 'loading' && <LoadingState />}
    {state.status === 'error' && <ErrorState message={state.message} onRetry={() => { if (!locked.current) void load() }} />}
    {state.status === 'success' && <>
      <Button variant="secondary" disabled={busy} onClick={() => { void load() }}>Tải lại danh sách</Button>
      {state.items.length === 0 ? <EmptyState message="Bạn chưa có địa chỉ giao hàng. Hãy thêm địa chỉ đầu tiên." /> : <ul className="grid gap-4 sm:grid-cols-2" aria-label="Địa chỉ đã lưu">{state.items.map((address) => <li key={address.id} className="space-y-3 border border-stone-200 bg-white p-5">
        <h2 className="break-words text-xl font-medium">{address.receiverName}</h2>{address.isDefault && <p className="font-medium">Mặc định</p>}
        <p>{address.receiverPhone}</p><p className="break-words">{[address.streetAddress, address.ward, address.district, address.province].join(', ')}</p>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" disabled={busy} onClick={() => openEditor({ kind: 'edit', address })}>Sửa</Button><Button variant="secondary" disabled={busy} onClick={() => { setMessage(''); setDeleting(address) }}>Xóa</Button>{!address.isDefault && <Button variant="ghost" disabled={busy} onClick={() => { void mutate(() => setDefaultAddress(address.id), 'Đã đặt địa chỉ mặc định.') }}>Đặt mặc định</Button>}</div>
      </li>)}</ul>}
    </>}
    <Modal open={editor !== null} title={editor?.kind === 'edit' ? 'Sửa địa chỉ' : 'Thêm địa chỉ'} onClose={() => setEditor(null)} dismissible={!busy}>
      {editor && <><p className="sr-only" role="status">{busy ? 'Đang lưu địa chỉ' : ''}</p>{message && !success && <ErrorState message={message} />}<AddressForm key={editor.kind === 'new' ? 'new' : editor.address.id} initial={editor.kind === 'edit' ? editor.address : undefined} busy={busy} errors={errors} onSubmit={save} onCancel={() => setEditor(null)} /></>}
    </Modal>
    <Modal open={deleting !== null} title="Xóa địa chỉ?" description={deleting ? `Bạn muốn xóa địa chỉ của ${deleting.receiverName} tại ${deleting.streetAddress}?` : undefined} onClose={() => setDeleting(null)} dismissible={!busy}>
      {message && !success && <ErrorState message={message} />}<div className="flex gap-3"><Button loading={busy} onClick={() => { if (deleting) void mutate(() => deleteAddress(deleting.id), 'Đã xóa địa chỉ.') }}>Xác nhận xóa</Button><Button variant="secondary" disabled={busy} onClick={() => setDeleting(null)}>Hủy</Button></div>
    </Modal>
  </section>
}
export function AddressesPage() {
  const { state } = useAuth()
  const token = getAccessToken()
  if (state.status !== 'authenticated' || state.user.role !== 'CUSTOMER') return null
  return <AddressBook key={`${state.user.id}:${token}`} token={token} />
}

