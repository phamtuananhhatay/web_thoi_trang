import type { ProductQuery } from '../types/catalog'

export type CatalogQuery = ProductQuery & { page: number; pageSize: number; sort: NonNullable<ProductQuery['sort']> }
function integer(value: string | null, min: number, max = Number.MAX_SAFE_INTEGER) {
  if (!value || !/^\d+$/.test(value)) return undefined
  const number = Number(value)
  return Number.isSafeInteger(number) && number >= min && number <= max ? number : undefined
}
function price(value: string | null) {
  if (!value || !/^\d+(\.\d{1,2})?$/.test(value)) return undefined
  const number = Number(value)
  return Number.isFinite(number) && number <= 9999999999999.99 ? number : undefined
}
export function parseCatalogQuery(params: URLSearchParams): CatalogQuery {
  const sort = params.get('sort')
  let minPrice = price(params.get('minPrice'))
  let maxPrice = price(params.get('maxPrice'))
  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    minPrice = undefined; maxPrice = undefined
  }
  return {
    keyword: params.get('keyword')?.trim() || undefined,
    categoryId: integer(params.get('categoryId'), 1),
    brandId: integer(params.get('brandId'), 1),
    minPrice, maxPrice,
    color: params.get('color')?.trim() || undefined,
    size: params.get('size')?.trim() || undefined,
    sort: sort === 'price_asc' || sort === 'price_desc' ? sort : 'newest',
    page: integer(params.get('page'), 0, 2147483647) ?? 0,
    pageSize: integer(params.get('pageSize'), 1, 50) ?? 12,
  }
}
export function catalogParams(query: CatalogQuery): URLSearchParams {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === '' || (key === 'page' && value === 0) ||
        (key === 'pageSize' && value === 12) || (key === 'sort' && value === 'newest')) continue
    params.set(key, String(value))
  }
  return params
}
