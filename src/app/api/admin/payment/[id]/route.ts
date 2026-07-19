import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// Update a payment config (or activate it)
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can manage payment config" }, { status: 403 })
  }

  const { id } = await params
  try {
    const body = await req.json()
    const allowed = ["gateway", "displayName", "apiKey", "apiSecret", "merchantId", "webhookSecret", "webhookUrl", "paymentLinkUrl", "successUrl", "failureUrl", "mode", "currency", "supportedMethods", "active"]

    const data: Record<string, unknown> = {}
    for (const k of allowed) {
      if (k in body) {
        if (k === "supportedMethods" && Array.isArray(body[k])) {
          data[k] = JSON.stringify(body[k])
        } else {
          data[k] = body[k]
        }
      }
    }

    // If activating this config, deactivate all others
    if (body.active === true) {
      await db.paymentConfig.updateMany({ where: { id: { not: id } }, data: { active: false } })
    }

    // If switching to live mode, verify API keys are present
    if (body.mode === "live") {
      const existing = await db.paymentConfig.findUnique({ where: { id } })
      if (!existing?.apiKey || !existing?.apiSecret) {
        return NextResponse.json({ error: "Cannot switch to live mode without API key and secret" }, { status: 400 })
      }
    }

    const config = await db.paymentConfig.update({ where: { id }, data })

    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "payment.update", targetType: "payment",
      targetId: id, targetLabel: config.displayName,
      details: { fields: Object.keys(data) },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ config })
  } catch (e) {
    console.error("update payment config error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// Delete a payment config
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can delete payment config" }, { status: 403 })
  }

  const { id } = await params
  const config = await db.paymentConfig.findUnique({ where: { id }, select: { displayName: true, active: true } })
  if (!config) return NextResponse.json({ error: "Not found" }, { status: 404 })
  if (config.active) return NextResponse.json({ error: "Cannot delete active config. Deactivate first." }, { status: 400 })

  await db.paymentConfig.delete({ where: { id } })

  await logAction({
    adminId: admin.id, adminName: admin.name,
    action: "payment.delete", targetType: "payment",
    targetId: id, targetLabel: config.displayName,
    ipAddress: req.headers.get("x-forwarded-for") || undefined,
  })

  return NextResponse.json({ ok: true })
}
