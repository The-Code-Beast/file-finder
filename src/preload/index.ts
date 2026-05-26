import { contextBridge, ipcRenderer } from 'electron'

export type ScanEvent =
  | { type: 'scan:started'; scanId: string; mountPath: string }
  | { type: 'scan:batch'; scanId: string; files: { name: string; path: string; size: number; modifiedAt: string }[]; scannedCount: number }
  | { type: 'scan:done'; scanId: string; scannedCount: number; durationMs: number }
  | { type: 'scan:error'; scanId: string; message: string }

const api = {
  listDrives: () => ipcRenderer.invoke('drives:list'),
  startScan: (mountPath: string) => ipcRenderer.invoke('scan:start', mountPath),
  stopScan: (scanId: string) => ipcRenderer.invoke('scan:stop', scanId),
  onScanEvent: (listener: (event: ScanEvent) => void) => {
    const wrapped = (_: unknown, payload: ScanEvent) => listener(payload)
    ipcRenderer.on('scan:event', wrapped)
    return () => ipcRenderer.removeListener('scan:event', wrapped)
  }
}

contextBridge.exposeInMainWorld('api', api)

