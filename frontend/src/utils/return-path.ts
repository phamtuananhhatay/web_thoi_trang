import type { UserRole } from '../types/auth'

export function getReturnPath(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/'
  if (Array.from(value).some((character) => character === '\\' || character.charCodeAt(0) <= 32)) return '/'
  try {
    const url = new URL(value, window.location.origin)
    const pathname = decodeURIComponent(url.pathname).replace(/\/+$/, '')
    if (url.origin !== window.location.origin || ['/login', '/register'].includes(pathname)) return '/'
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return '/'
  }
}

export function getLoginDestination(value: unknown, role: UserRole): string {
  const fallback = role === 'CUSTOMER' ? '/' : '/admin'
  if (typeof value !== 'string') return fallback
  const path = getReturnPath(value)
  if (path === '/' && value !== '/') return fallback
  const pathname = decodeURIComponent(new URL(path, window.location.origin).pathname).replace(/\/+$/, '')
  const isAdmin = pathname === '/admin' || pathname.startsWith('/admin/')
  if (isAdmin) {
    if (role === 'CUSTOMER') return fallback
    if (role === 'STAFF' && /^\/admin\/(categories|brands|staff)(\/|$)|^\/admin\/products\/new(\/|$)/.test(pathname)) return fallback
  }
  if (role !== 'CUSTOMER' && /^\/(account|cart|checkout)(\/|$)/.test(pathname)) return fallback
  if (pathname === '/forbidden') return fallback
  return path
}
