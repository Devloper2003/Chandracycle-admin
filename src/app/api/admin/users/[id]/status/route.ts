import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

// Activate / suspend / ban / unban a user account
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  try {
    const { accountStatus, banReason, notes } = await req.json()
    const valid = ["active", "suspended", "banned", "pending"]
    if (!valid.includes(accountStatus)) {
      return NextResponse.json({ error: "Invalid status" }, { status: 400 })
    }
    const data: Record<string, unknown> = { accountStatus }
    if (accountStatus === "banned" && banReason) data.banReason = banReason
    if (accountStatus === "active") data.banReason = null
    if (typeof notes === "string") data.notes = notes

    const user = await db.user.update({ where: { id }, data })

    // If banning/suspending, also revoke all sessions
    if (accountStatus === "banned" || accountStatus === "suspended") {
      await db.authSession.updateMany({
        where: { userId: id, revoked: false },
        data: { revoked: true, revokedAt: new Date(), revokedReason: `Account ${accountStatus} by admin` },
      })
    }

    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: `user.${accountStatus}`,
      targetType: "user",
      targetId: user.id,
      targetLabel: user.email,
      details: { accountStatus, banReason, notes },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ user })
  } catch (e) {
    console.error("status update error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
