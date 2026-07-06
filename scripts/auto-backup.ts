import { db } from "../src/lib/db"
import { promises as fs } from "fs"
import path from "path"

const DB_PATH = "/home/z/my-project/db/custom.db"
const BACKUP_DIR = "/home/z/my-project/db/backups"
const INTERVAL_MS = 60 * 60 * 1000 // 1 hour

async function ensureBackupDir() {
  try { await fs.mkdir(BACKUP_DIR, { recursive: true }) } catch { /* */ }
}

async function createAutoBackup() {
  await ensureBackupDir()
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const filename = `auto-backup-${timestamp}.db`
  const backupPath = path.join(BACKUP_DIR, filename)

  const logEntry = await db.backupLog.create({
    data: {
      type: "backup",
      status: "in_progress",
      triggeredBy: "Auto-Backup Scheduler",
      message: "Automatic hourly backup",
    },
  })

  try {
    // WAL checkpoint
    await db.$executeRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE)").catch(() => {})
    // Copy DB
    await fs.copyFile(DB_PATH, backupPath)
    const stat = await fs.stat(backupPath)

    // Count tables
    const tableCountResult = await db.$queryRawUnsafe<Array<{ count: bigint }>>("SELECT count(*) as count FROM sqlite_master WHERE type='table'").catch(() => [{ count: BigInt(0) }])
    const tableCount = Number(tableCountResult[0]?.count ?? 0)

    // Count records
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
        message: `Automatic hourly backup: ${filename} (${(stat.size / 1024).toFixed(1)} KB, ${recordCount} records)`,
      },
    })

    console.log(`[${new Date().toISOString()}] Auto-backup created: ${filename} (${(stat.size / 1024).toFixed(1)} KB, ${recordCount} records)`)

    // Cleanup: keep only the latest 24 auto-backups (24 hours) + all manual backups
    const files = await fs.readdir(BACKUP_DIR)
    const autoBackups = files
      .filter((f) => f.startsWith("auto-backup-"))
      .map((f) => ({ name: f, path: path.join(BACKUP_DIR, f) }))
    const autoStats = await Promise.all(autoBackups.map(async (b) => ({ ...b, mtime: (await fs.stat(b.path)).mtime })))
    autoStats.sort((a, b) => b.mtime.getTime() - a.mtime.getTime())

    // Delete auto-backups older than position 24
    for (const old of autoStats.slice(24)) {
      try {
        await fs.unlink(old.path)
        console.log(`[${new Date().toISOString()}] Cleaned up old auto-backup: ${old.name}`)
      } catch { /* */ }
    }
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : "Unknown error"
    await db.backupLog.update({
      where: { id: logEntry.id },
      data: { status: "failed", message: `Auto-backup failed: ${errMsg}` },
    })
    console.error(`[${new Date().toISOString()}] Auto-backup failed:`, errMsg)
  }
}

async function main() {
  console.log(`[${new Date().toISOString()}] Auto-backup scheduler started. Interval: ${INTERVAL_MS / 1000 / 60} minutes`)

  // Create an immediate backup on startup
  await createAutoBackup()

  // Schedule recurring backups
  setInterval(async () => {
    await createAutoBackup()
  }, INTERVAL_MS)

  // Keep the process alive
  console.log(`[${new Date().toISOString()}] Scheduler running. Next backup in 1 hour.`)
}

main()
  .catch((e) => {
    console.error("Auto-backup scheduler fatal error:", e)
    process.exit(1)
  })
