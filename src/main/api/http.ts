import type { ApiError } from '@shared/types'
import { AppError, httpError } from './errors'

export async function fetchJson<T>(
  url: string,
  source: ApiError['source'],
  context: string,
  init?: RequestInit
): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, init)
  } catch (err) {
    throw new AppError(
      'NETWORK',
      source,
      `Could not reach ${source} — check your internet connection. (${(err as Error).message})`
    )
  }
  if (!res.ok) throw httpError(res.status, source, context)
  return (await res.json()) as T
}

/** Client-credentials OAuth token that refreshes itself before expiry. */
export class OAuthToken {
  private token: string | null = null
  private expiresAt = 0

  constructor(
    private tokenUrl: string,
    private clientId: string,
    private clientSecret: string,
    private source: ApiError['source']
  ) {}

  async get(): Promise<string> {
    if (this.token && Date.now() < this.expiresAt - 60_000) return this.token
    const body = new URLSearchParams({ grant_type: 'client_credentials' })
    const auth = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64')
    const data = await fetchJson<{ access_token: string; expires_in: number }>(
      this.tokenUrl,
      this.source,
      'OAuth token request',
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded'
        },
        body
      }
    )
    this.token = data.access_token
    this.expiresAt = Date.now() + data.expires_in * 1000
    return this.token
  }

  /** Drop the cached token (e.g. after a 401) so the next call re-authenticates. */
  invalidate(): void {
    this.token = null
    this.expiresAt = 0
  }
}
