import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { CanceledError } from 'axios'
import { getCurrentUser, login as loginRequest, updateProfile } from '../api/auth'
import type { LoginRequest, UserResponse, UpdateProfileRequest } from '../types/auth'
import { getAccessToken, removeAccessToken, setAccessToken } from '../utils/token-storage'
import { toApiError } from '../utils/api-error'
import { AuthContext } from './AuthContext'
import type { AuthState } from './AuthContext'
import { subscribeToSessionExpiry } from './session-events'
import { clearCheckoutAttempt, loadCheckoutAttempt } from '../utils/checkout-attempt'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    status: getAccessToken() ? 'checking' : 'guest', user: null,
  }))
  const pendingLogin = useRef<AbortController | null>(null)

  const retrySession = useCallback(async () => {
    pendingLogin.current?.abort()
    const controller = new AbortController()
    pendingLogin.current = controller
    const token = getAccessToken()
    if (!token) {
      setState({ status: 'guest', user: null })
      pendingLogin.current = null
      return
    }
    setState({ status: 'checking', user: null })
    try {
      const user = await getCurrentUser(controller.signal)
      if (controller.signal.aborted || pendingLogin.current !== controller) return
      if (getAccessToken() !== token) {
        setState({ status: 'error', user: null, message: 'Phiên đăng nhập đã thay đổi. Vui lòng thử lại.' })
        return
      }
      setState({ status: 'authenticated', user })
    } catch (error) {
      if (controller.signal.aborted || pendingLogin.current !== controller) return
      if (getAccessToken() !== token) {
        setState({ status: 'error', user: null, message: 'Phiên đăng nhập đã thay đổi. Vui lòng thử lại.' })
        return
      }
      const failure = toApiError(error)
      if (failure.status === 401) {
        try {
          removeAccessToken()
          setState({ status: 'guest', user: null })
        } catch (storageError) {
          setState({ status: 'error', user: null, message: toApiError(storageError).message })
        }
      } else {
        setState({ status: 'error', user: null, message: failure.message })
      }
    } finally {
      if (pendingLogin.current === controller) pendingLogin.current = null
    }
  }, [])

  useEffect(() => {
    let active = true
    const unsubscribe = subscribeToSessionExpiry((token, message) => {
      if (getAccessToken() !== token) return
      pendingLogin.current?.abort()
      pendingLogin.current = null
      try {
        removeAccessToken()
        setState({ status: 'guest', user: null, message })
      } catch (error) {
        setState({ status: 'error', user: null, message: toApiError(error).message })
      }
    })
    void Promise.resolve().then(() => {
      if (active) return retrySession()
    })
    return () => {
      active = false
      unsubscribe()
      pendingLogin.current?.abort()
      pendingLogin.current = null
    }
  }, [retrySession])

  async function login(request: LoginRequest): Promise<UserResponse> {
    removeAccessToken()
    pendingLogin.current?.abort()
    const controller = new AbortController()
    pendingLogin.current = controller
    setState({ status: 'checking', user: null })

    try {
      const session = await loginRequest(request, controller.signal)
      // Bỏ kết quả cũ khi đã đăng xuất hoặc bắt đầu một lần đăng nhập khác.
      if (controller.signal.aborted || pendingLogin.current !== controller) {
        throw new CanceledError('Đã hủy đăng nhập.')
      }
      setAccessToken(session.accessToken)
      try { loadCheckoutAttempt(session.user.id) } catch { /* Checkout sẽ hiển thị lỗi lưu trữ nếu có. */ }
      setState({ status: 'authenticated', user: session.user })
      return session.user
    } catch (error) {
      if (pendingLogin.current === controller && !controller.signal.aborted) {
        setState({ status: 'guest', user: null })
      }
      throw error
    } finally {
      if (pendingLogin.current === controller) pendingLogin.current = null
    }
  }

  function logout(): void {
    removeAccessToken()
    try { clearCheckoutAttempt() } catch { /* Dữ liệu còn lại vẫn bị giới hạn theo user. */ }
    pendingLogin.current?.abort()
    pendingLogin.current = null
    setState({ status: 'guest', user: null })
  }

  async function saveProfile(request: UpdateProfileRequest, signal?: AbortSignal) {
    const token = getAccessToken()
    if (state.status !== 'authenticated' || !token) throw new CanceledError()
    const user = await updateProfile(request, signal)
    if (signal?.aborted || getAccessToken() !== token) throw new CanceledError()
    setState((current) => current.status === 'authenticated' && current.user.id === user.id ? { status: 'authenticated', user } : current)
  }
  return <AuthContext.Provider value={{ state, login, logout, retrySession, saveProfile }}>{children}</AuthContext.Provider>
}
