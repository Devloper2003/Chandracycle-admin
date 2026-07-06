import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// Toggle the flagged (star) status of a user
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  try {
    const body = await req.json().catch(() => ({}))
    const flagged = Boolean(body.flagged)
    const user = await db.user.update({
      where: { id },
      data: { flagged },
      select: { id: true, email: true, name: true, flagged: true },
    })
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: flagged ? "user.flag" : "user.unflag",
      targetType: "user",
      targetId: user.id,
      targetLabel: user.email,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ user })
  } catch (e) {
    console.error("flag toggle error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
