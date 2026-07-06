import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const { id } = await params
  const sessions = await db.authSession.findMany({
    where: { userId: id },
    orderBy: { createdAt: "desc" },
  })
  return NextResponse.json({ sessions })
}
