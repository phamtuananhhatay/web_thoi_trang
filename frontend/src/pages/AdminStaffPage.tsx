import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createStaff, getStaff, setStaffStatus } from '../api/staff'
import type { CreateStaffRequest, Staff, StaffQuery } from '../types/staff'
import type { FieldErrors, PagedResponse } from '../types/api'
import { getAccessToken } from '../utils/token-storage'
import { toApiError } from '../utils/api-error'
import { formatOrderTime } from '../utils/order-display'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { Pagination } from '../components/ui/Pagination'
import { Modal } from '../components/ui/Modal'
import { LoadingState, EmptyState, ErrorState } from '../components/ui/DataState'

export function AdminStaffPage() {
  const [query, setQuery] = useState<StaffQuery>({ page: 0, size: 20, sortBy: 'createdAt', sortDir: 'desc' })
  const [data, setData] = useState<PagedResponse<Staff> | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const [creating, setCreating] = useState(false)
  const [target, setTarget] = useState<Staff | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [formError, setFormError] = useState('')
  const [fields, setFields] = useState<FieldErrors>({})
  const [unverified, setUnverified] = useState(false)
  const active = useRef(true), locked = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const readRequest = useRef<AbortController | null>(null)
  const token = getAccessToken()
  const session = useRef(token)
  useEffect(() => { active.current = true; return () => { active.current = false } }, [])
  const valid = () => active.current && getAccessToken() === session.current
  useEffect(() => {
    const controller = new AbortController(); readRequest.current = controller
    void Promise.resolve().then(() => { if (!controller.signal.aborted) { setLoading(true); setError('') } })
    getStaff(query, controller.signal).then((result) => { if (!controller.signal.aborted && getAccessToken() === token) { setData(result); setUnverified(false) } }).catch((e) => { if (!controller.signal.aborted && getAccessToken() === token) setError(toApiError(e).message) }).finally(() => { if (!controller.signal.aborted && getAccessToken() === token) setLoading(false) })
    return () => controller.abort()
  }, [query, retry, token])
  function closeCreate() { formRef.current?.reset(); setCreating(false); setFormError(''); setFields({}) }
  function refreshed() { setLoading(true); setUnverified(true); setRetry((n) => n + 1) }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (locked.current || unverified || !valid()) return
    const values = new FormData(e.currentTarget)
    const request: CreateStaffRequest = { email: String(values.get('email') ?? '').trim(), fullName: String(values.get('fullName') ?? '').trim(), phone: String(values.get('phone') ?? '').trim(), password: String(values.get('password') ?? '') }
    const errors: FieldErrors = {}
    if (!request.fullName || request.fullName.length > 100) errors.fullName = 'Họ tên bắt buộc, tối đa 100 ký tự.'
    if (!request.email || request.email.length > 150 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.email)) errors.email = 'Email không hợp lệ hoặc dài quá 150 ký tự.'
    if (!/^(0|\+84)[35789][0-9]{8}$/.test(request.phone)) errors.phone = 'Nhập số điện thoại Việt Nam hợp lệ.'
    if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(request.password)) errors.password = 'Mật khẩu ít nhất 8 ký tự, có chữ và số.'
    setFields(errors); setFormError('')
    if (Object.keys(errors).length) return
    locked.current = true; setBusy(true); setMessage(''); readRequest.current?.abort()
    try {
      await createStaff(request)
      if (!valid()) return
      closeCreate()
      setQuery((q) => ({ ...q, page: 0, keyword: request.email }))
      setMessage('Đã tạo tài khoản Staff. Danh sách đang lọc theo email vừa tạo. Mật khẩu đã được xóa khỏi form.')
      refreshed()
    } catch (e) {
      if (!valid()) return
      const failure = toApiError(e)
      if (failure.status === undefined || failure.status >= 500) {
        closeCreate(); setQuery((q) => ({ ...q, page: 0, keyword: request.email }))
        setMessage('Chưa xác định kết quả tạo Staff. Đang tìm lại theo email để đối chiếu trước khi tạo tiếp.'); refreshed()
      } else { setFormError(failure.message); setFields(failure.fieldErrors) }
    } finally { request.password = ''; locked.current = false; if (valid()) setBusy(false) }
  }
  async function changeStatus() {
    if (!target || locked.current || unverified || !valid()) return
    locked.current = true; setBusy(true); setFormError(''); setMessage(''); readRequest.current?.abort()
    try {
      await setStaffStatus(target.id, { isActive: !target.isActive })
      if (!valid()) return
      setTarget(null); setMessage(target.isActive ? 'Đã khóa Staff. Request tiếp theo của tài khoản sẽ bị từ chối.' : 'Đã mở khóa Staff.'); refreshed()
    } catch (e) {
      if (!valid()) return
      const failure = toApiError(e)
      if (failure.status === undefined || failure.status >= 500) { setTarget(null); setMessage('Chưa xác định kết quả khóa/mở. Đang tải lại danh sách để xác minh.'); refreshed() }
      else setFormError(failure.message)
    } finally { locked.current = false; if (valid()) setBusy(false) }
  }
  return <section className="space-y-6">
    <div className="flex flex-wrap justify-between gap-4"><h1 className="text-3xl font-medium">Nhân viên</h1><Button disabled={busy || unverified || loading} onClick={() => { setFormError(''); setFields({}); setCreating(true) }}>Tạo tài khoản Staff</Button></div>
    <form className="flex flex-wrap items-end gap-4" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setQuery({ page: 0, size: 20, keyword: String(f.get('keyword') ?? '').trim() || undefined, sortBy: String(f.get('sortBy')) as StaffQuery['sortBy'], sortDir: String(f.get('sortDir')) as StaffQuery['sortDir'] }) }}>
      <Input label="Tìm nhân viên" name="keyword" key={query.keyword ?? ''} defaultValue={query.keyword} />
      <label>Sắp xếp theo<select name="sortBy" className="input mt-2" defaultValue="createdAt"><option value="createdAt">Ngày tạo</option><option value="fullName">Họ tên</option><option value="email">Email</option><option value="id">ID</option></select></label>
      <label>Thứ tự<select name="sortDir" className="input mt-2" defaultValue="desc"><option value="desc">Giảm dần</option><option value="asc">Tăng dần</option></select></label>
      <Button type="submit" disabled={busy}>Tìm kiếm</Button><Button variant="secondary" disabled={busy || loading} onClick={() => setRetry((n) => n + 1)}>Tải lại</Button>
    </form>
    {message && <p role="status">{message}</p>}
    {unverified && !loading && <p role="alert">Cần tải lại danh sách thành công trước khi thao tác ghi tiếp.</p>}
    {error && <ErrorState message={error} onRetry={busy ? undefined : () => setRetry((n) => n + 1)} />}
    {loading ? <LoadingState /> : !error && data && <>
      {!data.items.length ? <EmptyState message="Không có nhân viên phù hợp." /> : <div className="overflow-x-auto"><table className="w-full min-w-[850px] bg-white text-left"><thead><tr>{['Họ tên', 'Email', 'Số điện thoại', 'Vai trò', 'Trạng thái', 'Ngày tạo', 'Thao tác'].map((label) => <th key={label} className="border-b p-3">{label}</th>)}</tr></thead><tbody>{data.items.map((staff) => <tr key={staff.id}>
        <td className="border-b p-3">{staff.fullName}</td><td className="border-b p-3">{staff.email}</td><td className="border-b p-3">{staff.phone}</td><td className="border-b p-3">{staff.role}</td><td className="border-b p-3">{staff.isActive ? 'Đang hoạt động' : 'Đã khóa'}</td><td className="border-b p-3">{formatOrderTime(staff.createdAt)}</td><td className="border-b p-3"><Button variant="secondary" disabled={busy || unverified} onClick={() => { setFormError(''); setTarget(staff) }}>{staff.isActive ? 'Khóa' : 'Mở khóa'}</Button></td>
      </tr>)}</tbody></table></div>}
      <Pagination page={query.page ?? 0} totalPages={data.totalPages} disabled={busy} onPageChange={(page) => setQuery((q) => ({ ...q, page }))} />
    </>}
    <Modal open={creating} title="Tạo tài khoản Staff" dismissible={!busy} onClose={closeCreate}>
      <form ref={formRef} onSubmit={submit}><fieldset disabled={busy} className="space-y-4">
        <p>Tài khoản mới có vai trò Staff.</p>{formError && <ErrorState message={formError} />}
        <Input label="Họ tên" name="fullName" autoComplete="name" required maxLength={100} error={fields.fullName} />
        <Input label="Email" name="email" type="email" autoComplete="off" required maxLength={150} error={fields.email} />
        <Input label="Số điện thoại" name="phone" type="tel" required error={fields.phone} />
        <Input label="Mật khẩu ban đầu" name="password" type="password" autoComplete="new-password" required minLength={8} hint="Ít nhất 8 ký tự, có chữ và số." error={fields.password} />
        <Button type="submit" loading={busy}>Tạo Staff</Button>
      </fieldset></form>
    </Modal>
    <Modal open={target !== null} title={target?.isActive ? 'Xác nhận khóa Staff' : 'Xác nhận mở khóa Staff'} dismissible={!busy} onClose={() => setTarget(null)}>
      <div className="space-y-4"><p>{target?.isActive ? 'Khóa' : 'Mở khóa'} {target?.fullName} ({target?.email})?</p>{formError && <ErrorState message={formError} />}<Button loading={busy} onClick={() => void changeStatus()}>Xác nhận</Button></div>
    </Modal>
  </section>
}
