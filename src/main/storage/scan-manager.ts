import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import { join } from 'path'

export type FileRecord = {
  name: string
  path: string
  size: number
  modifiedAt: string
}

export type ScanEvent =
  | { type: 'scan:started'; scanId: string; mountPath: string }
  | { type: 'scan:batch'; scanId: string; files: FileRecord[]; scannedCount: number }
  | { type: 'scan:done'; scanId: string; scannedCount: number; durationMs: number }
  | { type: 'scan:error'; scanId: string; message: string }

type ScanState = {
  abort: AbortController
}

async function* walkFiles(root: string, abortSignal: AbortSignal): AsyncGenerator<FileRecord, void, void> {
  const queue: string[] = [root]

  while (queue.length > 0) {
    if (abortSignal.aborted) return

    const current = queue.shift() as string
    let entries: import('fs').Dirent[]
    try {
      entries = await fs.readdir(current, { withFileTypes: true })
    } catch {
      continue
    }

    for (const entry of entries) {
      if (abortSignal.aborted) return

      const fullPath = join(current, entry.name)

      if (entry.isDirectory()) {
        queue.push(fullPath)
        continue
      }

      if (!entry.isFile()) continue

      try {
        const stat = await fs.stat(fullPath)
        yield {
          name: entry.name,
          path: fullPath,
          size: stat.size,
          modifiedAt: stat.mtime.toISOString()
        }
      } catch {
        continue
      }
    }
  }
}

export class ScanManager {
  private scans = new Map<string, ScanState>()

  stopScan(scanId: string): void {
    const state = this.scans.get(scanId)
    if (!state) return
    state.abort.abort()
    this.scans.delete(scanId)
  }

  async startScan(mountPath: string, emit: (event: ScanEvent) => void): Promise<{ scanId: string }> {
    const scanId = randomUUID()
    const abort = new AbortController()
    this.scans.set(scanId, { abort })

    const startedAt = Date.now()
    emit({ type: 'scan:started', scanId, mountPath })

    void (async () => {
      let scannedCount = 0
      let batch: FileRecord[] = []
      const flushBatch = (): void => {
        if (batch.length === 0) return
        emit({ type: 'scan:batch', scanId, files: batch, scannedCount })
        batch = []
      }

      try {
        for await (const file of walkFiles(mountPath, abort.signal)) {
          scannedCount += 1
          batch.push(file)
          if (batch.length >= 500) flushBatch()
        }
        flushBatch()
        emit({ type: 'scan:done', scanId, scannedCount, durationMs: Date.now() - startedAt })
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err)
        emit({ type: 'scan:error', scanId, message })
      } finally {
        this.scans.delete(scanId)
      }
    })()

    return { scanId }
  }
}
