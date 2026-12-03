import { createContext } from 'react'
import type { LoginRequest, UserResponse, UpdateProfileRequest } from '../types/auth'

export type AuthState =
  | { status: 'guest'; user: null; message?: string }
  | { status: 'checking'; user: null }
  | { status: 'error'; user: null; message: string }
  | { status: 'authenticated'; user: UserResponse }

export interface AuthContextValue {
  state: AuthState
  login: (request: LoginRequest) => Promise<UserResponse>
  logout: () => void
  retrySession: () => Promise<void>
  saveProfile: (request: UpdateProfileRequest, signal?: AbortSignal) => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined)
