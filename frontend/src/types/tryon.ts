/** Payload của ApiResponse<TryOnResult>; ảnh chỉ giữ trong bộ nhớ khi modal đang mở. */
export interface TryOnResult {
  requestId: string
  productId: number
  variantId: number
  image: `data:image/png;base64,${string}`
}
