import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  // DB table counts
  const [
    users, activeUsers, bannedUsers, suspendedUsers, pendingUsers,
    subscriptions, activeSubs, refundedSubs, sessions, activeSessions,
    announcements, activeAnnouncements, admins, activeAdmins,
    auditLogs, settings,
  ] = await Promise.all([
    db.user.count(),
    db.user.count({ where: { accountStatus: "active" } }),
    db.user.count({ where: { accountStatus: "banned" } }),
    db.user.count({ where: { accountStatus: "suspended" } }),
    db.user.count({ where: { accountStatus: "pending" } }),
    db.subscription.count(),
    db.subscription.count({ where: { status: "active" } }),
    db.subscription.count({ where: { status: "refunded" } }),
    db.authSession.count(),
    db.authSession.count({ where: { revoked: false } }),
    db.announcement.count(),
    db.announcement.count({ where: { active: true } }),
    db.adminUser.count(),
    db.adminUser.count({ where: { active: true } }),
    db.auditLog.count(),
    db.siteSetting.count(),
  ])

  // Feature flags
  const allSettings = await db.siteSetting.findMany()
  const settingsMap: Record<string, string> = {}
  for (const s of allSettings) settingsMap[s.key] = s.value
  const featureFlags = Object.entries(settingsMap)
    .filter(([k]) => k.startsWith("feature_"))
    .map(([key, value]) => ({
      key,
      label: key.replace("feature_", "").replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      enabled: value === "true",
    }))

  // Latest audit log timestamps per admin (for "last active")
  const recentAdmins = await db.adminUser.findMany({
    orderBy: { lastLoginAt: "desc" },
    take: 5,
    select: { id: true, name: true, email: true, role: true, lastLoginAt: true, active: true },
  })

  return NextResponse.json({
    db: {
      tables: [
        { name: "Users", total: users, breakdown: { active: activeUsers, banned: bannedUsers, suspended: suspendedUsers, pending: pendingUsers } },
        { name: "Subscriptions", total: subscriptions, breakdown: { active: activeSubs, refunded: refundedSubs } },
        { name: "Auth Sessions", total: sessions, breakdown: { active: activeSessions, revoked: sessions - activeSessions } },
        { name: "Announcements", total: announcements, breakdown: { active: activeAnnouncements } },
        { name: "Admin Users", total: admins, breakdown: { active: activeAdmins } },
        { name: "Audit Logs", total: auditLogs },
        { name: "Site Settings", total: settings },
      ],
      totalRecords: users + subscriptions + sessions + announcements + admins + auditLogs + settings,
    },
    featureFlags,
    recentAdmins,
    meta: {
      brandName: settingsMap.brand_name || "ChandraCycle",
      currency: settingsMap.currency || "INR",
      maintenanceMode: settingsMap.maintenance_mode === "true",
      newSignups: settingsMap.new_signups === "true",
      trialDays: settingsMap.trial_duration_days || "7",
      monthlyPrice: settingsMap.monthly_price_inr || "199",
      yearlyPrice: settingsMap.yearly_price_inr || "1999",
      gstPercent: settingsMap.gst_percent || "18",
    },
    timestamp: new Date().toISOString(),
  })
}
