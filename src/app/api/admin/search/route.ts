import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const q = (searchParams.get("q") || "").trim()
  if (q.length < 2) return NextResponse.json({ results: { users: [], subscriptions: [], announcements: [] } })

  // Users: search by name, email, phone, city
  const users = await db.user.findMany({
    where: {
      OR: [
        { email: { contains: q } },
        { name: { contains: q } },
        { phone: { contains: q } },
        { city: { contains: q } },
      ],
    },
    take: 5,
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, name: true, city: true, subscriptionTier: true, accountStatus: true, lastLoginAt: true },
  })

  // Subscriptions: search by transactionId, invoiceId, or user email/name
  const subscriptions = await db.subscription.findMany({
    where: {
      OR: [
        { transactionId: { contains: q } },
        { invoiceId: { contains: q } },
        { user: { email: { contains: q } } },
        { user: { name: { contains: q } } },
      ],
    },
    take: 5,
    orderBy: { createdAt: "desc" },
    include: { user: { select: { id: true, email: true, name: true } } },
  })

  // Announcements: search by title or message
  const announcements = await db.announcement.findMany({
    where: {
      OR: [
        { title: { contains: q } },
        { message: { contains: q } },
      ],
    },
    take: 3,
    orderBy: { createdAt: "desc" },
    select: { id: true, title: true, message: true, type: true, active: true, createdAt: true },
  })

  return NextResponse.json({
    results: {
      users: users.map((u) => ({ ...u, type: "user" })),
      subscriptions: subscriptions.map((s) => ({ id: s.id, type: "subscription", transactionId: s.transactionId, invoiceId: s.invoiceId, status: s.status, plan: s.plan, total: s.total, user: s.user })),
      announcements: announcements.map((a) => ({ ...a, type: "announcement" })),
    },
    total: users.length + subscriptions.length + announcements.length,
  })
}
