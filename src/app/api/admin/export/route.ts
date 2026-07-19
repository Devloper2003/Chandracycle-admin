import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


// GET /api/admin/export?type=users|subscriptions|audit-logs|sessions&search=&status=&plan=...
// Returns a CSV file with ALL matching records (not paginated)
export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const type = searchParams.get("type") || "users"

  function escape(v: unknown): string {
    const s = v === null || v === undefined ? "" : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }

  if (type === "users") {
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") || "all"
    const subStatus = searchParams.get("subStatus") || "all"
    const tier = searchParams.get("tier") || "all"
    const provider = searchParams.get("provider") || "all"

    const where: Record<string, unknown> = {}
    if (search) {
      where.OR = [
        { email: { contains: search } },
        { name: { contains: search } },
        { phone: { contains: search } },
        { city: { contains: search } },
      ]
    }
    if (status !== "all") where.accountStatus = status
    if (subStatus !== "all") where.subscriptionStatus = subStatus
    if (tier !== "all") where.subscriptionTier = tier
    if (provider !== "all") where.authProvider = provider

    const users = await db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, email: true, phone: true, city: true, country: true,
        dateOfBirth: true, authProvider: true, emailVerified: true,
        subscriptionTier: true, subscriptionStatus: true, subscriptionPlan: true,
        subscriptionStart: true, subscriptionEnd: true, trialEndDate: true,
        accountStatus: true, banReason: true, notes: true,
        lastLoginAt: true, createdAt: true,
      },
    })

    const headers = ["id", "name", "email", "phone", "city", "country", "dateOfBirth", "authProvider", "emailVerified", "subscriptionTier", "subscriptionStatus", "subscriptionPlan", "subscriptionStart", "subscriptionEnd", "trialEndDate", "accountStatus", "banReason", "notes", "lastLoginAt", "createdAt"]
    const lines = [headers.join(",")]
    for (const u of users) {
      lines.push(headers.map((h) => escape((u as Record<string, unknown>)[h])).join(","))
    }
    const csv = lines.join("\n")

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="chandracycle-users-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  }

  if (type === "subscriptions") {
    const search = searchParams.get("search") || ""
    const status = searchParams.get("status") || "all"
    const plan = searchParams.get("plan") || "all"

    const where: Record<string, unknown> = {}
    if (status !== "all") where.status = status
    if (plan !== "all") where.plan = plan
    if (search) {
      where.OR = [
        { transactionId: { contains: search } },
        { invoiceId: { contains: search } },
        { user: { email: { contains: search } } },
        { user: { name: { contains: search } } },
      ]
    }

    const subs = await db.subscription.findMany({
      where,
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: "desc" },
    })

    const headers = ["id", "userId", "userName", "userEmail", "plan", "tier", "amount", "gst", "total", "currency", "status", "startDate", "endDate", "paymentMethod", "transactionId", "invoiceId", "createdAt"]
    const lines = [headers.join(",")]
    for (const s of subs) {
      const row: Record<string, unknown> = {
        id: s.id, userId: s.userId, userName: s.user?.name, userEmail: s.user?.email,
        plan: s.plan, tier: s.tier, amount: s.amount, gst: s.gst, total: s.total,
        currency: s.currency, status: s.status, startDate: s.startDate,
        endDate: s.endDate, paymentMethod: s.paymentMethod, transactionId: s.transactionId,
        invoiceId: s.invoiceId, createdAt: s.createdAt,
      }
      lines.push(headers.map((h) => escape(row[h])).join(","))
    }
    const csv = lines.join("\n")

    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="chandracycle-subscriptions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  }

  if (type === "audit-logs") {
    const logs = await db.auditLog.findMany({
      orderBy: { createdAt: "desc" },
    })
    const headers = ["id", "adminId", "adminName", "action", "targetType", "targetId", "targetLabel", "details", "ipAddress", "createdAt"]
    const lines = [headers.join(",")]
    for (const l of logs) {
      const row: Record<string, unknown> = {
        id: l.id, adminId: l.adminId, adminName: l.adminName, action: l.action,
        targetType: l.targetType, targetId: l.targetId, targetLabel: l.targetLabel,
        details: l.details, ipAddress: l.ipAddress, createdAt: l.createdAt,
      }
      lines.push(headers.map((h) => escape(row[h])).join(","))
    }
    const csv = lines.join("\n")
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="chandracycle-audit-logs-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  }

  if (type === "sessions") {
    const filter = searchParams.get("filter") || "all"
    const where: Record<string, unknown> = {}
    if (filter === "active") where.revoked = false
    if (filter === "revoked") where.revoked = true
    const sessions = await db.authSession.findMany({
      where,
      orderBy: { createdAt: "desc" },
      include: { user: { select: { id: true, email: true, name: true } } },
    })
    const headers = ["id", "userId", "userName", "userEmail", "token", "deviceInfo", "ipAddress", "location", "createdAt", "expiresAt", "revoked", "revokedAt", "revokedReason"]
    const lines = [headers.join(",")]
    for (const s of sessions) {
      const row: Record<string, unknown> = {
        id: s.id, userId: s.userId, userName: s.user?.name, userEmail: s.user?.email,
        token: s.token, deviceInfo: s.deviceInfo, ipAddress: s.ipAddress, location: s.location,
        createdAt: s.createdAt, expiresAt: s.expiresAt, revoked: s.revoked, revokedAt: s.revokedAt, revokedReason: s.revokedReason,
      }
      lines.push(headers.map((h) => escape(row[h])).join(","))
    }
    const csv = lines.join("\n")
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="chandracycle-sessions-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    })
  }

  return NextResponse.json({ error: "Invalid export type" }, { status: 400 })
}
