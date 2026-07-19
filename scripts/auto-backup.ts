import { db } from "../src/lib/db"
import { promises as fs } from "fs"
import path from "path"

const BACKUP_DIR = "/home/z/my-project/db/backups"
const INTERVAL_MS = 60 * 60 * 1000 // 1 hour

async function ensureBackupDir() {
  try { await fs.mkdir(BACKUP_DIR, { recursive: true }) } catch { /* */ }
}

async function createAutoBackup() {
  await ensureBackupDir()
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const filename = `auto-backup-${timestamp}.json`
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
    // Export all tables as JSON
    const [
      adminUsers, users, subscriptions, authSessions, adminSessions,
      announcements, siteSettings, auditLogs, campaigns, backupLogs,
    ] = await Promise.all([
      db.adminUser.findMany(),
      db.user.findMany(),
      db.subscription.findMany(),
      db.authSession.findMany(),
      db.adminSession.findMany(),
      db.announcement.findMany(),
      db.siteSetting.findMany(),
      db.auditLog.findMany(),
      db.campaign.findMany(),
      db.backupLog.findMany(),
    ])

    const backup = {
      _meta: {
        version: 1,
        createdAt: new Date().toISOString(),
        database: "postgresql",
      },
      adminUser: adminUsers,
      user: users,
      subscription: subscriptions,
      authSession: authSessions,
      adminSession: adminSessions,
      announcement: announcements,
      siteSetting: siteSettings,
      auditLog: auditLogs,
      campaign: campaigns,
      backupLog: backupLogs,
    }

    const json = JSON.stringify(backup, null, 2)
    await fs.writeFile(backupPath, json, "utf-8")
    const stat = await fs.stat(backupPath)

    const tableCount = 10
    const recordCount =
      adminUsers.length + users.length + subscriptions.length + authSessions.length +
      adminSessions.length + announcements.length + siteSettings.length +
      auditLogs.length + campaigns.length + backupLogs.length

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

    // Cleanup: keep only the latest 24 auto-backups
    const files = await fs.readdir(BACKUP_DIR)
    const autoBackups = files
      .filter((f) => f.startsWith("auto-backup-"))
      .map((f) => ({ name: f, path: path.join(BACKUP_DIR, f) }))
    const autoStats = await Promise.all(autoBackups.map(async (b) => ({ ...b, mtime: (await fs.stat(b.path)).mtime })))
    autoStats.sort((a, b) => b.mtime.getTime() - a.mtime.getTime())
    for (const old of autoStats.slice(24)) {
      try { await fs.unlink(old.path); console.log(`[${new Date().toISOString()}] Cleaned up old auto-backup: ${old.name}`) } catch { /* */ }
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
  await createAutoBackup()
  setInterval(async () => { await createAutoBackup() }, INTERVAL_MS)
  console.log(`[${new Date().toISOString()}] Scheduler running. Next backup in 1 hour.`)
}

main().catch((e) => { console.error("Auto-backup scheduler fatal error:", e); process.exit(1) })
