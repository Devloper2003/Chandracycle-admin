import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const settings = await db.siteSetting.findMany()
  const map: Record<string, string> = {}
  for (const s of settings) map[s.key] = s.value
  return NextResponse.json({ settings: map })
}

export async function PATCH(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    const body = await req.json()
    // body: { settings: { key: value, ... } }
    const entries = Object.entries(body.settings || {}) as [string, string][]
    for (const [key, value] of entries) {
      await db.siteSetting.upsert({
        where: { key },
        update: { value: String(value) },
        create: { key, value: String(value) },
      })
    }
    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "settings.update",
      targetType: "setting",
      details: { keys: entries.map(([k]) => k) },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("settings update error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
