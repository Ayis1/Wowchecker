import 'dotenv/config'
import { app, BrowserWindow, shell } from 'electron'
import { existsSync, renameSync } from 'fs'
import { join } from 'path'
import { initStore } from './cache/db'
import { setOcrCacheDir } from './ocr/ocr'
import { registerIpc } from './ipc'

// Dev-only: allow driving/screenshotting the app over CDP.
if (!app.isPackaged) app.commandLine.appendSwitch('remote-debugging-port', '9222')

function createWindow(): void {
  // sized for the 1.15 global CSS zoom (main.css) — the old 1480×940 now
  // shows 15% less content, so the defaults grew with it. Minimums are small
  // on purpose: below the lg breakpoint (1024 CSS ≈ 1178 physical under the
  // zoom) the renderer switches to the compact top-bar layout, so shrinking
  // the window behaves exactly like a narrow browser.
  const win = new BrowserWindow({
    width: 1700,
    height: 1060,
    minWidth: 420,
    minHeight: 620,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#09090b',
    title: 'Deplete',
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
  // deplete.info rebrand: the package name change moved userData from
  // %APPDATA%/wowchecker to %APPDATA%/deplete — carry the old DB over so
  // favorites/blacklist/reviews survive (rename incl. WAL/SHM siblings)
  const dbFile = join(app.getPath('userData'), 'deplete.db')
  const legacyDb = join(app.getPath('appData'), 'wowchecker', 'wowchecker.db')
  if (!existsSync(dbFile) && existsSync(legacyDb)) {
    for (const suffix of ['', '-wal', '-shm']) {
      if (existsSync(legacyDb + suffix)) renameSync(legacyDb + suffix, dbFile + suffix)
    }
  }
  initStore(dbFile)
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
