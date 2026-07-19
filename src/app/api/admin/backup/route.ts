import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
import { promises as fs } from "fs"
import path from "path"

export const dynamic = "force-dynamic"

const BACKUP_DIR = "/home/z/my-project/db/backups"

async function ensureBackupDir() {
  try { await fs.mkdir(BACKUP_DIR, { recursive: true }) } catch { /* */ }
}

// Get list of backups + stats
export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  await ensureBackupDir()
  const files = await fs.readdir(BACKUP_DIR)
  const backups: Array<{ filename: string; size: number; createdAt: string }> = []
  for (const f of files) {
    if (!f.endsWith(".json")) continue  // Only JSON backups (PostgreSQL era)
    const fp = path.join(BACKUP_DIR, f)
    const stat = await fs.stat(fp)
    backups.push({ filename: f, size: stat.size, createdAt: stat.mtime.toISOString() })
  }
  backups.sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  // DB stats
  const tableCountResult = await db.$queryRawUnsafe<Array<{ count: bigint }>>("SELECT count(*) as count FROM information_schema.tables WHERE table_schema = 'public'").catch(() => [{ count: BigInt(0) }])
  const tableCount = Number(tableCountResult[0]?.count ?? 0)

  // Recent logs
  const logs = await db.backupLog.findMany({ orderBy: { createdAt: "desc" }, take: 10 })

  return NextResponse.json({
    backups,
    dbInfo: {
      path: "PostgreSQL (Neon)",
      size: 0,
      tableCount,
      lastModified: null,
    },
    logs,
  })
}

// Create a new backup (JSON export of all tables)
export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  await ensureBackupDir()
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-")
  const filename = `backup-${timestamp}.json`
  const backupPath = path.join(BACKUP_DIR, filename)

  const logEntry = await db.backupLog.create({
    data: { type: "backup", status: "in_progress", triggeredBy: admin.name, adminId: admin.id },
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
      _meta: { version: 1, createdAt: new Date().toISOString(), database: "postgresql" },
      adminUser: adminUsers, user: users, subscription: subscriptions,
      authSession: authSessions, adminSession: adminSessions,
      announcement: announcements, siteSetting: siteSettings,
      auditLog: auditLogs, campaign: campaigns, backupLog: backupLogs,
    }

    const json = JSON.stringify(backup, null, 2)
    await fs.writeFile(backupPath, json, "utf-8")
    const stat = await fs.stat(backupPath)

    const tableCount = 10
    const recordCount = adminUsers.length + users.length + subscriptions.length + authSessions.length +
      adminSessions.length + announcements.length + siteSettings.length +
      auditLogs.length + campaigns.length + backupLogs.length

    await db.backupLog.update({
      where: { id: logEntry.id },
      data: {
        status: "success", filename, fileSize: stat.size, tableCount, recordCount,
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
