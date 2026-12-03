import { config } from './config'

export function getImageUrl(imagePath: string | null | undefined): string | undefined {
  if (!imagePath?.trim()) return undefined

  try {
    const url = new URL(imagePath.trim(), `${config.assetOrigin}/`)
    if (!['http:', 'https:'].includes(url.protocol)) return undefined
    return url.href
  } catch {
    return undefined
  }
}
