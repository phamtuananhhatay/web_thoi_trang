import type { ProductImage, PublicProduct, PublicVariant } from '../types/catalog'

export const TRYON_MAX_BYTES = 5 * 1024 * 1024
// Match Java String.strip(), Unicode whitespace collapse and Locale.ROOT casing.
function normalizeColor(value: string | null): string {
  const source = value ?? ''
  const whitespace = (code: number) => code >= 9 && code <= 13 || code >= 28 && code <= 32 ||
    code === 5760 || code >= 8192 && code <= 8198 || code >= 8200 && code <= 8202 || [8232, 8233, 8287, 12288].includes(code)
  let start = 0, end = source.length
  while (start < end && whitespace(source.charCodeAt(start))) start++
  while (end > start && whitespace(source.charCodeAt(end - 1))) end--
  return source.slice(start, end)
    .normalize('NFC').replace(/\p{White_Space}+/gu, ' ').toLowerCase()
}

export function selectTryOnGarment(product: PublicProduct, variant: PublicVariant): ProductImage | undefined {
  const color = normalizeColor(variant.color)
  if (!color) return undefined
  const images = product.images.filter(image => image.productId === product.id)
  const exact = images.filter(image => normalizeColor(image.color) === color)
  const colors = new Set(product.variants.map(item => normalizeColor(item.color)))
  const candidates = exact.length ? exact : colors.size === 1 && colors.has(color) ? images.filter(image => image.color === null) : []
  return candidates.sort((a, b) => Number(b.isThumbnail) - Number(a.isThumbnail) || a.displayOrder - b.displayOrder || a.id - b.id)[0]
}

function dimensions(bytes: Uint8Array, mime: string): [number, number] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const text = (offset: number, length: number) => String.fromCharCode(...bytes.subarray(offset, offset + length))
  if (mime === 'image/png' && bytes.length >= 33 && bytes[0] === 137 && text(1, 7) === 'PNG\r\n\x1a\n' && text(12, 4) === 'IHDR') {
    for (let p = 8; p + 12 <= bytes.length;) {
      const size = view.getUint32(p)
      if (size > bytes.length - p - 12) break
      if (['acTL', 'fcTL', 'fdAT'].includes(text(p + 4, 4))) throw new Error('Vui lòng chọn ảnh tĩnh, không dùng ảnh động.')
      p += size + 12
    }
    return [view.getUint32(16), view.getUint32(20)]
  }
  if (mime === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216) {
    for (let p = 2; p + 3 < bytes.length;) {
      if (bytes[p++] !== 255) break
      while (bytes[p] === 255) p++
      const marker = bytes[p++]
      if (marker === 218 || marker === 217) break
      if (marker === 1 || marker >= 208 && marker <= 215) continue
      if (p + 2 > bytes.length) break
      const size = view.getUint16(p)
      if (size < 2 || size > bytes.length - p) break
      if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && size >= 8) {
        return [view.getUint16(p + 5), view.getUint16(p + 3)]
      }
      p += size
    }
  }
  if (mime === 'image/webp' && bytes.length >= 30 && text(0, 4) === 'RIFF' && text(8, 4) === 'WEBP') {
    let size: [number, number] | undefined
    for (let p = 12; p + 8 <= bytes.length;) {
      const length = view.getUint32(p + 4, true)
      if (length > bytes.length - p - 8) break
      const type = text(p, 4), q = p + 8
      if (type === 'ANIM' || type === 'ANMF' || type === 'VP8X' && (bytes[q] & 2)) throw new Error('Vui lòng chọn ảnh tĩnh, không dùng ảnh động.')
      if (type === 'VP8X' && length >= 10) size = [1 + bytes[q + 4] + (bytes[q + 5] << 8) + (bytes[q + 6] << 16), 1 + bytes[q + 7] + (bytes[q + 8] << 8) + (bytes[q + 9] << 16)]
      if (!size && type === 'VP8 ' && length >= 10 && text(q + 3, 3) === '\x9d\x01\x2a') size = [view.getUint16(q + 6, true) & 16383, view.getUint16(q + 8, true) & 16383]
      if (!size && type === 'VP8L' && length >= 5 && bytes[q] === 47) {
        const bits = view.getUint32(q + 1, true)
        size = [(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1]
      }
      p += 8 + length + (length % 2)
    }
    if (size) return size
  }
  throw new Error('Không đọc được ảnh JPEG, PNG hoặc WebP hợp lệ. Vui lòng chọn ảnh khác.')
}

export async function prepareTryOnImage(file: File): Promise<File> {
  if (!file.size || file.size > TRYON_MAX_BYTES) throw new Error('Ảnh phải có dung lượng từ 1 byte đến 5 MiB.')
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.')
  const [width, height] = dimensions(new Uint8Array(await file.arrayBuffer()), file.type)
  if (width <= 0 || height <= 0 || width > 8192 || height > 8192 || width * height > 20_000_000) throw new Error('Ảnh quá lớn: tối đa 20 triệu pixel và 8192 px mỗi cạnh.')
  let bitmap: ImageBitmap | undefined
  const canvas = document.createElement('canvas')
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
    const scale = Math.min(1, 1536 / Math.max(bitmap.width, bitmap.height))
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas unavailable')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Encode failed')), 'image/jpeg', 0.9))
    if (blob.type !== 'image/jpeg' || blob.size > TRYON_MAX_BYTES) throw new Error('Encode failed')
    return new File([blob], 'person.jpg', { type: 'image/jpeg' })
  } catch {
    throw new Error('Không xử lý được ảnh trên trình duyệt này. Vui lòng chọn ảnh JPEG/PNG/WebP khác hoặc cập nhật trình duyệt.')
  } finally {
    bitmap?.close()
    canvas.width = 0
    canvas.height = 0
  }
}
