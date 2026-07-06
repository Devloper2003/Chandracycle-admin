import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// Activate / deactivate / change the subscription service for a user
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  try {
    const body = await req.json()
    // body: { action: "activate" | "deactivate" | "extend" | "change_plan", plan?, tier?, days?, reason? }
    const user = await db.user.findUnique({ where: { id } })
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })

    const now = new Date()
    const day = 24 * 60 * 60 * 1000
    const plan = body.plan === "yearly" ? "yearly" : "monthly"
    const tier = body.tier === "premium" ? "premium" : "basic"

    if (body.action === "activate") {
      const start = now
      const end = new Date(now.getTime() + (plan === "monthly" ? 30 : 365) * day)
      const baseAmount = plan === "monthly" ? 199 : 1999
      const gst = +(baseAmount * 0.18).toFixed(2)
      await db.subscription.create({
        data: {
          userId: id,
          plan,
          tier,
          amount: baseAmount,
          gst,
          total: +(baseAmount + gst).toFixed(2),
          currency: "INR",
          status: "active",
          startDate: start,
          endDate: end,
          paymentMethod: "admin_grant",
          transactionId: `ADMIN_${Date.now()}`,
          invoiceId: `ADMIN-INV-${Date.now()}`,
        },
      })
      await db.user.update({
        where: { id },
        data: {
          subscriptionTier: tier,
          subscriptionStatus: "active",
          subscriptionPlan: plan,
          subscriptionStart: start,
          subscriptionEnd: end,
        },
      })
      await logAction({
        adminId: admin.id,
        adminName: admin.name,
        action: "subscription.activate",
        targetType: "user",
        targetId: id,
        targetLabel: user.email,
        details: { plan, tier, endDate: end },
        ipAddress: req.headers.get("x-forwarded-for") || undefined,
      })
    } else if (body.action === "deactivate") {
      await db.subscription.updateMany({
        where: { userId: id, status: "active" },
        data: { status: "cancelled" },
      })
      await db.user.update({
        where: { id },
        data: {
          subscriptionStatus: "cancelled",
          subscriptionEnd: now,
        },
      })
      await logAction({
        adminId: admin.id,
        adminName: admin.name,
        action: "subscription.deactivate",
        targetType: "user",
        targetId: id,
        targetLabel: user.email,
        details: { reason: body.reason },
        ipAddress: req.headers.get("x-forwarded-for") || undefined,
      })
    } else if (body.action === "extend") {
      const days = Number(body.days) || 30
      const currentEnd = user.subscriptionEnd ?? now
      const base = currentEnd > now ? currentEnd : now
      const newEnd = new Date(base.getTime() + days * day)
      await db.user.update({
        where: { id },
        data: {
          subscriptionStatus: "active",
          subscriptionEnd: newEnd,
        },
      })
      await db.subscription.updateMany({
        where: { userId: id, status: "active" },
        data: { endDate: newEnd },
      })
      await logAction({
        adminId: admin.id,
        adminName: admin.name,
        action: "subscription.extend",
        targetType: "user",
        targetId: id,
        targetLabel: user.email,
        details: { days, newEnd },
        ipAddress: req.headers.get("x-forwarded-for") || undefined,
      })
    } else if (body.action === "change_plan") {
      const end = new Date(now.getTime() + (plan === "monthly" ? 30 : 365) * day)
      await db.user.update({
        where: { id },
        data: {
          subscriptionTier: tier,
          subscriptionPlan: plan,
          subscriptionStatus: "active",
          subscriptionStart: now,
          subscriptionEnd: end,
        },
      })
      await logAction({
        adminId: admin.id,
        adminName: admin.name,
        action: "subscription.change_plan",
        targetType: "user",
        targetId: id,
        targetLabel: user.email,
        details: { plan, tier },
        ipAddress: req.headers.get("x-forwarded-for") || undefined,
      })
    } else {
      return NextResponse.json({ error: "Invalid action" }, { status: 400 })
    }

    const updated = await db.user.findUnique({ where: { id } })
    return NextResponse.json({ user: updated })
  } catch (e) {
    console.error("subscription update error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
