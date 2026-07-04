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
    const allowed = ["title", "message", "type", "audience", "active", "startDate", "endDate"]
    const data: Record<string, unknown> = {}
    for (const k of allowed) {
      if (k in body) {
        if (k === "startDate" || k === "endDate") {
          data[k] = body[k] ? new Date(body[k]) : null
        } else {
          data[k] = body[k]
        }
      }
    }
    const ann = await db.announcement.update({ where: { id }, data })
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "announcement.update",
      targetType: "announcement",
      targetId: id,
      targetLabel: ann.title,
      details: { fields: Object.keys(data) },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ announcement: ann })
  } catch (e) {
    console.error("update announcement error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const ann = await db.announcement.findUnique({ where: { id }, select: { title: true } })
  await db.announcement.delete({ where: { id } })
  await logAction({
    adminId: admin.id,
    adminName: admin.name,
    action: "announcement.delete",
    targetType: "announcement",
    targetId: id,
    targetLabel: ann?.title,
    ipAddress: req.headers.get("x-forwarded-for") || undefined,
  })
  return NextResponse.json({ ok: true })
}
