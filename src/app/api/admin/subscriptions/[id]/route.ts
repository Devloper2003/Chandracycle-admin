import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  try {
    const body = await req.json()
    // body: { action: "activate" | "suspend" | "refund" | "cancel", reason? }
    const sub = await db.subscription.findUnique({ where: { id }, include: { user: true } })
    if (!sub) return NextResponse.json({ error: "Subscription not found" }, { status: 404 })

    const now = new Date()
    if (body.action === "activate") {
      await db.subscription.update({ where: { id }, data: { status: "active" } })
      await db.user.update({
        where: { id: sub.userId },
        data: { subscriptionStatus: "active", subscriptionTier: sub.tier, subscriptionPlan: sub.plan, subscriptionEnd: sub.endDate },
      })
    } else if (body.action === "suspend") {
      await db.subscription.update({ where: { id }, data: { status: "suspended" } })
      await db.user.update({
        where: { id: sub.userId },
        data: { subscriptionStatus: "suspended" },
      })
    } else if (body.action === "cancel") {
      await db.subscription.update({ where: { id }, data: { status: "cancelled" } })
      await db.user.update({
        where: { id: sub.userId },
        data: { subscriptionStatus: "cancelled", subscriptionEnd: now },
      })
    } else if (body.action === "refund") {
      await db.subscription.update({ where: { id }, data: { status: "refunded" } })
      await db.user.update({
        where: { id: sub.userId },
        data: { subscriptionStatus: "cancelled", subscriptionEnd: now },
      })
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: `subscription.${body.action}`,
      targetType: "subscription",
      targetId: id,
      targetLabel: sub.user?.email,
      details: { reason: body.reason, amount: sub.total },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("subscription action error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
