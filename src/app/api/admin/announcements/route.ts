import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const announcements = await db.announcement.findMany({ orderBy: { createdAt: "desc" } })
  return NextResponse.json({ announcements })
}

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const body = await req.json()
    const { title, message, type, audience, active, startDate, endDate } = body
    if (!title || !message) return NextResponse.json({ error: "Title and message required" }, { status: 400 })
    const ann = await db.announcement.create({
      data: {
        title,
        message,
        type: type || "info",
        audience: audience || "all",
        active: active ?? true,
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
      },
    })
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "announcement.create",
      targetType: "announcement",
      targetId: ann.id,
      targetLabel: ann.title,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ announcement: ann })
  } catch (e) {
    console.error("create announcement error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
