import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isCancel } from 'axios'
import { useAuth } from '../contexts/useAuth'
import { changePassword } from '../api/auth'
import { getAccessToken } from '../utils/token-storage'
import { toApiError } from '../utils/api-error'
import type { FieldErrors } from '../types/api'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { ErrorState } from '../components/ui/DataState'

function AccountForm({ mode }: { mode: 'profile' | 'password' }) {
  const { state, saveProfile } = useAuth()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [success, setSuccess] = useState(false)
  const [busy, setBusy] = useState(false)
  const sending = useRef(false)
  const mounted = useRef(false)
  const pending = useRef<AbortController | null>(null)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; pending.current?.abort() } }, [])
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current) return
    const form = event.currentTarget
    const data = new FormData(form)
    const fullName = String(data.get('fullName') ?? '').trim()
    const phone = String(data.get('phone') ?? '').trim()
    // Không trim mật khẩu: khoảng trắng có thể là một phần mật khẩu thật.
    const oldPassword = String(data.get('oldPassword') ?? '')
    const newPassword = String(data.get('newPassword') ?? '')
    const confirmation = String(data.get('confirmation') ?? '')
    const fields: FieldErrors = {}
    if (mode === 'profile') {
      if (!fullName || fullName.length > 100) fields.fullName = 'Họ tên bắt buộc và không quá 100 ký tự.'
      if (!/^(0|\+84)[35789][0-9]{8}$/.test(phone)) fields.phone = 'Nhập số điện thoại Việt Nam hợp lệ.'
    } else {
      if (!oldPassword.trim()) fields.oldPassword = 'Nhập mật khẩu hiện tại.'
      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(newPassword)) fields.newPassword = 'Mật khẩu mới ít nhất 8 ký tự, gồm chữ và số.'
      else if (newPassword === oldPassword) fields.newPassword = 'Mật khẩu mới không được trùng mật khẩu hiện tại.'
      if (!confirmation || confirmation !== newPassword) fields.confirmation = 'Mật khẩu xác nhận chưa khớp.'
    }
    setErrors(fields); setMessage(''); setSuccess(false)
    if (Object.keys(fields).length) return
    sending.current = true; setBusy(true)
    const controller = new AbortController(); pending.current = controller
    const token = getAccessToken()
    try {
      if (mode === 'profile') await saveProfile({ fullName, phone }, controller.signal)
      else await changePassword({ oldPassword, newPassword }, controller.signal)
      if (!mounted.current || controller.signal.aborted || getAccessToken() !== token) return
      setSuccess(true); setMessage(mode === 'profile' ? 'Đã cập nhật hồ sơ.' : 'Đổi mật khẩu thành công.')
      if (mode === 'password') form.reset()
    } catch (failure) {
      if (mounted.current && !controller.signal.aborted && getAccessToken() === token && !isCancel(failure)) {
        const error = toApiError(failure)
        setErrors(error.fieldErrors)
        setMessage(error.status ? error.message : 'Chưa xác nhận được kết quả lưu. Vui lòng kiểm tra lại trước khi thao tác tiếp.')
      }
    } finally { sending.current = false; if (mounted.current) setBusy(false) }
  }
  if (state.status !== 'authenticated') return null
  return <section className="max-w-xl space-y-6">
    <h1 className="font-brand text-4xl">{mode === 'profile' ? 'Hồ sơ của tôi' : 'Đổi mật khẩu'}</h1>
    {mode === 'profile' && <p>Email: {state.user.email}</p>}
    {message && (success ? <p role="status" className="text-green-800">{message}</p> : <ErrorState message={message} />)}
    <form onSubmit={submit} noValidate aria-busy={busy}>
      <fieldset disabled={busy} className="space-y-5">
        {mode === 'profile' ? <>
          <Input label="Họ và tên" name="fullName" autoComplete="name" required maxLength={100} defaultValue={state.user.fullName} error={errors.fullName} />
          <Input label="Số điện thoại" name="phone" type="tel" autoComplete="tel" required defaultValue={state.user.phone ?? ''} error={errors.phone} />
        </> : <>
          <Input label="Mật khẩu hiện tại" name="oldPassword" type="password" autoComplete="current-password" required error={errors.oldPassword} />
          <Input label="Mật khẩu mới" name="newPassword" type="password" autoComplete="new-password" required hint="Ít nhất 8 ký tự, gồm chữ và số." error={errors.newPassword} />
          <Input label="Nhập lại mật khẩu mới" name="confirmation" type="password" autoComplete="new-password" required error={errors.confirmation} />
        </>}
        <Button type="submit" loading={busy}>{mode === 'profile' ? 'Lưu hồ sơ' : 'Đổi mật khẩu'}</Button>
      </fieldset>
    </form>
  </section>
}
export function AccountPage({ mode = 'profile' }: { mode?: 'profile' | 'password' }) {
  const { state } = useAuth()
  if (state.status !== 'authenticated') return null
  return <AccountForm key={`${state.user.id}:${getAccessToken()}:${mode}`} mode={mode} />
}
