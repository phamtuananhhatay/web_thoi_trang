const apiBaseUrl = (
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:8080/api/v1'
).replace(/\/+$/, '')

const resolvedApiUrl = new URL(apiBaseUrl, window.location.origin)

if (
  !['http:', 'https:'].includes(resolvedApiUrl.protocol) ||
  resolvedApiUrl.pathname !== '/api/v1' ||
  resolvedApiUrl.search ||
  resolvedApiUrl.hash ||
  resolvedApiUrl.username ||
  resolvedApiUrl.password
) {
  throw new Error('VITE_API_BASE_URL phải là URL HTTP(S) kết thúc bằng /api/v1.')
}

const assetBaseUrl = new URL(
  import.meta.env.VITE_ASSET_BASE_URL?.trim() || resolvedApiUrl.origin,
  window.location.origin,
)

if (
  !['http:', 'https:'].includes(assetBaseUrl.protocol) ||
  assetBaseUrl.pathname !== '/' ||
  assetBaseUrl.search ||
  assetBaseUrl.hash ||
  assetBaseUrl.username ||
  assetBaseUrl.password
) {
  throw new Error('VITE_ASSET_BASE_URL phải là origin HTTP(S), ví dụ http://localhost:8080.')
}

export const config = {
  apiBaseUrl,
  assetOrigin: assetBaseUrl.origin,
}
