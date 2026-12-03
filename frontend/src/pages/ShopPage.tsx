import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import { getBrands, getProducts } from '../api/catalog'
import type { Brand, Category, PublicProduct } from '../types/catalog'
import type { PagedResponse } from '../types/api'
import type { CategoryData } from '../hooks/useCategories'
import { catalogParams, parseCatalogQuery } from '../utils/catalog-query'
import type { CatalogQuery } from '../utils/catalog-query'
import { toApiError } from '../utils/api-error'
import { ProductCard } from '../components/shop/ProductCard'
import { Input } from '../components/ui/Input'
import { Button } from '../components/ui/Button'
import { Pagination } from '../components/ui/Pagination'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/DataState'

function options(categories: Category[], prefix = ''): { id: number; name: string }[] {
  return categories.filter((c) => c.isActive).flatMap((c) => [{ id: c.id, name: prefix + c.name }, ...options(c.children, prefix + '— ')])
}
function Filters({ query, onApply }: { query: CatalogQuery; onApply: (query: CatalogQuery) => void }) {
  const catalog = useOutletContext<CategoryData>()
  const [brands, setBrands] = useState<Brand[]>([])
  const [brandError, setBrandError] = useState('')
  const [loading, setLoading] = useState(true)
  const [attempt, setAttempt] = useState(0)
  const [error, setError] = useState('')
  const [categoryId, setCategoryId] = useState(String(query.categoryId ?? ''))
  const [brandId, setBrandId] = useState(String(query.brandId ?? ''))
  useEffect(() => {
    const controller = new AbortController()
    getBrands(controller.signal).then((items) => {
      if (!controller.signal.aborted) { setBrands(items.filter((item) => item.isActive)); setLoading(false) }
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) { setBrandError(toApiError(failure).message); setLoading(false) }
    })
    return () => controller.abort()
  }, [attempt])
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const min = String(form.get('minPrice') ?? '').trim()
    const max = String(form.get('maxPrice') ?? '').trim()
    if ((min && !/^\d+(\.\d{1,2})?$/.test(min)) || (max && !/^\d+(\.\d{1,2})?$/.test(max)) || (min && max && Number(min) > Number(max))) {
      setError('Giá phải không âm, tối đa hai chữ số thập phân; giá thấp nhất không được lớn hơn giá cao nhất.')
      return
    }
    const params = catalogParams(query)
    for (const name of ['keyword', 'categoryId', 'brandId', 'minPrice', 'maxPrice', 'color', 'size']) {
      const value = String(form.get(name) ?? '').trim()
      if (value) params.set(name, value)
      else params.delete(name)
    }
    params.delete('page')
    setError('')
    onApply(parseCatalogQuery(params))
  }
  const categories = options(catalog.categories)
  return <form onSubmit={submit} className="space-y-5 border border-stone-200 bg-white p-5" aria-label="Bộ lọc sản phẩm">
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
      <Input label="Từ khóa" name="keyword" defaultValue={query.keyword} />
      <label className="block font-medium">Danh mục<select name="categoryId" className="input mt-2" value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
        <option value="">Tất cả danh mục</option>
        {query.categoryId && !categories.some((c) => c.id === query.categoryId) && <option value={query.categoryId}>Danh mục #{query.categoryId}</option>}
        {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select></label>
      <label className="block font-medium">Thương hiệu<select name="brandId" className="input mt-2" value={brandId} onChange={(event) => setBrandId(event.target.value)}>
        <option value="">Tất cả thương hiệu</option>
        {query.brandId && !brands.some((b) => b.id === query.brandId) && <option value={query.brandId}>Thương hiệu #{query.brandId}</option>}
        {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
      </select></label>
      <Input label="Màu" name="color" defaultValue={query.color} />
      <Input label="Size" name="size" defaultValue={query.size} />
      <Input label="Giá thấp nhất (đ)" name="minPrice" type="number" min="0" max="9999999999999.99" step="0.01" defaultValue={query.minPrice} />
      <Input label="Giá cao nhất (đ)" name="maxPrice" type="number" min="0" max="9999999999999.99" step="0.01" defaultValue={query.maxPrice} />
    </div>
    {catalog.loading && <p role="status">Đang tải danh mục…</p>}
    {catalog.error && <ErrorState message={catalog.error} onRetry={catalog.retry} />}
    {loading && <p role="status">Đang tải thương hiệu…</p>}
    {brandError && <ErrorState message={brandError} onRetry={() => { setBrandError(''); setLoading(true); setAttempt((v) => v + 1) }} />}
    {error && <p role="alert" className="text-red-800">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button type="submit">Áp dụng</Button><Button variant="secondary" onClick={(event) => { event.currentTarget.form?.reset(); setError(''); setCategoryId(''); setBrandId(''); onApply({ page: 0, pageSize: query.pageSize, sort: 'newest' }) }}>Xóa bộ lọc</Button></div>
  </form>
}
type ResultsState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'success'; data: PagedResponse<PublicProduct> }
function Results({ queryString, onPage }: { queryString: string; onPage: (page: number, replace?: boolean) => void }) {
  const [state, setState] = useState<ResultsState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const query = parseCatalogQuery(new URLSearchParams(queryString))
  useEffect(() => {
    const controller = new AbortController()
    const current = parseCatalogQuery(new URLSearchParams(queryString))
    getProducts(current, controller.signal).then((data) => {
      if (controller.signal.aborted) return
      setState({ status: 'success', data })
    }).catch((failure: unknown) => {
      if (!controller.signal.aborted) setState({ status: 'error', message: toApiError(failure).message })
    })
    return () => controller.abort()
  }, [queryString, attempt])
  useEffect(() => {
    if (state.status === 'success' && query.page > 0 && query.page >= state.data.totalPages) onPage(Math.max(0, state.data.totalPages - 1), true)
  }, [state, query.page, onPage])
  if (state.status === 'loading' || (state.status === 'success' && query.page > 0 && query.page >= state.data.totalPages)) return <LoadingState message="Đang tải sản phẩm…" />
  if (state.status === 'error') return <ErrorState message={state.message} onRetry={() => { setState({ status: 'loading' }); setAttempt((v) => v + 1) }} />
  return <div className="space-y-6">
    <p role="status">{state.data.totalElements} sản phẩm phù hợp</p>
    {state.data.items.length === 0 ? <EmptyState message="Chưa có sản phẩm phù hợp. Hãy thử thay đổi bộ lọc." /> : <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{state.data.items.map((product) => <ProductCard key={product.id} product={product} />)}</div>}
    <Pagination page={query.page} totalPages={state.data.totalPages} onPageChange={onPage} />
  </div>
}
export function ShopPage() {
  const [params, setParams] = useSearchParams()
  const query = parseCatalogQuery(params)
  const canonical = catalogParams(query).toString()
  useEffect(() => {
    if (params.toString() !== canonical) setParams(canonical, { replace: true })
  }, [params, canonical, setParams])
  return <section className="space-y-8">
    <h1 className="font-brand text-4xl sm:text-5xl">Khám phá sản phẩm</h1>
    <Filters key={`filters:${canonical}`} query={query} onApply={(next) => setParams(catalogParams(next))} />
    <label className="block max-w-xs font-medium">Sắp xếp<select className="input mt-2" value={query.sort} onChange={(event) => setParams(catalogParams({ ...query, page: 0, sort: event.target.value as CatalogQuery['sort'] }))}>
      <option value="newest">Mới nhất</option><option value="price_asc">Giá tăng dần</option><option value="price_desc">Giá giảm dần</option>
    </select></label>
    <Results key={`results:${canonical}`} queryString={canonical} onPage={(page, replace = false) => setParams(catalogParams({ ...query, page }), { replace })} />
  </section>
}
