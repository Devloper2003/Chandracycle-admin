import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { verifyPassword, createAdminSession, setSessionCookie, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json()
    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required" }, { status: 400 })
    }
    const admin = await db.adminUser.findUnique({ where: { email: email.toLowerCase().trim() } })
    if (!admin || !admin.active) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }
    if (!verifyPassword(password, admin.passwordHash)) {
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 })
    }
    const token = await createAdminSession(admin.id)
    await setSessionCookie(token)

    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "admin.login",
      targetType: "admin",
      targetId: admin.id,
      targetLabel: admin.email,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({
      admin: {
        id: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
        avatar: admin.avatar,
      },
    })
  } catch (e) {
    console.error("admin login error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
