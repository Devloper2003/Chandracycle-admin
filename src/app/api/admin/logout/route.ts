import { NextRequest, NextResponse } from "next/server"
import { getAdminFromRequest, getRequestToken, revokeAdminSession, clearSessionCookie, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  const token = await getRequestToken()
  if (token) revokeAdminSession(token)
  await clearSessionCookie()
  if (admin) {
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "admin.logout",
      targetType: "admin",
      targetId: admin.id,
      targetLabel: admin.email,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
  }
  return NextResponse.json({ ok: true })
}
