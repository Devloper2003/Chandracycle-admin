import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"

export const dynamic = "force-dynamic"

export async function GET() {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const campaigns = await db.campaign.findMany({
    orderBy: { createdAt: "desc" },
  })

  // Summary stats
  const active = campaigns.filter((c) => c.status === "active").length
  const totalImpressions = campaigns.reduce((a, c) => a + c.impressions, 0)
  const totalClicks = campaigns.reduce((a, c) => a + c.clicks, 0)
  const totalSpent = campaigns.reduce((a, c) => a + c.spent, 0)
  const ctr = totalImpressions > 0 ? (totalClicks / totalImpressions) * 100 : 0

  return NextResponse.json({
    campaigns,
    stats: {
      total: campaigns.length,
      active,
      totalImpressions,
      totalClicks,
      totalSpent: Math.round(totalSpent),
      ctr: +ctr.toFixed(2),
    },
  })
}

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const body = await req.json()
    const { name, type, title, message, ctaText, ctaLink, imageUrl, position, audience, status, startDate, endDate, budget } = body
    if (!name || !title || !message) {
      return NextResponse.json({ error: "Name, title and message are required" }, { status: 400 })
    }
    const campaign = await db.campaign.create({
      data: {
        name, type: type || "banner", title, message,
        ctaText: ctaText || null, ctaLink: ctaLink || null, imageUrl: imageUrl || null,
        position: position || "top", audience: audience || "all",
        status: status || "draft",
        startDate: startDate ? new Date(startDate) : null,
        endDate: endDate ? new Date(endDate) : null,
        budget: budget ? Number(budget) : null,
      },
    })
    await logAction({
      adminId: admin.id, adminName: admin.name,
      action: "campaign.create", targetType: "campaign",
      targetId: campaign.id, targetLabel: campaign.name,
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })
    return NextResponse.json({ campaign })
  } catch (e) {
    console.error("create campaign error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
