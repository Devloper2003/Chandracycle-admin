import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
import crypto from "crypto"

export const dynamic = "force-dynamic"

// Generate a one-time impersonation token for an end user.
// In a real app this token would be used to set a session cookie and redirect to the end-user app.
// Here we generate it and log it for demonstration — the admin can copy it.
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  if (admin.role !== "super_admin") {
    return NextResponse.json({ error: "Only super admins can impersonate users" }, { status: 403 })
  }

  const { id } = await params
  const user = await db.user.findUnique({ where: { id }, select: { id: true, email: true, name: true, accountStatus: true } })
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 })
  if (user.accountStatus !== "active") {
    return NextResponse.json({ error: "Cannot impersonate a non-active user" }, { status: 400 })
  }

  // Generate a one-time token (valid for 1 hour)
  const token = crypto.randomBytes(32).toString("hex")
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

  // In a real app, we'd store this in an ImpersonationToken table and use it to set a session.
  // For this demo, we return it to the admin and log the action.
  await logAction({
    adminId: admin.id,
    adminName: admin.name,
    action: "user.impersonate",
    targetType: "user",
    targetId: user.id,
    targetLabel: user.email,
    details: { token: token.slice(0, 8) + "…", expiresAt },
    ipAddress: req.headers.get("x-forwarded-for") || undefined,
  })

  return NextResponse.json({
    token,
    expiresAt,
    user: { id: user.id, email: user.email, name: user.name },
    note: "Use this token to set an end-user session cookie (e.g. 'user_session') and navigate to the app. The token expires in 1 hour.",
  })
}
