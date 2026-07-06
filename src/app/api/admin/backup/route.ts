import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
import { promises as fs } from "fs"
import path from "path"
import { spawn } from "child_process"

export const dynamic = "force-dynamic"

const DB_PATH = "/home/z/my-project/db/custom.db"
const BACKUP_DIR = "/home/z/my-project/db/backups"

async function ensureBackupDir() {
  try { await fs.mkdir(BACKUP_DIR, { recursive: true }) } catch { /* */ }
}

// Get list of backups + stats
export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  await ensureBackupDir()
  const files = await fs.readdir(BACKUP_DIR)
  const backups: Array<{ filename: string; size: number; createdAt: string }> = []
  for (const f of files) {
    if (!f.endsWith(".db") && !f.endsWith(".sql")) continue
    const fp = path.join(BACKUP_DIR, f)
    const stat = await fs.stat(fp)
    backups.push({ filename: f, size: stat.size, createdAt: stat.mtime.toISOString() })
  }
  backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  // DB stats
  const dbStat = await fs.stat(DB_PATH).catch(() => null)
  const tableCountResult = await db.$queryRawUnsafe<Array<{ count: bigint }>>("SELECT count(*) as count FROM sqlite_master WHERE type='table'").catch(() => [{ count: BigInt(0) }])
  const tableCount = Number(tableCountResult[0]?.count ?? 0)

  // Recent logs
  const logs = await db.backupLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 })

  return NextResponse.json({
    backups,
    dbInfo: {
      path: DB_PATH,
      size: dbStat?.size ?? 0,
      tableCount,
      lastModified: dbStat?.mtime.toISOString() ?? null,
    },
    logs,
  })
}

// Create a new backup
export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  await ensureBackupDir()
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const filename = `backup-${timestamp}.db`
  const backupPath = path.join(BACKUP_DIR, filename)

  // Create a log entry (in progress)
  const logEntry = await db.backupLog.create({
    data: {
      type: "backup",
      status: "in_progress",
      triggeredBy: admin.name,
      adminId: admin.id,
    },
  })

  try {
    // Use SQLite's .backup command via better-sqlite3 is not available,
    // so we copy the file directly (SQLite handles this safely with WAL)
    // First, checkpoint the WAL
    await db.$executeRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE)").catch(() => {})
    // Copy the DB file
    await fs.copyFile(DB_PATH, backupPath)
    const stat = await fs.stat(backupPath)

    // Count records across main tables
    const tableCountResult = await db.$queryRawUnsafe<Array<{ count: bigint }>>("SELECT count(*) as count FROM sqlite_master WHERE type='table'").catch(() => [{ count: BigInt(0) }])
    const tableCount = Number(tableCountResult[0]?.count ?? 0)
    let recordCount = 0
    try {
      const counts = await Promise.all([
        db.user.count(), db.subscription.count(), db.authSession.count(),
        db.announcement.count(), db.adminUser.count(), db.auditLog.count(),
        db.siteSetting.count(), db.adminSession.count(), db.campaign.count(), db.backupLog.count(),
      ])
      recordCount = counts.reduce((a, b) => a + b, 0)
    } catch { /* */ }

    await db.backupLog.update({
      where: { id: logEntry.id },
      data: {
        status: "success",
        filename,
        fileSize: stat.size,
        tableCount,
        recordCount,
        message: `Backup created: ${filename} (${(stat.size / 1024).toFixed(1)} KB)`,
      },
    })

    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "backup.create", targetType: "system",
      targetId: filename, targetLabel: filename,
      details: { size: stat.size, records: recordCount },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ ok: true, filename, size: stat.size, recordCount, tableCount })
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : "Unknown error"
    await db.backupLog.update({
      where: { id: logEntry.id },
      data: { status: "failed", message: errMsg },
    })
    console.error("backup error", e)
    return NextResponse.json({ error: errMsg }, { status: 500 })
  }
}
