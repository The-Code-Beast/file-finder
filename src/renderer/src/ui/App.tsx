import { FormEvent, useEffect, useMemo, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { supabase, supabaseConfigError } from '@renderer/lib/supabase'

type DriveFromOs = {
  mountPath: string
  osName: string
  description: string | null
  isRemovable: boolean
  isReadOnly: boolean
  volumeId: string
}

type DriveRow = {
  id: string
  user_id: string
  volume_id: string
  os_name: string
  user_label: string
  last_seen_mount_path: string | null
  last_seen_at: string | null
}

type SearchRow = {
  id: string
  name: string
  path: string
  size: number
  drives: { user_label: string; volume_id: string }[] | null
}

function bytesToHuman(n: number): string {
  if (!Number.isFinite(n)) return ''
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = n
  let i = 0
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024
    i += 1
  }
  return `${value.toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}

function MissingConfig({ message }: { message: string }): JSX.Element {
  return (
    <div className="min-h-screen bg-base-200 flex items-center justify-center p-4">
      <div className="card w-full max-w-lg bg-base-100 shadow">
        <div className="card-body gap-4">
          <h1 className="card-title text-2xl">File Finder</h1>
          <div className="alert alert-error">
            <span>{message}</span>
          </div>
          <div className="text-sm opacity-80">
            Create a <span className="font-mono">.env</span> file in the project root (copy{' '}
            <span className="font-mono">.env.example</span>) and restart the dev server.
          </div>
        </div>
      </div>
    </div>
  )
}

function Login({
  supabase,
  onSignedIn
}: {
  supabase: SupabaseClient
  onSignedIn: (session: Session) => void
}): JSX.Element {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      const result =
        mode === 'signin'
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password })

      if (result.error) throw result.error
      if (result.data.session) onSignedIn(result.data.session)
      else setError('Check your email to confirm your account, then sign in.')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-base-200 flex items-center justify-center p-4">
      <div className="card w-full max-w-md bg-base-100 shadow">
        <div className="card-body gap-4">
          <div>
            <h1 className="card-title text-2xl">File Finder</h1>
            <div className="text-sm opacity-80">Sign in to index your drives and search them later.</div>
          </div>

          <form onSubmit={submit} className="space-y-3">
            <label className="form-control w-full">
              <div className="label">
                <span className="label-text">Email</span>
              </div>
              <input
                className="input input-bordered w-full"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                type="email"
                required
              />
            </label>
            <label className="form-control w-full">
              <div className="label">
                <span className="label-text">Password</span>
              </div>
              <input
                className="input input-bordered w-full"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                required
              />
            </label>

            {error ? (
              <div className="alert alert-error">
                <span>{error}</span>
              </div>
            ) : null}

            <button className="btn btn-primary w-full" disabled={busy}>
              {busy ? 'Working…' : mode === 'signin' ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <button
            className="btn btn-outline btn-primary btn-sm"
            onClick={() => setMode((m) => (m === 'signin' ? 'signup' : 'signin'))}
            disabled={busy}
          >
            {mode === 'signin' ? 'Need an account? Sign up' : 'Already have an account? Sign in'}
          </button>
        </div>
      </div>
    </div>
  )
}

function Main({ supabase, session }: { supabase: SupabaseClient; session: Session }): JSX.Element {
  const userId = session.user.id
  const [drivesFromOs, setDrivesFromOs] = useState<DriveFromOs[]>([])
  const [drivesFromDb, setDrivesFromDb] = useState<DriveRow[]>([])
  const [selectedVolumeId, setSelectedVolumeId] = useState<string | null>(null)
  const [labelDraft, setLabelDraft] = useState('')
  const [status, setStatus] = useState<string | null>(null)
  const [scan, setScan] = useState<{ scanId: string; scannedCount: number } | null>(null)
  const [activeScanDriveId, setActiveScanDriveId] = useState<string | null>(null)

  const selectedDriveFromOs = useMemo(
    () => drivesFromOs.find((d) => d.volumeId === selectedVolumeId) ?? null,
    [drivesFromOs, selectedVolumeId]
  )

  const selectedDriveFromDb = useMemo(
    () => drivesFromDb.find((d) => d.volume_id === selectedVolumeId) ?? null,
    [drivesFromDb, selectedVolumeId]
  )

  useEffect(() => {
    setLabelDraft(selectedDriveFromDb?.user_label ?? '')
  }, [selectedDriveFromDb?.id])

  const refreshDrives = async () => {
    setStatus('Refreshing drives…')
    const osDrives = (await window.api.listDrives()) as DriveFromOs[]
    setDrivesFromOs(osDrives)

    const { data: existing, error } = await supabase
      .from('drives')
      .select('id,user_id,volume_id,os_name,user_label,last_seen_mount_path,last_seen_at')
      .eq('user_id', userId)
      .order('user_label', { ascending: true })

    if (error) {
      setStatus(error.message)
      return
    }

    const byVolumeId = new Map<string, DriveRow>()
    for (const d of existing ?? []) byVolumeId.set(d.volume_id, d as DriveRow)

    for (const d of osDrives) {
      const found = byVolumeId.get(d.volumeId)
      if (!found) {
        const { data: inserted, error: insertError } = await supabase
          .from('drives')
          .insert({
            user_id: userId,
            volume_id: d.volumeId,
            os_name: d.osName,
            user_label: d.osName,
            last_seen_mount_path: d.mountPath,
            last_seen_at: new Date().toISOString()
          })
          .select('id,user_id,volume_id,os_name,user_label,last_seen_mount_path,last_seen_at')
          .single()
        if (insertError) {
          setStatus(insertError.message)
          return
        }
        byVolumeId.set(d.volumeId, inserted as DriveRow)
      } else {
        await supabase
          .from('drives')
          .update({
            last_seen_mount_path: d.mountPath,
            last_seen_at: new Date().toISOString()
          })
          .eq('id', found.id)
      }
    }

    const updated = Array.from(byVolumeId.values()).sort((a, b) => a.user_label.localeCompare(b.user_label))
    setDrivesFromDb(updated)
    setSelectedVolumeId((prev) => prev ?? (updated[0]?.volume_id ?? null))
    setStatus(null)
  }

  useEffect(() => {
    void refreshDrives()
  }, [])

  useEffect(() => {
    return window.api.onScanEvent(async (event) => {
      if (event.type === 'scan:started') {
        setScan({ scanId: event.scanId, scannedCount: 0 })
        setStatus(`Scanning…`)
        return
      }

      if (event.type === 'scan:batch') {
        setScan((s) => (s && s.scanId === event.scanId ? { ...s, scannedCount: event.scannedCount } : s))

        if (!activeScanDriveId) return

        const rows = event.files.map((f) => ({
          user_id: userId,
          drive_id: activeScanDriveId,
          name: f.name,
          path: f.path,
          size: f.size,
          modified_at: f.modifiedAt,
          indexed_at: new Date().toISOString()
        }))

        const { error } = await supabase.from('files').upsert(rows, { onConflict: 'drive_id,path' })
        if (error) setStatus(error.message)
        return
      }

      if (event.type === 'scan:done') {
        setScan(null)
        setActiveScanDriveId(null)
        setStatus(`Scan complete. ${event.scannedCount.toLocaleString()} files.`)
        return
      }

      if (event.type === 'scan:error') {
        setScan(null)
        setActiveScanDriveId(null)
        setStatus(event.message)
      }
    })
  }, [activeScanDriveId, userId])

  const updateLabel = async (driveId: string, userLabel: string) => {
    const { error } = await supabase.from('drives').update({ user_label: userLabel }).eq('id', driveId)
    if (error) {
      setStatus(error.message)
      return
    }
    await refreshDrives()
  }

  const startIndex = async () => {
    if (!selectedDriveFromOs || !selectedDriveFromDb) {
      setStatus('Select a connected drive first.')
      return
    }
    if (scan) return
    setStatus(null)
    setActiveScanDriveId(selectedDriveFromDb.id)
    await window.api.startScan(selectedDriveFromOs.mountPath)
  }

  const stopIndex = async () => {
    if (!scan) return
    await window.api.stopScan(scan.scanId)
    setScan(null)
    setActiveScanDriveId(null)
    setStatus('Scan stopped.')
  }

  return (
    <div className="min-h-screen bg-base-200">
      <div className="navbar bg-base-100 border-b border-base-300">
        <div className="navbar-start gap-2">
          <label htmlFor="drive-drawer" className="btn btn-outline btn-primary btn-square lg:hidden">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </label>
          <div className="font-bold">File Finder</div>
        </div>
        <div className="navbar-end">
          <button
            className="btn btn-outline btn-primary btn-sm"
            onClick={async () => {
              await supabase.auth.signOut()
            }}
          >
            Sign out
          </button>
        </div>
      </div>

      <div className="drawer lg:drawer-open">
        <input id="drive-drawer" type="checkbox" className="drawer-toggle" />
        <div className="drawer-content p-4 space-y-4">
          {selectedDriveFromDb ? (
            <div className="card bg-base-100 shadow">
              <div className="card-body gap-4">
                <div className="card-title">Selected drive</div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="form-control w-full">
                      <div className="label">
                        <span className="label-text">Drive name</span>
                      </div>
                      <input className="input input-bordered w-full" value={labelDraft} onChange={(e) => setLabelDraft(e.target.value)} />
                    </label>
                    <button
                      className="btn btn-outline btn-primary btn-sm"
                      onClick={() => updateLabel(selectedDriveFromDb.id, labelDraft)}
                      disabled={labelDraft.trim().length === 0 || labelDraft === selectedDriveFromDb.user_label}
                    >
                      Save name
                    </button>
                  </div>

                  <div className="space-y-2">
                    <div className="text-sm opacity-80">Volume ID</div>
                    <div className="font-mono text-xs break-all">{selectedDriveFromDb.volume_id}</div>
                    <div className="text-sm opacity-80 mt-3">Last seen mount</div>
                    <div className="font-mono text-xs break-all">{selectedDriveFromDb.last_seen_mount_path ?? '—'}</div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center">
                  <button className="btn btn-primary" onClick={startIndex} disabled={!selectedDriveFromOs || !!scan}>
                    Index drive
                  </button>
                  <button className="btn btn-outline btn-primary" onClick={stopIndex} disabled={!scan}>
                    Stop
                  </button>
                  {scan ? <div className="text-sm opacity-80">Indexed {scan.scannedCount.toLocaleString()}…</div> : null}
                </div>
              </div>
            </div>
          ) : (
            <div className="card bg-base-100 shadow">
              <div className="card-body">
                <div className="card-title">No drives yet</div>
                <div className="text-sm opacity-80">Connect a drive and hit Refresh.</div>
              </div>
            </div>
          )}

          <Search supabase={supabase} userId={userId} />

          {status ? (
            <div className="alert">
              <span>{status}</span>
            </div>
          ) : null}
        </div>
        <div className="drawer-side">
          <label htmlFor="drive-drawer" aria-label="close sidebar" className="drawer-overlay"></label>
          <aside className="w-80 bg-base-100 border-r border-base-300 min-h-full p-3">
            <div className="flex items-center justify-between px-1 pb-2">
              <div className="font-semibold">Drives</div>
              <button className="btn btn-outline btn-primary btn-sm" onClick={refreshDrives}>
                Refresh
              </button>
            </div>
            <div className="space-y-1">
              {drivesFromDb.map((d) => {
                const connected = drivesFromOs.some((os) => os.volumeId === d.volume_id)
                const active = selectedVolumeId === d.volume_id
                return (
                  <button
                    key={d.id}
                    className={`btn justify-start w-full ${active ? 'btn-primary text-primary-content' : 'btn-outline btn-primary'}`}
                    onClick={() => setSelectedVolumeId(d.volume_id)}
                  >
                    <div className="flex flex-col items-start w-full">
                      <div className="truncate w-full">{d.user_label}</div>
                      <div className="text-xs opacity-70">{connected ? 'Connected' : 'Not connected'}</div>
                    </div>
                  </button>
                )
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

function Search({ supabase, userId }: { supabase: SupabaseClient; userId: string }): JSX.Element {
  const [term, setTerm] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState<SearchRow[]>([])
  const canSearch = term.trim().length >= 2

  const run = async () => {
    const q = term.trim()
    if (q.length < 2) return
    setBusy(true)
    try {
      const { data, error } = await supabase
        .from('files')
        .select('id,name,path,size,drives(user_label,volume_id)')
        .eq('user_id', userId)
        .ilike('name', `%${q}%`)
        .limit(100)
      if (error) throw error
      const normalized: SearchRow[] = (data ?? []).map((r: any) => ({
        id: r.id,
        name: r.name,
        path: r.path,
        size: r.size,
        drives: Array.isArray(r.drives) ? r.drives : r.drives ? [r.drives] : null
      }))
      setResults(normalized)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card bg-base-100 shadow">
      <div className="card-body gap-4">
        <div className="card-title">Search</div>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className="input input-bordered w-full"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="filename…"
            onKeyDown={(e) => {
              if (e.key === 'Enter') void run()
            }}
          />
          <button className="btn btn-outline btn-primary sm:w-36" onClick={run} disabled={!canSearch || busy}>
            {busy ? 'Searching…' : 'Search'}
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="table table-zebra">
            <thead>
              <tr>
                <th>Name</th>
                <th>Drive</th>
                <th className="text-right">Size</th>
              </tr>
            </thead>
            <tbody>
              {results.map((r) => (
                <tr key={r.id}>
                  <td className="align-top">
                    <div className="font-medium">{r.name}</div>
                    <div className="text-xs opacity-70 break-all">{r.path}</div>
                  </td>
                  <td className="align-top">{r.drives?.[0]?.user_label ?? '—'}</td>
                  <td className="align-top text-right">{bytesToHuman(r.size)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {!busy && results.length === 0 ? <div className="text-sm opacity-70">No results yet.</div> : null}
      </div>
    </div>
  )
}

export default function App(): JSX.Element {
  const [session, setSession] = useState<Session | null>(null)

  if (supabaseConfigError || !supabase) return <MissingConfig message={supabaseConfigError ?? 'Supabase not configured'} />
  const sb = supabase

  useEffect(() => {
    void (async () => {
      const { data } = await sb.auth.getSession()
      setSession(data.session)
    })()

    const { data: sub } = sb.auth.onAuthStateChange((_event, next) => setSession(next))
    return () => sub.subscription.unsubscribe()
  }, [sb])

  if (!session) return <Login supabase={sb} onSignedIn={setSession} />
  return <Main supabase={sb} session={session} />
}
