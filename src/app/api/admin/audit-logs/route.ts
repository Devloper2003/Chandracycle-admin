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

  return NextResponse.json({
    logs,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  })
}
