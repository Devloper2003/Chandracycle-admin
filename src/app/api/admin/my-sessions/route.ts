import { NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, getRequestToken } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const currentToken = await getRequestToken()

  const sessions = await db.adminSession.findMany({
    where: { adminId: admin.id, revoked: false },
    orderBy: { createdAt: "desc" },
    select: { id: true, token: true, createdAt: true, expiresAt: true, ipAddress: true, revoked: true },
  })

  return NextResponse.json({
    sessions: sessions.map((s) => ({
      ...s,
      isCurrent: s.token === currentToken,
      token: s.token.slice(0, 8) + "…" + s.token.slice(-4), // mask token
    })),
  })
}

export async function DELETE() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const currentToken = await getRequestToken()

  // Revoke all sessions except the current one
  const result = await db.adminSession.updateMany({
    where: { adminId: admin.id, revoked: false, token: { not: currentToken || undefined } },
    data: { revoked: true },
  })

  return NextResponse.json({ revoked: result.count })
}
