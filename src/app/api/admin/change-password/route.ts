import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, verifyPassword, hashPassword, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const { currentPassword, newPassword } = await req.json()
    if (!currentPassword || !newPassword) {
      return NextResponse.json({ error: "Current and new passwords are required" }, { status: 400 })
    }
    if (newPassword.length < 8) {
      return NextResponse.json({ error: "New password must be at least 8 characters" }, { status: 400 })
    }

    const fullAdmin = await db.adminUser.findUnique({ where: { id: admin.id } })
    if (!fullAdmin) return NextResponse.json({ error: "Admin not found" }, { status: 404 })

    if (!verifyPassword(currentPassword, fullAdmin.passwordHash)) {
      return NextResponse.json({ error: "Current password is incorrect" }, { status: 403 })
    }

    await db.adminUser.update({
      where: { id: admin.id },
      data: { passwordHash: hashPassword(newPassword) },
    })

    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "admin.change_password",
      targetType: "admin",
      targetId: admin.id,
      targetLabel: admin.email,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("change password error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
