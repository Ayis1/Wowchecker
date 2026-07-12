import 'dotenv/config'
import { app, BrowserWindow, shell } from 'electron'
import { join } from 'path'
import { initStore } from './cache/db'
import { setOcrCacheDir } from './ocr/ocr'
import { registerIpc } from './ipc'

// Dev-only: allow driving/screenshotting the app over CDP.
if (!app.isPackaged) app.commandLine.appendSwitch('remote-debugging-port', '9222')

function createWindow(): void {
  // sized for the 1.15 global CSS zoom (main.css) — the old 1480×940 now
  // shows 15% less content, so the defaults grew with it
  const win = new BrowserWindow({
    width: 1700,
    height: 1060,
    minWidth: 1265,
    minHeight: 800,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#09090b',
    title: 'Wowchecker',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  win.on('ready-to-show', () => win.show())

  // External links open in the default browser, never inside the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url)
    return { action: 'deny' }
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    win.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    win.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  initStore(join(app.getPath('userData'), 'wowchecker.db'))
  setOcrCacheDir(app.getPath('userData'))
  registerIpc()
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
