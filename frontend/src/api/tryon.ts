import { api } from './client'
import { ApiError } from '../utils/api-error'
import type { ApiResponse } from '../types/api'
import type { TryOnResult } from '../types/tryon'

export async function createTryOn(person: File, productId: number, variantId: number, requestId: string, signal: AbortSignal): Promise<TryOnResult> {
  const form = new FormData()
  form.append('person', person)
  form.append('productId', String(productId))
  form.append('variantId', String(variantId))
  const response = await api.post<ApiResponse<TryOnResult>>('/tryon', form, {
    signal, timeout: 150_000, headers: { 'Idempotency-Key': requestId },
  })
  const result = response.data.data
  if (!result || result.requestId !== requestId || result.productId !== productId || result.variantId !== variantId ||
      typeof result.image !== 'string' || result.image.length > 11_184_836 ||
      !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]*={0,2}$/.test(result.image)) {
    throw new ApiError('Chưa xác nhận được ảnh kết quả. Không tự gửi lại; hãy kiểm tra yêu cầu trước lượt tiếp theo.')
  }
  return result
}
