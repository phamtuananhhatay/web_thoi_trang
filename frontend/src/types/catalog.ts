export interface ProductImage {
  id: number
  productId: number
  color: string | null
  imageUrl: string
  isThumbnail: boolean
  displayOrder: number
}

export interface PublicVariant {
  id: number
  sku: string
  color: string | null
  size: string | null
  material: string | null
  effectivePrice: number
  inStock: boolean
  images: ProductImage[]
}

export interface PublicProduct {
  id: number
  name: string
  slug: string
  description: string | null
  categoryId: number
  brandId: number | null
  representativePrice: number
  variants: PublicVariant[]
  images: ProductImage[]
}

export interface ProductQuery {
  page?: number
  pageSize?: number
  keyword?: string
  categoryId?: number
  brandId?: number
  minPrice?: number
  maxPrice?: number
  color?: string
  size?: string
  sort?: 'newest' | 'price_asc' | 'price_desc'
}

export interface Category {
  id: number
  parentId: number | null
  name: string
  slug: string
  isActive: boolean
  children: Category[]
}

export interface Brand {
  id: number
  name: string
  isActive: boolean
}
