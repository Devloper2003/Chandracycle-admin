import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
import { promises as fs } from "fs"
import path from "path"

export const dynamic = "force-dynamic"

const LOG_FILE = "/home/z/my-project/.zscripts/auto-backup.log"

export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  // Check if the auto-backup process is running by reading the log file
  let schedulerRunning = false
  let lastLogLine = null
  try {
    const logContent = await fs.readFile(LOG_FILE, "utf-8")
    const lines = logContent.trim().split("\n").filter((l) => l && !l.includes("prisma:query"))
    lastLogLine = lines[lines.length - 1] || null
    // If the log file was modified in the last 2 hours, consider the scheduler running
    const stat = await fs.stat(LOG_FILE)
    const ageMs = Date.now() - stat.mtime.getTime()
    schedulerRunning = ageMs < 2 * 60 * 60 * 1000 // 2 hours
  } catch {
    schedulerRunning = false
  }

  // Get the last auto-backup from BackupLog
  const lastAutoBackup = await db.backupLog.findFirst({
    where: { triggeredBy: "Auto-Backup Scheduler", status: "success" },
    orderBy: { createdAt: "desc" },
  })

  // Get auto-backup count
  const autoBackupCount = await db.backupLog.count({
    where: { triggeredBy: "Auto-Backup Scheduler", status: "success" },
  })

  // Count auto-backup files
  const backupDir = "/home/z/my-project/db/backups"
  let autoBackupFiles = 0
  try {
    const files = await fs.readdir(backupDir)
    autoBackupFiles = files.filter((f) => f.startsWith("auto-backup-")).length
  } catch { /* */ }

  // Calculate next backup time (last + 1 hour)
  const nextBackupAt = lastAutoBackup
    ? new Date(new Date(lastAutoBackup.createdAt).getTime() + 60 * 60 * 1000).toISOString()
    : null

  return NextResponse.json({
    schedulerRunning,
    lastLogLine,
    lastAutoBackup: lastAutoBackup ? {
      filename: lastAutoBackup.filename,
      createdAt: lastAutoBackup.createdAt.toISOString(),
      fileSize: lastAutoBackup.fileSize,
      recordCount: lastAutoBackup.recordCount,
    } : null,
    nextBackupAt,
    autoBackupCount,
    autoBackupFiles,
    interval: "1 hour",
  })
}
