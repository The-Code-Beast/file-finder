import { execFile } from 'child_process'
import { promisify } from 'util'
import drivelist from 'drivelist'
import plist from 'plist'

const execFileAsync = promisify(execFile)

export type ExternalDrive = {
  mountPath: string
  osName: string
  description: string | null
  isRemovable: boolean
  isReadOnly: boolean
  volumeId: string
}

async function getVolumeId(mountPath: string): Promise<string> {
  if (process.platform === 'darwin') {
    const { stdout } = await execFileAsync('diskutil', ['info', '-plist', mountPath], { maxBuffer: 10_000_000 })
    const parsed = plist.parse(stdout.toString()) as Record<string, unknown>
    const uuid = (parsed['VolumeUUID'] ?? parsed['DiskUUID'] ?? null) as string | null
    return uuid ?? mountPath
  }

  if (process.platform === 'win32') {
    const { stdout } = await execFileAsync('mountvol', [mountPath, '/L'], { maxBuffer: 1_000_000 })
    const volumeGuid = stdout.toString().trim()
    return volumeGuid.length > 0 ? volumeGuid : mountPath
  }

  return mountPath
}

export async function listExternalDrives(): Promise<ExternalDrive[]> {
  const drives = await drivelist.list()

  const candidates = drives
    .filter((d) => d.mountpoints.length > 0)
    .filter((d) => d.isRemovable || d.isUSB || d.isCard || d.isSCSI)
    .flatMap((d) =>
      d.mountpoints.map((m) => ({
        mountPath: m.path,
        osName: m.label || d.description || m.path,
        description: d.description ?? null,
        isRemovable: d.isRemovable,
        isReadOnly: d.isReadOnly
      }))
    )

  const withIds = await Promise.all(
    candidates.map(async (d) => ({
      ...d,
      volumeId: await getVolumeId(d.mountPath)
    }))
  )

  const unique = new Map<string, ExternalDrive>()
  for (const d of withIds) unique.set(d.mountPath, d)
  return Array.from(unique.values()).sort((a, b) => a.mountPath.localeCompare(b.mountPath))
}
