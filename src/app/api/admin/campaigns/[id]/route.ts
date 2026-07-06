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
    const allowed = ["name", "type", "title", "message", "ctaText", "ctaLink", "imageUrl", "position", "audience", "status", "startDate", "endDate", "budget", "impressions", "clicks", "conversions", "spent"]
    const data: Record<string, unknown> = {}
    for (const k of allowed) {
      if (k in body) {
        if (k === "startDate" || k === "endDate") {
          data[k] = body[k] ? new Date(body[k]) : null
        } else if (k === "budget" || k === "spent") {
          data[k] = body[k] !== null ? Number(body[k]) : null
        } else if (k === "impressions" || k === "clicks" || k === "conversions") {
          data[k] = Number(body[k])
        } else {
          data[k] = body[k]
        }
      }
    }
    const campaign = await db.campaign.update({ where: { id }, data })
    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "campaign.update", targetType: "campaign",
      targetId: id, targetLabel: campaign.name,
      details: { fields: Object.keys(data) },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ campaign })
  } catch (e) {
    console.error("update campaign error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const campaign = await db.campaign.findUnique({ where: { id }, select: { name: true } })
  if (!campaign) return NextResponse.json({ error: "Not found" }, { status: 404 })
  await db.campaign.delete({ where: { id } })
  await logAction({
    adminId: admin.id, adminName: admin.name,
    action: "campaign.delete", targetType: "campaign",
    targetId: id, targetLabel: campaign.name,
    ipAddress: req.headers.get("x-forwarded-for") || undefined,
  })
  return NextResponse.json({ ok: true })
}
