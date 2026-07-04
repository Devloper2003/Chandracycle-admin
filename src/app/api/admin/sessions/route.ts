import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const page = Math.max(1, Number(searchParams.get("page") || "1"))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "20")))
  const filter = searchParams.get("filter") || "all" // all | active | revoked

  const where: Record<string, unknown> = {}
  if (filter === "active") where.revoked = false
  if (filter === "revoked") where.revoked = true

  const [total, sessions] = await Promise.all([
    db.authSession.count({ where }),
    db.authSession.findMany({
      where,
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return NextResponse.json({
    sessions,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  })
}
