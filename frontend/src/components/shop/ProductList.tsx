import { useEffect, useState } from 'react'
import { getProducts } from '../../api/catalog'
import type { PublicProduct } from '../../types/catalog'
import { toApiError } from '../../utils/api-error'
import { LoadingState, EmptyState, ErrorState } from '../ui/DataState'
import { Pagination } from '../ui/Pagination'
import { ProductCard } from './ProductCard'

type ProductState = { status: 'loading' } | { status: 'error'; message: string } |
  { status: 'success'; items: PublicProduct[]; totalPages: number }

export function ProductList({ keyword, categoryId, pageSize = 6, showPagination = false }: {
  keyword?: string; categoryId?: number; pageSize?: number; showPagination?: boolean
}) {
  const [page, setPage] = useState(0)
  const [state, setState] = useState<ProductState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getProducts({ keyword, categoryId, page, pageSize, sort: 'newest' }, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return
        // Dữ liệu có thể giảm số trang khi người khác ẩn hoặc xóa sản phẩm.
        if (showPagination && page > 0 && page >= result.totalPages) {
          setPage(Math.max(0, result.totalPages - 1))
          return
        }
        setState({ status: 'success', items: result.items, totalPages: result.totalPages })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setState({ status: 'error', message: toApiError(error).message })
      })
    return () => controller.abort()
  }, [keyword, categoryId, page, pageSize, showPagination, attempt])

  function reload() {
    setState({ status: 'loading' })
    setAttempt((value) => value + 1)
  }
  function changePage(next: number) {
    setState({ status: 'loading' })
    setPage(next)
  }

  return (
    <div className="space-y-8">
      {state.status === 'loading' && <LoadingState message="Đang tải sản phẩm…" />}
      {state.status === 'error' && <ErrorState message={state.message} onRetry={reload} />}
      {state.status === 'success' && state.items.length === 0 && <EmptyState message="Chưa có sản phẩm phù hợp." />}
      {state.status === 'success' && <>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{state.items.map((product) => <ProductCard key={product.id} product={product} />)}</div>
        {showPagination && <Pagination page={page} totalPages={state.totalPages} onPageChange={changePage} />}
      </>}
    </div>
  )
}
