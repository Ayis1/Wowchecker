export {}

declare global {
  interface Window {
    /** Electron preload bridge; absent in the web deployment (HTTP adapter used instead). */
    api?: {
      invoke: (channel: string, ...args: unknown[]) => Promise<unknown>
    }
  }
}
