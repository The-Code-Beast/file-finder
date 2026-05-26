import { BrowserWindow, app, ipcMain } from 'electron'
import { existsSync } from 'fs'
import { join } from 'path'
import { listExternalDrives } from './storage/drives'
import { ScanManager } from './storage/scan-manager'

let mainWindow: BrowserWindow | null = null
const scanManager = new ScanManager()

function createWindow(): void {
  const preloadMjs = join(__dirname, '../preload/index.mjs')
  const preloadJs = join(__dirname, '../preload/index.js')

  mainWindow = new BrowserWindow({
    width: 1100,
    height: 720,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: existsSync(preloadMjs) ? preloadMjs : preloadJs,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  if (process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  ipcMain.handle('drives:list', async () => {
    return await listExternalDrives()
  })

  ipcMain.handle('scan:start', async (_, mountPath: string) => {
    if (!mainWindow) {
      throw new Error('Main window not ready')
    }
    return await scanManager.startScan(mountPath, (payload) => {
      mainWindow?.webContents.send('scan:event', payload)
    })
  })

  ipcMain.handle('scan:stop', async (_, scanId: string) => {
    scanManager.stopScan(scanId)
  })

  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
