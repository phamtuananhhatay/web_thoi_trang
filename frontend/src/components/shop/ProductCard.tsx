import type { PublicProduct } from '../../types/catalog'
import { Link } from 'react-router'
import { ProductImage } from '../ui/ProductImage'

const currency = new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' })

export function ProductCard({ product }: { product: PublicProduct }) {
  const image = product.images.find((item) => item.isThumbnail) ?? product.images[0]
  return (
    <article className="min-w-0 border border-stone-200 bg-white">
      <Link to={`/products/${product.id}`} aria-label={`Xem ${product.name}`} className="block"><ProductImage imagePath={image?.imageUrl} alt={product.name} /></Link>
      <div className="space-y-2 p-5">
        <h3 className="break-words text-lg font-medium"><Link to={`/products/${product.id}`} className="hover:underline">{product.name}</Link></h3>
        <p>{currency.format(product.representativePrice)}</p>
      </div>
    </article>
  )
}
