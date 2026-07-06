"use client"

import * as React from "react"
import { useEffect, useState, useCallback } from "react"
import {
  Database, HardDrive, Download, Upload, Trash2, RefreshCw, Loader2,
  ShieldCheck, AlertTriangle, FileArchive, Clock, CheckCircle2, XCircle,
  Table, Layers, Server, Archive, RotateCcw, Timer, Zap,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatDateTime, timeAgo, formatNumber } from "@/lib/utils"

type Backup = {
  filename: string
  size: number
  createdAt: string
}

type DbInfo = {
  path: string
  size: number
  tableCount: number
  lastModified: string | null
}

type BackupLog = {
  id: string
  type: string
  status: string
  filename: string | null
  fileSize: number | null
  tableCount: number | null
  recordCount: number | null
  triggeredBy: string | null
  adminId: string | null
  message: string | null
  createdAt: string
}

type BackupData = {
  backups: Backup[]
  dbInfo: DbInfo
  logs: BackupLog[]
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

const logTypeMeta: Record<string, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  backup: { icon: Archive, color: "text-emerald-500", bg: "bg-emerald-500/10", label: "Backup" },
  restore: { icon: RotateCcw, color: "text-violet-500", bg: "bg-violet-500/10", label: "Restore" },
  download: { icon: Download, color: "text-sky-500", bg: "bg-sky-500/10", label: "Download" },
  delete: { icon: Trash2, color: "text-rose-500", bg: "bg-rose-500/10", label: "Delete" },
}

type AutoBackupStatus = {
  schedulerRunning: boolean
  lastLogLine: string | null
  lastAutoBackup: { filename: string; createdAt: string; fileSize: number | null; recordCount: number | null } | null
  nextBackupAt: string | null
  autoBackupCount: number
  autoBackupFiles: number
  interval: string
}

export function BackupView() {
  const [data, setData] = useState<BackupData | null>(null)
  const [autoStatus, setAutoStatus] = useState<AutoBackupStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [creating, setCreating] = useState(false)
  const [restoreTarget, setRestoreTarget] = useState<Backup | null>(null)
  const [restoreConfirm, setRestoreConfirm] = useState("")
  const [restoring, setRestoring] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Backup | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const [d, s] = await Promise.all([
        adminApi.backupList() as Promise<BackupData>,
        adminApi.backupStatus().catch(() => null) as Promise<AutoBackupStatus | null>,
      ])
      setData(d)
      setAutoStatus(s)
    } catch {
      toast.error("Failed to load backup data")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  async function createBackup() {
    setCreating(true)
    try {
      const res = await adminApi.createBackup() as { ok: boolean; filename: string; size: number; recordCount: number }
      toast.success(`Backup created: ${res.filename} (${res.recordCount} records)`)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Backup failed")
    } finally {
      setCreating(false)
    }
  }

  async function restore() {
    if (!restoreTarget || restoreConfirm !== "RESTORE") return
    setRestoring(true)
    try {
      const res = await adminApi.restoreBackup(restoreTarget.filename) as { ok: boolean; safetyBackup: string; recordCount: number }
      toast.success(`Restored from ${restoreTarget.filename}. Safety backup: ${res.safetyBackup}`)
      setRestoreTarget(null); setRestoreConfirm("")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Restore failed")
    } finally {
      setRestoring(false)
    }
  }

  async function download(b: Backup) {
    const a = document.createElement("a")
    a.href = `/api/admin/backup/${b.filename}`
    a.download = b.filename
    document.body.appendChild(a); a.click(); document.body.removeChild(a)
    toast.success(`Downloading ${b.filename}…`)
    setTimeout(load, 1500)
  }

  async function deleteBackup() {
    if (!deleteTarget) return
    try {
      await adminApi.deleteBackup(deleteTarget.filename)
      toast.success(`Deleted ${deleteTarget.filename}`)
      setDeleteTarget(null)
      load()
    } catch {
      toast.error("Failed to delete backup")
    }
  }

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  const db = data.dbInfo
  const backupCount = data.backups.length
  const totalBackupSize = data.backups.reduce((a, b) => a + b.size, 0)
  const lastBackup = data.backups[0]

  return (
    <div className="space-y-5">
      {/* DB Info banner */}
      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 to-transparent animate-fade-in-up">
        <CardContent className="p-5">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <div className="flex size-12 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Database className="size-6" />
              </div>
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  Database Connected
                  <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-pulse" />
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5 font-mono">{db.path}</p>
                <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1"><HardDrive className="size-3" /> {formatBytes(db.size)}</span>
                  <span className="flex items-center gap-1"><Table className="size-3" /> {db.tableCount} tables</span>
                  <span className="flex items-center gap-1"><Clock className="size-3" /> Modified {timeAgo(db.lastModified)}</span>
                </div>
              </div>
            </div>
            <Button onClick={createBackup} disabled={creating}>
              {creating ? <Loader2 className="size-4 animate-spin" /> : <Archive className="size-4" />}
              {creating ? "Creating…" : "Create Backup Now"}
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Auto-backup status banner */}
      {autoStatus && (
        <Card className={cn(
          "border-2 animate-fade-in-up",
          autoStatus.schedulerRunning ? "border-emerald-500/30 bg-emerald-500/[0.03]" : "border-amber-500/30 bg-amber-500/[0.03]"
        )}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="flex items-center gap-3">
                <div className={cn(
                  "relative flex size-10 items-center justify-center rounded-xl",
                  autoStatus.schedulerRunning ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"
                )}>
                  <Timer className="size-5" />
                  {autoStatus.schedulerRunning && (
                    <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-background" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    Automatic Hourly Backup
                    {autoStatus.schedulerRunning ? (
                      <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                        <span className="size-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30">
                        <span className="size-1.5 rounded-full bg-amber-500 mr-1" /> Paused
                      </Badge>
                    )}
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {autoStatus.schedulerRunning ? (
                      <>
                        Runs every {autoStatus.interval} · {autoStatus.autoBackupCount} auto-backups created · {autoStatus.autoBackupFiles} files stored
                      </>
                    ) : (
                      <>Scheduler is not running. Start it with <code className="font-mono text-[10px] bg-muted px-1 py-0.5 rounded">bun run scripts/auto-backup.ts</code></>
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-4 text-xs">
                {autoStatus.lastAutoBackup && (
                  <div className="text-right">
                    <p className="text-muted-foreground">Last auto-backup</p>
                    <p className="font-medium">{timeAgo(autoStatus.lastAutoBackup.createdAt)}</p>
                  </div>
                )}
                {autoStatus.nextBackupAt && autoStatus.schedulerRunning && (
                  <div className="text-right">
                    <p className="text-muted-foreground">Next backup</p>
                    <p className="font-medium flex items-center gap-1 justify-end">
                      <Zap className="size-3 text-amber-500" />
                      {timeAgo(autoStatus.nextBackupAt) === "never" ? "soon" : `in ${timeAgo(autoStatus.nextBackupAt).replace(" ago", "")}`}
                    </p>
                  </div>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stats cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Archive} label="Total Backups" value={formatNumber(backupCount)} accent="text-emerald-500" bg="bg-emerald-500/10" />
        <StatCard icon={HardDrive} label="Backup Storage" value={formatBytes(totalBackupSize)} accent="text-sky-500" bg="bg-sky-500/10" />
        <StatCard icon={Clock} label="Last Backup" value={lastBackup ? timeAgo(lastBackup.createdAt) : "Never"} accent="text-violet-500" bg="bg-violet-500/10" />
        <StatCard icon={Layers} label="DB Records" value="—" accent="text-amber-500" bg="bg-amber-500/10" sub={`${db.tableCount} tables`} />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Backups list */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2"><Archive className="size-4 text-primary" /> Available Backups</CardTitle>
              <CardDescription>Download, restore, or delete database snapshots</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={load} title="Refresh">
              <RefreshCw className="size-3.5" />
            </Button>
          </CardHeader>
          <CardContent>
            {data.backups.length === 0 ? (
              <div className="py-12 text-center text-muted-foreground">
                <Archive className="size-10 mx-auto opacity-30 mb-3" />
                <p className="font-medium text-foreground">No backups yet</p>
                <p className="text-sm mt-0.5">Create your first backup to protect your data.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[50vh] overflow-y-auto scrollbar-thin">
                {data.backups.map((b, i) => (
                  <div
                    key={b.filename}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border p-3 hover:bg-muted/30 transition-colors",
                      i === 0 && "border-emerald-500/30 bg-emerald-500/[0.03]"
                    )}
                  >
                    <div className="flex size-10 items-center justify-center rounded-lg bg-muted shrink-0">
                      <FileArchive className="size-5 text-muted-foreground" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium truncate font-mono">{b.filename}</p>
                        {i === 0 && <Badge variant="outline" className="text-[9px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">Latest</Badge>}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                        <span>{formatBytes(b.size)}</span>
                        <span>{formatDateTime(b.createdAt)}</span>
                        <span>{timeAgo(b.createdAt)}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => download(b)} title="Download">
                        <Download className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8 text-violet-500 hover:text-violet-600" onClick={() => { setRestoreTarget(b); setRestoreConfirm("") }} title="Restore">
                        <RotateCcw className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8 text-rose-500 hover:text-rose-600" onClick={() => setDeleteTarget(b)} title="Delete">
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activity logs */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Clock className="size-4 text-primary" /> Backup Activity</CardTitle>
            <CardDescription>Recent backup & restore operations</CardDescription>
          </CardHeader>
          <CardContent>
            {data.logs.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground">
                <Clock className="size-8 mx-auto opacity-30 mb-2" />
                <p className="text-sm">No activity yet.</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[50vh] overflow-y-auto scrollbar-thin">
                {data.logs.map((log) => {
                  const meta = logTypeMeta[log.type] || logTypeMeta.backup
                  const isError = log.status === "failed"
                  const isInProgress = log.status === "in_progress"
                  return (
                    <div key={log.id} className="flex items-start gap-2.5 rounded-lg border border-border p-2.5 hover:bg-muted/30 transition-colors">
                      <div className={cn("flex size-7 items-center justify-center rounded-lg shrink-0", meta.bg)}>
                        {isInProgress ? <Loader2 className={cn("size-3.5 animate-spin", meta.color)} /> : isError ? <XCircle className="size-3.5 text-rose-500" /> : <meta.icon className={cn("size-3.5", meta.color)} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-semibold">{meta.label}</span>
                          <Badge variant="outline" className={cn(
                            "text-[9px] capitalize py-0 px-1.5",
                            log.status === "success" ? "text-emerald-500 border-emerald-500/30" :
                            log.status === "failed" ? "text-rose-500 border-rose-500/30" :
                            "text-amber-500 border-amber-500/30"
                          )}>
                            {log.status}
                          </Badge>
                          {log.triggeredBy && <span className="text-[10px] text-muted-foreground">by {log.triggeredBy}</span>}
                        </div>
                        {log.filename && <p className="text-[10px] text-muted-foreground font-mono truncate mt-0.5">{log.filename}</p>}
                        {log.message && <p className="text-[10px] text-muted-foreground mt-0.5">{log.message}</p>}
                        {log.recordCount != null && log.recordCount > 0 && (
                          <p className="text-[10px] text-muted-foreground">{log.recordCount} records · {log.tableCount} tables</p>
                        )}
                        <p className="text-[9px] text-muted-foreground/70 mt-0.5">{timeAgo(log.createdAt)} · {formatDateTime(log.createdAt)}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Restore confirm dialog */}
      <Dialog open={!!restoreTarget} onOpenChange={(o) => !o && setRestoreTarget(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-violet-600 dark:text-violet-400">
              <RotateCcw className="size-5" /> Restore from Backup
            </DialogTitle>
            <DialogDescription>
              You are about to restore the database from <span className="font-mono font-semibold text-foreground">{restoreTarget?.filename}</span>.
              This will overwrite all current data. A safety backup of the current state will be created automatically.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 flex items-start gap-2">
              <AlertTriangle className="size-4 text-amber-500 mt-0.5 shrink-0" />
              <p className="text-xs text-muted-foreground">
                All current users, subscriptions, sessions, campaigns and settings will be replaced with the data from this backup. This action is logged and cannot be undone (except by restoring another backup).
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Type <span className="font-mono font-bold text-violet-500">RESTORE</span> to confirm</Label>
              <Input value={restoreConfirm} onChange={(e) => setRestoreConfirm(e.target.value.toUpperCase())} placeholder="RESTORE" className="font-mono" autoFocus />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRestoreTarget(null)}>Cancel</Button>
            <Button variant="default" className="bg-violet-600 hover:bg-violet-700" onClick={restore} disabled={restoreConfirm !== "RESTORE" || restoring}>
              {restoring ? <Loader2 className="size-4 animate-spin" /> : <RotateCcw className="size-4" />}
              Restore Database
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirm dialog */}
      <Dialog open={!!deleteTarget} onOpenChange={(o) => !o && setDeleteTarget(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <Trash2 className="size-5" /> Delete Backup
            </DialogTitle>
            <DialogDescription>
              Delete <span className="font-mono font-semibold text-foreground">{deleteTarget?.filename}</span>? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={deleteBackup}>
              <Trash2 className="size-4" /> Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, accent, bg, sub }: { icon: React.ElementType; label: string; value: string; accent: string; bg: string; sub?: string }) {
  return (
    <Card className="card-lift hover:shadow-md">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className={cn("flex size-7 items-center justify-center rounded-lg", bg, accent)}>
            <Icon className="size-3.5" />
          </div>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</span>
        </div>
        <p className="text-xl font-bold tabular-nums">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  )
}
