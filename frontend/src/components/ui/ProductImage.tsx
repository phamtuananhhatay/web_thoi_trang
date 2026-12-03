import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import { getImageUrl } from '../../utils/image-url'

interface ProductImageProps {
  imagePath?: string
  alt: string
}

export function ProductImage({ imagePath, alt }: ProductImageProps) {
  const source = getImageUrl(imagePath)
  const [failedSource, setFailedSource] = useState<string>()

  if (!source || source === failedSource) {
    return (
      <div className="flex aspect-[4/3] items-center justify-center gap-2 bg-stone-100 text-sm text-stone-600" role="img" aria-label={`${alt} — chưa có ảnh`}>
        <ImageOff size={20} aria-hidden="true" />
        <span>Chưa có ảnh</span>
      </div>
    )
  }

  return (
    <img
      src={source}
      alt={alt}
      className="aspect-[4/3] w-full bg-stone-100 object-cover"
      onError={() => setFailedSource(source)}
    />
  )
}
