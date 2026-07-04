import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  // Users who logged in within the last 24 hours, sorted by most recent
  const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const recentUsers = await db.user.findMany({
    where: { lastLoginAt: { gte: twentyFourHoursAgo } },
    orderBy: { lastLoginAt: "desc" },
    take: 8,
    select: {
      id: true,
      email: true,
      name: true,
      city: true,
      authProvider: true,
      subscriptionTier: true,
      subscriptionStatus: true,
      accountStatus: true,
      lastLoginAt: true,
      createdAt: true,
    },
  })

  return NextResponse.json({ users: recentUsers, total: recentUsers.length })
}
