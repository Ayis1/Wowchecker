import { contextBridge, ipcRenderer } from 'electron'

// Thin generic bridge; typing lives in index.d.ts / renderer api helpers.
const api = {
  invoke: (channel: string, ...args: unknown[]): Promise<unknown> =>
    ipcRenderer.invoke(channel, ...args)
}

contextBridge.exposeInMainWorld('api', api)
