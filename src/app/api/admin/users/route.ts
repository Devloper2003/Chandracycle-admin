import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { getAdminFromRequest, logAction } from "@/lib/admin-auth"
export const dynamic = "force-dynamic"


export async function GET(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  const { searchParams } = new URL(req.url)
  const search = searchParams.get("search") || ""
  const status = searchParams.get("status") || "all" // account status
  const subStatus = searchParams.get("subStatus") || "all"
  const tier = searchParams.get("tier") || "all"
  const provider = searchParams.get("provider") || "all"
  const sort = searchParams.get("sort") || "createdAt"
  const order = searchParams.get("order") === "asc" ? "asc" : "desc"
  const page = Math.max(1, Number(searchParams.get("page") || "1"))
  const pageSize = Math.min(100, Math.max(1, Number(searchParams.get("pageSize") || "20")))

  const where: Record<string, unknown> = {}
  if (search) {
    where.OR = [
      { email: { contains: search } },
      { name: { contains: search } },
      { phone: { contains: search } },
      { city: { contains: search } },
    ]
  }
  if (status !== "all") where.accountStatus = status
  if (subStatus !== "all") where.subscriptionStatus = subStatus
  if (tier !== "all") where.subscriptionTier = tier
  if (provider !== "all") where.authProvider = provider

  const orderBy: Record<string, "asc" | "desc"> = { [sort]: order }

  const [total, users] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        _count: { select: { subscriptions: true, sessions: true } },
      },
    }),
  ])

  return NextResponse.json({
    users: users.map((u) => ({
      id: u.id,
      email: u.email,
      name: u.name,
      phone: u.phone,
      city: u.city,
      country: u.country,
      dateOfBirth: u.dateOfBirth,
      authProvider: u.authProvider,
      emailVerified: u.emailVerified,
      subscriptionTier: u.subscriptionTier,
      subscriptionStatus: u.subscriptionStatus,
      subscriptionPlan: u.subscriptionPlan,
      subscriptionStart: u.subscriptionStart,
      subscriptionEnd: u.subscriptionEnd,
      trialEndDate: u.trialEndDate,
      accountStatus: u.accountStatus,
      banReason: u.banReason,
      notes: u.notes,
      flagged: u.flagged,
      lastLoginAt: u.lastLoginAt,
      createdAt: u.createdAt,
      _count: u._count,
    })),
    total,
    page,
    pageSize,
    totalPages: Math.ceil(total / pageSize),
  })
}

export async function POST(req: NextRequest) {
  const admin = await getAdminFromRequest()
  if (!admin) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })

  try {
    const body = await req.json()
    const { email, name, phone, city, country, dateOfBirth, authProvider, password } = body
    if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 })

    const existing = await db.user.findUnique({ where: { email: email.toLowerCase().trim() } })
    if (existing) return NextResponse.json({ error: "Email already in use" }, { status: 409 })

    const { hashPassword } = await import("@/lib/admin-auth")
    const user = await db.user.create({
      data: {
        email: email.toLowerCase().trim(),
        name,
        phone,
        city,
        country,
        dateOfBirth,
        authProvider: authProvider || "email",
        passwordHash: password ? hashPassword(password) : null,
      },
    })

    await logAction({
      adminId: admin.id,
      adminName: admin.name,
      action: "user.create",
      targetType: "user",
      targetId: user.id,
      targetLabel: user.email,
      details: { email, name },
      ipAddress: req.headers.get("x-forwarded-for") || undefined,
    })

    return NextResponse.json({ user })
  } catch (e) {
    console.error("create user error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
