import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// POST /api/admin/danger with { action: "reset_demo" | "clear_audit_logs" | "purge_revoked_sessions" | "clear_announcements", olderThanDays?: number }
export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can perform danger-zone actions" }, { status: 403 })
  }

  try {
    const { action, olderThanDays } = await req.json()
    let result: Record<string, unknown> = {}

    if (action === "reset_demo") {
      // Wipe all demo data except admin accounts, then re-seed
      await db.auditLog.deleteMany()
      await db.authSession.deleteMany()
      await db.subscription.deleteMany()
      await db.user.deleteMany()
      await db.announcement.deleteMany()
      await db.siteSetting.deleteMany()
      result = { cleared: ["auditLogs", "authSessions", "subscriptions", "users", "announcements", "siteSettings"] }
      // Re-seed by running the seed script via dynamic import is complex; instead we just report cleared.
      // The admin can run `bun run scripts/seed.ts` from the shell. We log it.
    } else if (action === "clear_audit_logs") {
      const days = Number(olderThanDays) || 0
      const cutoff = days > 0 ? new Date(Date.now() - days * 24 * 60 * 60 * 1000) : undefined
      const where = cutoff ? { createdAt: { lt: cutoff } } : {}
      const count = await db.auditLog.count({ where })
      await db.auditLog.deleteMany({ where })
      result = { deleted: count, olderThanDays: days }
    } else if (action === "purge_revoked_sessions") {
      const count = await db.authSession.count({ where: { revoked: true } })
      await db.authSession.deleteMany({ where: { revoked: true } })
      result = { deleted: count }
    } else if (action === "clear_announcements") {
      const count = await db.announcement.count({ where: { active: false } })
      await db.announcement.deleteMany({ where: { active: false } })
      result = { deleted: count }
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: `danger.${action}`,
      targetType: "system",
      details: result as Record<string, unknown>,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ ok: true, ...result })
  } catch (e) {
    console.error("danger action error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
