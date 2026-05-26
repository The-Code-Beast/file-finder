export {}

declare global {
  interface Window {
    api: {
      listDrives: () => Promise<
        {
          mountPath: string
          osName: string
          description: string | null
          isRemovable: boolean
          isReadOnly: boolean
          volumeId: string
        }[]
      >
      startScan: (mountPath: string) => Promise<{ scanId: string }>
      stopScan: (scanId: string) => Promise<void>
      onScanEvent: (
        listener: (
          event:
            | { type: 'scan:started'; scanId: string; mountPath: string }
            | {
                type: 'scan:batch'
                scanId: string
                files: { name: string; path: string; size: number; modifiedAt: string }[]
                scannedCount: number
              }
            | { type: 'scan:done'; scanId: string; scannedCount: number; durationMs: number }
            | { type: 'scan:error'; scanId: string; message: string }
        ) => void
      ) => () => void
    }
  }
}

