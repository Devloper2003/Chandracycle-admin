import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// Revoke a session
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  try {
    const body = await req.json().catch(() => ({}))
    const session = await db.authSession.update({
      where: { id },
      data: { revoked: true, revokedAt: new Date(), revokedReason: body.reason || "Revoked by admin" },
      include: { user: { select: { email: true } } },
    })
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "session.revoke",
      targetType: "session",
      targetId: id,
      targetLabel: session.user?.email,
      details: { reason: body.reason },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("revoke session error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  await db.authSession.delete({ where: { id } })
  await logAction({
    adminId: admin.id,
    adminName: admin.name,
    action: "session.delete",
    targetType: "session",
    targetId: id,
    ipAddress: req.headers.get("x-forwarded-for") || undefined,
  })
  return NextResponse.json({ ok: true })
}
