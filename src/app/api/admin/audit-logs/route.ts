import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const page = Math.max(1, Number(searchParams.get("page") || "1"))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "30")))
  const targetId = searchParams.get("targetId") || undefined
  const targetType = searchParams.get("targetType") || undefined
  const action = searchParams.get("action") || undefined
  const adminId = searchParams.get("adminId") || undefined
  const includeStats = searchParams.get("stats") === "true"

  const where: Record<string, unknown> = {}
  if (targetId) where.targetId = targetId
  if (targetType) where.targetType = targetType
  if (action) where.action = { contains: action }
  if (adminId) where.adminId = adminId

  const [total, logs] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  // Optional: admin activity leaderboard + action-type breakdown
  let stats: { leaderboard: Array<{ adminId: string | null; adminName: string | null; count: number; lastAction: string }>; actionTypes: Array<{ action: string; count: number }> } | undefined
  if (includeStats) {
    const allLogs = await db.auditLog.findMany({
      select: { adminId: true, adminName: true, action: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    })
    // Leaderboard by admin
    const adminMap = new Map<string, { adminId: string | null; adminName: string | null; count: number; lastAction: string }>()
    for (const l of allLogs) {
      const key = l.adminId || "system"
      const e = adminMap.get(key) || { adminId: l.adminId, adminName: l.adminName, count: 0, lastAction: l.createdAt.toISOString() }
      e.count++
      adminMap.set(key, e)
    }
    const leaderboard = Array.from(adminMap.values()).sort((a, b) => b.count - a.count)

    // Action type breakdown (top-level prefix before ".")
    const actionMap = new Map<string, number>()
    for (const l of allLogs) {
      const prefix = l.action.split(".")[0]
      actionMap.set(prefix, (actionMap.get(prefix) || 0) + 1)
    }
    const actionTypes = Array.from(actionMap.entries())
      .map(([action, count]) => ({ action, count }))
      .sort((a, b) => b.count - a.count)

    stats = { leaderboard, actionTypes }
  }

  return NextResponse.json({
    logs,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
    stats,
  })
}

