import { ipcMain } from 'electron'
import type { Result } from '@shared/types'
import { channelHandlers } from './handlers'
import { toApiError } from './api/errors'

/**
 * Register every channel handler on ipcMain, wrapped in the Result envelope so
 * the renderer gets typed, user-friendly errors instead of opaque IPC
 * exceptions. The handler map itself lives in handlers.ts and is shared with
 * the web server.
 */
export function registerIpc(): void {
  for (const [channel, { source, fn }] of Object.entries(channelHandlers)) {
    ipcMain.handle(channel, async (_event, ...args: unknown[]): Promise<Result<unknown>> => {
      try {
        return { ok: true, data: await fn(...args) }
      } catch (err) {
        return { ok: false, error: toApiError(err, source) }
      }
    })
  }
}
