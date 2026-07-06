import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
import { promises as fs } from "fs"
import path from "path"

export const dynamic = "force-dynamic"

const DB_PATH = "/home/z/my-project/db/custom.db"
const BACKUP_DIR = "/home/z/my-project/db/backups"

// Download a backup file
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  // id is the filename
  const backupPath = path.join(BACKUP_DIR, id)
  try {
    const stat = await fs.stat(backupPath)
    const data = await fs.readFile(backupPath)

    // Log the download
    await db.backupLog.create({
      data: {
        type: "download",
        status: "success",
        filename: id,
        fileSize: stat.size,
        triggeredBy: admin.name,
        adminId: admin.id,
        message: `Downloaded backup: ${id}`,
      },
    })

    return new NextResponse(data, {
      headers: {
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="${id}"`,
        "Content-Length": String(stat.size),
      },
    })
  } catch {
    return NextResponse.json({ error: "Backup file not found" }, { status: 404 })
  }
}

// Restore from a backup
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can restore backups" }, { status: 403 })
  }

  const { id } = await params
  const backupPath = path.join(BACKUP_DIR, id)

  const logEntry = await db.backupLog.create({
    data: {
      type: "restore",
      status: "in_progress",
      filename: id,
      triggeredBy: admin.name,
      adminId: admin.id,
    },
  })

  try {
    // Verify backup exists
    const stat = await fs.stat(backupPath)

    // First, create a safety backup of the current DB
    const safetyName = `pre-restore-${new Date().toISOString().replace(/[:.]/g, "-")}.db`
    const safetyPath = path.join(BACKUP_DIR, safetyName)
    await fs.copyFile(DB_PATH, safetyPath)

    // Close Prisma connection is not straightforward; instead we overwrite the file
    // SQLite allows hot-swapping the file if no active connections hold locks
    // We use $disconnect to release, then copy, then the next query reconnects
    await db.$executeRawUnsafe("PRAGMA wal_checkpoint(TRUNCATE)").catch(() => {})
    await fs.copyFile(backupPath, DB_PATH)

    // Reconnect by querying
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
        fileSize: stat.size,
        tableCount,
        recordCount,
        message: `Restored from ${id}. Safety backup created: ${safetyName}`,
      },
    })

    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "backup.restore", targetType: "system",
      targetId: id, targetLabel: id,
      details: { safetyBackup: safetyName, records: recordCount },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ ok: true, safetyBackup: safetyName, recordCount, tableCount })
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : "Unknown error"
    await db.backupLog.update({
      where: { id: logEntry.id },
      data: { status: "failed", message: errMsg },
    })
    console.error("restore error", e)
    return NextResponse.json({ error: errMsg }, { status: 500 })
  }
}

// Delete a backup file
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const backupPath = path.join(BACKUP_DIR, id)

  const logEntry = await db.backupLog.create({
    data: {
      type: "delete",
      status: "in_progress",
      filename: id,
      triggeredBy: admin.name,
      adminId: admin.id,
    },
  })

  try {
    await fs.unlink(backupPath)
    await db.backupLog.update({
      where: { id: logEntry.id },
      data: { status: "success", message: `Deleted backup: ${id}` },
    })
    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "backup.delete", targetType: "system",
      targetId: id, targetLabel: id,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ ok: true })
  } catch {
    await db.backupLog.update({
      where: { id: logEntry.id },
      data: { status: "failed", message: "Failed to delete backup file" },
    })
    return NextResponse.json({ error: "Failed to delete" }, { status: 500 })
  }
}
