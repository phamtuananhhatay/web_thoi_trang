import axios from 'axios'
import { config } from '../utils/config'
import { toApiError } from '../utils/api-error'
import { getAccessToken } from '../utils/token-storage'
import type { AxiosRequestConfig } from 'axios'
import { reportSessionExpiry } from '../contexts/session-events'

export const api = axios.create({
  baseURL: config.apiBaseUrl,
  timeout: 15_000,
  headers: { Accept: 'application/json' },
})

function isBackendRequest(request: AxiosRequestConfig): boolean {
  const apiUrl = new URL(config.apiBaseUrl, window.location.origin)
  const targetUrl = new URL(api.getUri(request), window.location.origin)
  return targetUrl.origin === apiUrl.origin &&
    (targetUrl.pathname === apiUrl.pathname || targetUrl.pathname.startsWith(`${apiUrl.pathname}/`))
}

function isSignInRequest(request: AxiosRequestConfig): boolean {
  const apiUrl = new URL(config.apiBaseUrl, window.location.origin)
  const targetUrl = new URL(api.getUri(request), window.location.origin)
  return targetUrl.pathname === `${apiUrl.pathname}/auth/login` ||
    targetUrl.pathname === `${apiUrl.pathname}/auth/register`
}

api.interceptors.request.use((request) => {
  if (isBackendRequest(request) && !isSignInRequest(request)) {
    const token = getAccessToken()
    if (token) request.headers.set('Authorization', `Bearer ${token}`)
  }

  return request
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isCancel(error)) return Promise.reject(error)
    const failure = toApiError(error)
    if (axios.isAxiosError(error) && error.config && failure.status === 401 && isBackendRequest(error.config) && !isSignInRequest(error.config)) {
      const token = getAccessToken()
      if (token && error.config.headers.get('Authorization') === `Bearer ${token}`) {
        reportSessionExpiry(token, failure.message)
      }
    }
    return Promise.reject(failure)
  },
)
