import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const [totalUsers, activeSubs, trialingUsers, bannedUsers, suspendedUsers, pendingUsers, totalSessions, activeAnnouncements] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { subscriptionStatus: "active" } }),
    db.user.count({ where: { subscriptionStatus: "trialing" } }),
    db.user.count({ where: { accountStatus: "banned" } }),
    db.user.count({ where: { accountStatus: "suspended" } }),
    db.user.count({ where: { accountStatus: "pending" } }),
    db.authSession.count({ where: { revoked: false } }),
    db.announcement.count({ where: { active: true } }),
  ])

  // Revenue from active + cancelled + expired subscriptions
  const revenueAgg = await db.subscription.aggregate({
    _sum: { total: true },
    where: { status: { in: ["active", "expired"] } },
  })

  // MRR = active monthly subs + (active yearly subs / 12)
  const activeMonthly = await db.subscription.aggregate({
    _sum: { total: true },
    _count: true,
    where: { status: "active", plan: "monthly" },
  })
  const activeYearly = await db.subscription.aggregate({
    _sum: { total: true },
    _count: true,
    where: { status: "active", plan: "yearly" },
  })
  const mrr = (activeMonthly._sum.total ?? 0) + (activeYearly._sum.total ?? 0) / 12

  // New users in last 30 days grouped by day
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const recentUsers = await db.user.findMany({
    where: { createdAt: { gte: thirtyDaysAgo } },
    select: { createdAt: true },
  })
  const dailyMap = new Map<string, number>()
  for (const u of recentUsers) {
    const key = u.createdAt.toISOString().slice(0, 10)
    dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1)
  }
  const userGrowth = Array.from(dailyMap.entries())
    .map(([date, count]) => ({ date, count }))
    .sort((a, b) => a.date.localeCompare(b.date))

  // Subscription distribution
  const subDistribution = [
    { name: "Active", value: await db.user.count({ where: { subscriptionStatus: "active" } }), color: "var(--chart-2)" },
    { name: "Trialing", value: await db.user.count({ where: { subscriptionStatus: "trialing" } }), color: "var(--chart-1)" },
    { name: "Expired", value: await db.user.count({ where: { subscriptionStatus: "expired" } }), color: "var(--chart-5)" },
    { name: "Cancelled", value: await db.user.count({ where: { subscriptionStatus: "cancelled" } }), color: "var(--chart-3)" },
    { name: "Suspended", value: await db.user.count({ where: { subscriptionStatus: "suspended" } }), color: "var(--chart-4)" },
    { name: "None", value: await db.user.count({ where: { subscriptionStatus: "none" } }), color: "var(--muted-foreground)" },
  ]

  // Plan distribution
  const planDistribution = [
    { name: "Monthly", value: await db.subscription.count({ where: { plan: "monthly", status: "active" } }) },
    { name: "Yearly", value: await db.subscription.count({ where: { plan: "yearly", status: "active" } }) },
  ]

  // Revenue last 6 months
  const sixMonthsAgo = new Date()
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5)
  sixMonthsAgo.setDate(1)
  sixMonthsAgo.setHours(0, 0, 0, 0)
  const recentSubs = await db.subscription.findMany({
    where: { createdAt: { gte: sixMonthsAgo }, status: { in: ["active", "expired"] } },
    select: { createdAt: true, total: true },
  })
  const monthMap = new Map<string, number>()
  for (let i = 0; i < 6; i++) {
    const d = new Date()
    d.setMonth(d.getMonth() - i)
    monthMap.set(d.toISOString().slice(0, 7), 0)
  }
  for (const s of recentSubs) {
    const key = s.createdAt.toISOString().slice(0, 7)
    monthMap.set(key, (monthMap.get(key) ?? 0) + s.total)
  }
  const revenueByMonth = Array.from(monthMap.entries())
    .map(([month, amount]) => ({ month, amount: Math.round(amount) }))
    .sort((a, b) => a.month.localeCompare(b.month))

  return NextResponse.json({
    totals: {
      totalUsers,
      activeSubs,
      trialingUsers,
      bannedUsers,
      suspendedUsers,
      pendingUsers,
      totalSessions,
      activeAnnouncements,
      totalRevenue: Math.round(revenueAgg._sum.total ?? 0),
      mrr: Math.round(mrr),
    },
    charts: {
      userGrowth,
      subDistribution,
      planDistribution,
      revenueByMonth,
    },
  })
}
