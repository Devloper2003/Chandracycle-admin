import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, hashPassword, logAction } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const admins = await db.adminUser.findMany({
    orderBy: { createdAt: "desc" },
    select: { id: true, email: true, name: true, role: true, avatar: true, active: true, lastLoginAt: true, createdAt: true },
  })
  return NextResponse.json({ admins, currentId: admin.id })
}

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can create admins" }, { status: 403 })
  }
  try {
    const { email, name, password, role } = await req.json()
    if (!email || !name || !password) {
      return NextResponse.json({ error: "Email, name and password required" }, { status: 400 })
    }
    const existing = await db.adminUser.findUnique({ where: { email: email.toLowerCase().trim() } })
    if (existing) return NextResponse.json({ error: "Email already in use" }, { status: 409 })
    const newAdmin = await db.adminUser.create({
      data: {
        email: email.toLowerCase().trim(),
        name,
        passwordHash: hashPassword(password),
        role: role || "admin",
        avatar: name.split(" ").map((s: string) => s[0]).join("").slice(0, 2).toUpperCase(),
      },
    })
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "admin.create",
      targetType: "admin",
      targetId: newAdmin.id,
      targetLabel: newAdmin.email,
      details: { role: newAdmin.role },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ admin: newAdmin })
  } catch (e) {
    console.error("create admin error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
