import { useEffect, useState } from 'react'
import { Link, useOutletContext, useParams } from 'react-router'
import { getProduct } from '../api/catalog'
import type { CategoryData } from '../hooks/useCategories'
import type { PublicProduct } from '../types/catalog'
import { toApiError } from '../utils/api-error'
import { ErrorState, LoadingState } from '../components/ui/DataState'
import { ProductPurchase } from '../components/shop/ProductPurchase'

type DetailState = { status: 'loading' } | { status: 'missing' } |
  { status: 'error'; message: string } | { status: 'success'; product: PublicProduct }

function Detail({ id, catalog }: { id: number; catalog?: CategoryData }) {
  const [state, setState] = useState<DetailState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const controller = new AbortController()
    getProduct(id, controller.signal).then((product) => {
      if (!controller.signal.aborted) setState({ status: 'success', product })
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return
      const error = toApiError(failure)
      setState(error.status === 404 ? { status: 'missing' } : { status: 'error', message: error.message })
    })
    return () => controller.abort()
  }, [id, attempt])
  if (state.status === 'loading') return <LoadingState message="Đang tải chi tiết sản phẩm…" />
  if (state.status === 'missing') return <MissingProduct />
  if (state.status === 'error') return <ErrorState message={state.message} onRetry={() => { setState({ status: 'loading' }); setAttempt((value) => value + 1) }} />
  return <ProductPurchase product={state.product} catalog={catalog} refreshProduct={async () => { setAttempt((value) => value + 1) }} />
}
function MissingProduct() {
  return <div className="space-y-4"><h1 className="text-3xl">Không tìm thấy sản phẩm</h1><p>Sản phẩm không tồn tại hoặc hiện không được bán.</p><Link to="/shop" className="underline">Khám phá sản phẩm khác</Link></div>
}
export function ProductDetailPage() {
  const catalog = useOutletContext<CategoryData | undefined>()
  const { id: rawId } = useParams()
  const id = Number(rawId)
  if (!rawId || !/^\d+$/.test(rawId) || !Number.isSafeInteger(id) || id <= 0) return <MissingProduct />
  return <section className="space-y-8"><Link to="/shop" className="inline-block underline">Tất cả sản phẩm</Link><Detail key={id} id={id} catalog={catalog} /></section>
}

