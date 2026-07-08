import type { ApiError, ApiErrorCode } from '@shared/types'

export class AppError extends Error {
  readonly code: ApiErrorCode
  readonly source: ApiError['source']

  constructor(code: ApiErrorCode, source: ApiError['source'], message: string) {
    super(message)
    this.code = code
    this.source = source
  }

  toApiError(): ApiError {
    return { code: this.code, message: this.message, source: this.source }
  }
}

export function toApiError(err: unknown, source: ApiError['source']): ApiError {
  if (err instanceof AppError) return err.toApiError()
  if (err instanceof Error) {
    const network =
      /fetch failed|ENOTFOUND|ECONNRESET|ECONNREFUSED|ETIMEDOUT|EAI_AGAIN|network/i.test(
        `${err.message} ${(err.cause as Error | undefined)?.message ?? ''}`
      )
    return {
      code: network ? 'NETWORK' : 'UNKNOWN',
      message: network
        ? 'Network error — check your internet connection and try again.'
        : err.message,
      source
    }
  }
  return { code: 'UNKNOWN', message: String(err), source }
}

/** Map an HTTP status to a typed error with a user-facing message. */
export function httpError(
  status: number,
  source: ApiError['source'],
  context: string
): AppError {
  if (status === 404) return new AppError('NOT_FOUND', source, `${context} was not found.`)
  if (status === 401 || status === 403)
    return new AppError('AUTH_FAILED', source, `Authentication with ${source} failed (${status}). Check API credentials.`)
  if (status === 429)
    return new AppError('RATE_LIMITED', source, `${source} rate limit reached — please wait a moment and retry.`)
  if (status >= 400 && status < 500)
    return new AppError('BAD_REQUEST', source, `${context}: request rejected (${status}).`)
  return new AppError('UNKNOWN', source, `${context}: ${source} returned ${status}.`)
}
