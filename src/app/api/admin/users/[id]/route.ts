import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction, hashPassword } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const user = await db.user.findUnique({
    where: { id },
    include: {
      subscriptions: { orderBy: { createdAt: "desc" }, take: 20 },
      sessions: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  })
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
  return NextResponse.json({ user })
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  try {
    const body = await req.json()
    const allowed = ["name", "phone", "city", "country", "dateOfBirth", "height", "weight", "notes", "emailVerified", "banReason"]
    const data: Record<string, unknown> = {}
    for (const k of allowed) {
      if (k in body) data[k] = body[k]
    }
    // password reset
    if (typeof body.password === "string" && body.password.length > 0) {
      data.passwordHash = hashPassword(body.password)
    }
    const user = await db.user.update({ where: { id }, data })
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "user.update",
      targetType: "user",
      targetId: user.id,
      targetLabel: user.email,
      details: { fields: Object.keys(data) },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ user })
  } catch (e) {
    console.error("update user error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const user = await db.user.findUnique({ where: { id }, select: { email: true } })
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
  await db.user.delete({ where: { id } })
  await logAction({
    adminId: admin.id,
    adminName: admin.name,
    action: "user.delete",
    targetType: "user",
    targetId: id,
    targetLabel: user.email,
    ipAddress: req.headers.get("x-forwarded-for") || undefined,
  })
  return NextResponse.json({ ok: true })
}
