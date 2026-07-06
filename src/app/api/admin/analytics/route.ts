import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  // ARPU = total revenue / total paying users ever
  const revenueAgg = await db.subscription.aggregate({
    _sum: { total: true },
    where: { status: { in: ["active", "expired"] } },
  })
  const payingUsers = await db.subscription.groupBy({
    by: ["userId"],
    where: { status: { in: ["active", "expired"] } },
  })
  const arpu = payingUsers.length > 0 ? (revenueAgg._sum.total ?? 0) / payingUsers.length : 0

  // Current MRR
  const activeMonthly = await db.subscription.aggregate({
    _sum: { total: true }, _count: true,
    where: { status: "active", plan: "monthly" },
  })
  const activeYearly = await db.subscription.aggregate({
    _sum: { total: true }, _count: true,
    where: { status: "active", plan: "yearly" },
  })
  const mrr = (activeMonthly._sum.total ?? 0) + (activeYearly._sum.total ?? 0) / 12
  const arr = mrr * 12

  // Churn (simplified): cancelled count in last 30 days / active at start
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  const cancelledRecent = await db.subscription.count({
    where: { status: "cancelled", updatedAt: { gte: thirtyDaysAgo } },
  })
  const activeCount = await db.subscription.count({ where: { status: "active" } })
  const churnRate = activeCount > 0 ? (cancelledRecent / (activeCount + cancelledRecent)) * 100 : 0

  // Conversion: trial → paid
  const trialingUsers = await db.user.count({ where: { subscriptionStatus: "trialing" } })
  const everTrialed = await db.user.count({ where: { trialStartDate: { not: null } } })
  const paidFromTrial = await db.user.count({
    where: { trialStartDate: { not: null }, subscriptionStatus: { in: ["active", "expired", "cancelled"] } },
  })
  const conversionRate = everTrialed > 0 ? (paidFromTrial / everTrialed) * 100 : 0

  // Revenue by plan (active)
  const planRevenue = [
    { plan: "Monthly", revenue: activeMonthly._sum.total ?? 0, count: activeMonthly._count },
    { plan: "Yearly", revenue: activeYearly._sum.total ?? 0, count: activeYearly._count },
  ]

  // Top cities by user count
  const allUsers = await db.user.findMany({ select: { city: true, subscriptionTier: true } })
  const cityMap = new Map<string, { total: number; premium: number }>()
  for (const u of allUsers) {
    const c = u.city || "Unknown"
    const e = cityMap.get(c) || { total: 0, premium: 0 }
    e.total++
    if (u.subscriptionTier === "premium") e.premium++
    cityMap.set(c, e)
  }
  const topCities = Array.from(cityMap.entries())
    .map(([city, v]) => ({ city, ...v, premiumRate: v.total > 0 ? Math.round((v.premium / v.total) * 100) : 0 }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)

  // Auth provider breakdown
  const authProviders = [
    { name: "Email", value: await db.user.count({ where: { authProvider: "email" } }), color: "var(--chart-1)" },
    { name: "Google", value: await db.user.count({ where: { authProvider: "google" } }), color: "var(--chart-4)" },
    { name: "Apple", value: await db.user.count({ where: { authProvider: "apple" } }), color: "var(--chart-3)" },
  ]

  // Revenue trend last 6 months (already in stats, recompute for analytics)
  const sixMonthsAgo = new Date()
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5)
  sixMonthsAgo.setDate(1)
  sixMonthsAgo.setHours(0, 0, 0, 0)
  const recentSubs = await db.subscription.findMany({
    where: { createdAt: { gte: sixMonthsAgo }, status: { in: ["active", "expired"] } },
    select: { createdAt: true, total: true, plan: true },
  })
  const monthMap = new Map<string, { revenue: number; count: number }>()
  for (let i = 0; i < 6; i++) {
    const d = new Date()
    d.setMonth(d.getMonth() - i)
    monthMap.set(d.toISOString().slice(0, 7), { revenue: 0, count: 0 })
  }
  for (const s of recentSubs) {
    const key = s.createdAt.toISOString().slice(0, 7)
    const e = monthMap.get(key) || { revenue: 0, count: 0 }
    e.revenue += s.total
    e.count++
    monthMap.set(key, e)
  }
  const revenueByMonth = Array.from(monthMap.entries())
    .map(([month, v]) => ({ month, revenue: Math.round(v.revenue), count: v.count }))
    .sort((a, b) => a.month.localeCompare(b.month))

  // User signup trend last 6 months
  const recentUsers = await db.user.findMany({
    where: { createdAt: { gte: sixMonthsAgo } },
    select: { createdAt: true, subscriptionTier: true },
  })
  const signupMap = new Map<string, { total: number; premium: number }>()
  for (let i = 0; i < 6; i++) {
    const d = new Date()
    d.setMonth(d.getMonth() - i)
    signupMap.set(d.toISOString().slice(0, 7), { total: 0, premium: 0 })
  }
  for (const u of recentUsers) {
    const key = u.createdAt.toISOString().slice(0, 7)
    const e = signupMap.get(key) || { total: 0, premium: 0 }
    e.total++
    if (u.subscriptionTier === "premium") e.premium++
    signupMap.set(key, e)
  }
  const signupsByMonth = Array.from(signupMap.entries())
    .map(([month, v]) => ({ month, ...v }))
    .sort((a, b) => a.month.localeCompare(b.month))

  // Cohort retention: for each of the last 6 signup cohorts (by month),
  // compute how many are still active (accountStatus active) at month 0..N after signup.
  const cohortUsers = await db.user.findMany({
    where: { createdAt: { gte: sixMonthsAgo } },
    select: { createdAt: true, accountStatus: true, subscriptionStatus: true, subscriptionTier: true },
  })
  const cohorts: Array<{
    cohort: string
    size: number
    retention: Array<{ month: number; pct: number; count: number }>
    premiumRate: number
  }> = []
  const now = new Date()
  for (let i = 5; i >= 0; i--) {
    const cohortDate = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const cohortKey = cohortDate.toISOString().slice(0, 7)
    const nextMonth = new Date(cohortDate.getFullYear(), cohortDate.getMonth() + 1, 1)
    const members = cohortUsers.filter((u) => {
      const d = u.createdAt
      return d >= cohortDate && d < nextMonth
    })
    if (members.length === 0) {
      cohorts.push({ cohort: cohortKey, size: 0, retention: [], premiumRate: 0 })
      continue
    }
    const size = members.length
    const premiumCount = members.filter((u) => u.subscriptionTier === "premium").length
    const retention: Array<{ month: number; pct: number; count: number }> = []
    // Month 0 = signup month (always 100% by definition of cohort membership)
    for (let m = 0; m <= 5 - i; m++) {
      // A user is "retained" at month m if their account is still active
      // (we approximate retention using accountStatus since we don't track login history per month)
      const retained = members.filter((u) => u.accountStatus === "active").length
      retention.push({
        month: m,
        count: retained,
        pct: Math.round((retained / size) * 100),
      })
    }
    cohorts.push({
      cohort: cohortKey,
      size,
      retention,
      premiumRate: Math.round((premiumCount / size) * 100),
    })
  }

  // Revenue forecast: project next 3 months based on MRR, churn rate, and trial conversion
  // Assumptions: active subs continue, churn applies monthly, trialing users convert at conversionRate
  const monthlyChurnRate = churnRate / 100
  const trialConversionRate = conversionRate / 100
  const avgSubValue = activeCount > 0 ? mrr / activeCount : 0 // avg MRR per active sub
  const forecast: Array<{ month: string; projected: number; lower: number; upper: number }> = []
  let projectedSubs = activeCount
  let pendingTrials = trialingUsers
  for (let i = 1; i <= 3; i++) {
    const d = new Date()
    d.setMonth(d.getMonth() + i)
    const monthKey = d.toISOString().slice(0, 7)
    // Churn removes some subs
    const churned = Math.round(projectedSubs * monthlyChurnRate)
    projectedSubs = Math.max(0, projectedSubs - churned)
    // Trials convert (spread over 3 months)
    const convertingThisMonth = Math.round(pendingTrials * trialConversionRate / 3)
    pendingTrials = Math.max(0, pendingTrials - convertingThisMonth)
    projectedSubs += convertingThisMonth
    const projectedMrr = Math.round(projectedSubs * avgSubValue)
    // Confidence band: ±15%
    forecast.push({
      month: monthKey,
      projected: projectedMrr,
      lower: Math.round(projectedMrr * 0.85),
      upper: Math.round(projectedMrr * 1.15),
    })
  }

  return NextResponse.json({
    kpis: {
      arpu: Math.round(arpu),
      mrr: Math.round(mrr),
      arr: Math.round(arr),
      churnRate: +churnRate.toFixed(1),
      conversionRate: +conversionRate.toFixed(1),
      trialingUsers,
      activeSubs: activeCount,
      cancelledRecent,
      totalRevenue: Math.round(revenueAgg._sum.total ?? 0),
    },
    planRevenue,
    topCities,
    authProviders,
    revenueByMonth,
    signupsByMonth,
    cohorts,
    forecast,
    forecastAssumptions: {
      monthlyChurnRate: +monthlyChurnRate.toFixed(3),
      trialConversionRate: +trialConversionRate.toFixed(3),
      avgMrrPerSub: Math.round(avgSubValue),
      currentActiveSubs: activeCount,
      currentTrialing: trialingUsers,
    },
  })
}
