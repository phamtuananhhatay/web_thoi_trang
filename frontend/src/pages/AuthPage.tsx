import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { isCancel } from 'axios'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { register } from '../api/auth'
import { useAuth } from '../contexts/useAuth'
import type { FieldErrors } from '../types/api'
import { toApiError } from '../utils/api-error'
import { validateLogin, validateRegister } from '../utils/auth-validation'
import { getLoginDestination, getReturnPath } from '../utils/return-path'
import { Button } from '../components/ui/Button'
import { Input } from '../components/ui/Input'
import { ErrorState } from '../components/ui/DataState'

export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { login, state } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [errors, setErrors] = useState<FieldErrors>({})
  const [message, setMessage] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const sending = useRef(false)
  const mounted = useRef(false)
  const registration = useRef<AbortController | null>(null)
  const isRegister = mode === 'register'
  const returnTo = getReturnPath(searchParams.get('returnTo'))
  const nextQuery = new URLSearchParams(searchParams.has('returnTo') ? { returnTo } : {})

  // CartProvider có thể tạo lại cây con khi chuyển sang phiên Customer.
  // Điều hướng từ phiên để form mới vẫn khôi phục returnTo.
  useEffect(() => {
    if (state.status === 'authenticated') navigate(getLoginDestination(searchParams.get('returnTo'), state.user.role), { replace: true })
  }, [state, navigate, searchParams])

  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; registration.current?.abort() }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current) return
    const data = new FormData(event.currentTarget)
    const request = {
      email: String(data.get('email') ?? '').trim(),
      password: String(data.get('password') ?? ''),
      fullName: String(data.get('fullName') ?? '').trim(),
      phone: String(data.get('phone') ?? '').trim(),
    }
    const fieldErrors = isRegister ? validateRegister(request) : validateLogin(request)
    setErrors(fieldErrors)
    setMessage('')
    if (Object.keys(fieldErrors).length) return
    sending.current = true
    setSubmitting(true)
    try {
      if (isRegister) {
        registration.current = new AbortController()
        await register(request, registration.current.signal)
        if (mounted.current) navigate(`/login?${new URLSearchParams({ ...Object.fromEntries(nextQuery), registered: '1' })}`, { replace: true })
      } else {
        await login(request)
      }
    } catch (error) {
      if (mounted.current && !isCancel(error)) {
        const failure = toApiError(error)
        setErrors(failure.fieldErrors)
        setMessage(failure.message)
      }
    } finally {
      sending.current = false
      if (mounted.current) setSubmitting(false)
    }
  }

  const fields = [
    ...(isRegister ? [{ name: 'fullName', label: 'Họ và tên', type: 'text', autoComplete: 'name' }, { name: 'phone', label: 'Số điện thoại', type: 'tel', autoComplete: 'tel' }] : []),
    { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
    { name: 'password', label: 'Mật khẩu', type: 'password', autoComplete: isRegister ? 'new-password' : 'current-password' },
  ]

  return (
    <section className="mx-auto max-w-md">
      <h1 className="mb-6 text-3xl font-medium">{isRegister ? 'Đăng ký' : 'Đăng nhập'}</h1>
      {!isRegister && searchParams.get('registered') === '1' && <p role="status" className="mb-5">Đăng ký thành công. Vui lòng đăng nhập.</p>}
      {!message && state.status === 'guest' && state.message && <p role="alert" className="mb-5 text-red-800">{state.message}</p>}
      <form onSubmit={submit} noValidate className="space-y-5" aria-busy={submitting}>
        {message && <ErrorState message={message} />}
        <fieldset disabled={submitting} className="space-y-5">
          {fields.map((field) => (
            <Input key={field.name} id={field.name} name={field.name} label={field.label}
              type={field.type} autoComplete={field.autoComplete} required error={errors[field.name]} />
          ))}
          {isRegister && <p className="text-sm text-stone-600">Mật khẩu ít nhất 8 ký tự, gồm chữ và số.</p>}
          <Button className="w-full" type="submit" loading={submitting}>{isRegister ? 'Đăng ký' : 'Đăng nhập'}</Button>
        </fieldset>
      </form>
      <p className="mt-6"><Link className="underline" to={`${isRegister ? '/login' : '/register'}?${nextQuery}`}>{isRegister ? 'Đã có tài khoản? Đăng nhập' : 'Tạo tài khoản mới'}</Link></p>
    </section>
  )
}
