import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// Get all payment configs + recent transactions + stats
export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const configs = await db.paymentConfig.findMany({ orderBy: { createdAt: "asc" } })

  // Mask secrets in response
  const maskedConfigs = configs.map((c) => ({
    ...c,
    apiSecret: c.apiSecret ? c.apiSecret.slice(0, 6) + "••••••••" + c.apiSecret.slice(-4) : null,
    webhookSecret: c.webhookSecret ? c.webhookSecret.slice(0, 4) + "••••••" : null,
  }))

  // Recent transactions
  const transactions = await db.paymentTransaction.findMany({
    orderBy: { createdAt: "desc" },
    take: 20,
  })

  // Stats
  const totalTxns = await db.paymentTransaction.count()
  const captured = await db.paymentTransaction.count({ where: { status: "captured" } })
  const failed = await db.paymentTransaction.count({ where: { status: "failed" } })
  const refunded = await db.paymentTransaction.count({ where: { status: "refunded" } })
  const revenueAgg = await db.paymentTransaction.aggregate({
    _sum: { amount: true },
    where: { status: "captured" },
  })
  const totalRevenue = (revenueAgg._sum.amount ?? 0) / 100 // convert paise to rupees

  // Active config
  const activeConfig = configs.find((c) => c.active)
  const isLive = activeConfig?.mode === "live"

  return NextResponse.json({
    configs: maskedConfigs,
    activeConfigId: activeConfig?.id || null,
    isLive,
    transactions,
    stats: {
      totalTxns,
      captured,
      failed,
      refunded,
      totalRevenue: Math.round(totalRevenue),
      successRate: totalTxns > 0 ? Math.round((captured / totalTxns) * 100) : 0,
    },
  })
}

// Create a new payment config
export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can manage payment config" }, { status: 403 })
  }

  try {
    const body = await req.json()
    const { gateway, displayName, apiKey, apiSecret, merchantId, webhookSecret, webhookUrl, paymentLinkUrl, successUrl, failureUrl, mode, currency, supportedMethods } = body

    // If this is set to active, deactivate others
    if (body.active) {
      await db.paymentConfig.updateMany({ data: { active: false } })
    }

    const config = await db.paymentConfig.create({
      data: {
        gateway: gateway || "razorpay",
        displayName: displayName || "Payment Gateway",
        apiKey: apiKey || null,
        apiSecret: apiSecret || null,
        merchantId: merchantId || null,
        webhookSecret: webhookSecret || null,
        webhookUrl: webhookUrl || null,
        paymentLinkUrl: paymentLinkUrl || null,
        successUrl: successUrl || null,
        failureUrl: failureUrl || null,
        mode: mode || "test",
        active: body.active ?? false,
        currency: currency || "INR",
        supportedMethods: supportedMethods ? JSON.stringify(supportedMethods) : null,
      },
    })

    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "payment.create", targetType: "payment",
      targetId: config.id, targetLabel: config.displayName,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ config })
  } catch (e) {
    console.error("create payment config error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
