import { useState } from 'react'
import type { ProductImage as Image } from '../../types/catalog'
import { ProductImage } from '../ui/ProductImage'
import { Button } from '../ui/Button'
export function ProductGallery({ images, name }: { images: Image[]; name: string }) {
  const sorted = [...images].sort((a, b) => Number(b.isThumbnail) - Number(a.isThumbnail) || a.displayOrder - b.displayOrder || a.id - b.id)
  const [selected, setSelected] = useState<number>()
  const active = sorted.find((image) => image.id === selected) ?? sorted[0]
  return <div className="min-w-0 space-y-4">
    <ProductImage imagePath={active?.imageUrl} alt={name} />
    {sorted.length > 1 && <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" aria-label="Ảnh sản phẩm">{sorted.map((image, index) => <Button key={image.id} variant="ghost" aria-label={`Xem ảnh ${index + 1}`} aria-pressed={image.id === active?.id} className={image.id === active?.id ? 'ring-2 ring-stone-700' : ''} onClick={() => setSelected(image.id)}><ProductImage imagePath={image.imageUrl} alt={`${name}, ảnh ${index + 1}`} /></Button>)}</div>}
  </div>
}
