import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
import { promises as fs } from "fs"
import path from "path"

export const dynamic = "force-dynamic"

const BACKUP_DIR = "/home/z/my-project/db/backups"

// Download a backup file
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const backupPath = path.join(BACKUP_DIR, id)
  try {
    const stat = await fs.stat(backupPath)
    const data = await fs.readFile(backupPath)

    await db.backupLog.create({
      data: {
        type: "download", status: "success", filename: id, fileSize: stat.size,
        triggeredBy: admin.name, adminId: admin.id,
        message: `Downloaded backup: ${id}`,
      },
    })

    return new NextResponse(data, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${id}"`,
        "Content-Length": String(stat.size),
      },
    })
  } catch {
    return NextResponse.json({ error: "Backup file not found" }, { status: 404 })
  }
}

// Restore from a JSON backup
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can restore backups" }, { status: 403 })
  }

  const { id } = await params
  const backupPath = path.join(BACKUP_DIR, id)

  const logEntry = await db.backupLog.create({
    data: { type: "restore", status: "in_progress", filename: id, triggeredBy: admin.name, adminId: admin.id },
  })

  try {
    const stat = await fs.stat(backupPath)

    // First, create a safety backup of the current state
    const safetyName = `pre-restore-${new Date().toISOString().replace(/[:.]/g, "-")}.json`
    const safetyPath = path.join(BACKUP_DIR, safetyName)
    const [
      adminUsers, users, subscriptions, authSessions, adminSessions,
      announcements, siteSettings, auditLogs, campaigns, backupLogs,
    ] = await Promise.all([
      db.adminUser.findMany(), db.user.findMany(), db.subscription.findMany(),
      db.authSession.findMany(), db.adminSession.findMany(),
      db.announcement.findMany(), db.siteSetting.findMany(),
      db.auditLog.findMany(), db.campaign.findMany(), db.backupLog.findMany(),
    ])
    const safetyData = {
      _meta: { version: 1, createdAt: new Date().toISOString(), database: "postgresql", reason: "pre-restore safety" },
      adminUser: adminUsers, user: users, subscription: subscriptions,
      authSession: authSessions, adminSession: adminSessions,
      announcement: announcements, siteSetting: siteSettings,
      auditLog: auditLogs, campaign: campaigns, backupLog: backupLogs,
    }
    await fs.writeFile(safetyPath, JSON.stringify(safetyData, null, 2), "utf-8")

    // Read the backup file
    const json = await fs.readFile(backupPath, "utf-8")
    const backup = JSON.parse(json)

    // Delete all existing data (except backupLog to keep the restore log)
    // Order matters for foreign key constraints
    await db.auditLog.deleteMany()
    await db.authSession.deleteMany()
    await db.adminSession.deleteMany()
    await db.subscription.deleteMany()
    await db.campaign.deleteMany()
    await db.user.deleteMany()
    await db.announcement.deleteMany()
    await db.siteSetting.deleteMany()
    await db.adminUser.deleteMany()

    // Restore data
    if (backup.adminUser?.length) await db.adminUser.createMany({ data: backup.adminUser })
    if (backup.siteSetting?.length) await db.siteSetting.createMany({ data: backup.siteSetting })
    if (backup.user?.length) await db.user.createMany({ data: backup.user })
    if (backup.subscription?.length) await db.subscription.createMany({ data: backup.subscription })
    if (backup.authSession?.length) await db.authSession.createMany({ data: backup.authSession })
    if (backup.adminSession?.length) await db.adminSession.createMany({ data: backup.adminSession })
    if (backup.announcement?.length) await db.announcement.createMany({ data: backup.announcement })
    if (backup.campaign?.length) await db.campaign.createMany({ data: backup.campaign })
    if (backup.auditLog?.length) await db.auditLog.createMany({ data: backup.auditLog })

    const recordCount =
      (backup.adminUser?.length || 0) + (backup.user?.length || 0) + (backup.subscription?.length || 0) +
      (backup.authSession?.length || 0) + (backup.adminSession?.length || 0) +
      (backup.announcement?.length || 0) + (backup.siteSetting?.length || 0) +
      (backup.auditLog?.length || 0) + (backup.campaign?.length || 0)

    await db.backupLog.update({
      where: { id: logEntry.id },
      data: {
        status: "success", fileSize: stat.size, tableCount: 10, recordCount,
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

    return NextResponse.json({ ok: true, safetyBackup: safetyName, recordCount, tableCount: 10 })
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
    data: { type: "delete", status: "in_progress", filename: id, triggeredBy: admin.name, adminId: admin.id },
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
