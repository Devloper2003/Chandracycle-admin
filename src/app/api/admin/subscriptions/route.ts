import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const search = searchParams.get("search") || ""
  const status = searchParams.get("status") || "all"
  const plan = searchParams.get("plan") || "all"
  const page = Math.max(1, Number(searchParams.get("page") || "1"))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "20")))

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

  const [total, items] = await Promise.all([
    db.subscription.count({ where }),
    db.subscription.findMany({
      where,
      include: { user: { select: { id: true, email: true, name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
  ])

  return NextResponse.json({
    subscriptions: items,
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  })
}
