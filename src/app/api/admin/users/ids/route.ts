import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// GET /api/admin/users/ids?search=&status=&subStatus=&tier=&provider=
// Returns all matching user IDs (for "select all matching" bulk operations)
export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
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
    select: { id: true },
    orderBy: { createdAt: "desc" },
  })

  return NextResponse.json({ ids: users.map((u) => u.id), total: users.length })
}
