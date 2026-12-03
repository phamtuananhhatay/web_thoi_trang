export interface Staff {
  id: number
  email: string
  fullName: string
  phone: string
  role: 'STAFF'
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export interface StaffQuery {
  keyword?: string
  page?: number
  size?: number
  sortBy?: 'id' | 'createdAt' | 'fullName' | 'email'
  sortDir?: 'asc' | 'desc'
}

export interface CreateStaffRequest {
  email: string
  password: string
  fullName: string
  phone: string
}

export interface UpdateStaffStatusRequest {
  isActive: boolean
}
