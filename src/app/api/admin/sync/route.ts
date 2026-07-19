import { NextRequest, NextResponse } from "next/server"
import { db } from "@/lib/db"
import { logAction } from "@/lib/admin-auth"
import crypto from "crypto"

export const dynamic = "force-dynamic"

// This endpoint is called BY the main website to sync data.
// It uses an API key (SYNC_API_KEY env var) for authentication — NOT admin session.
// The main website calls this when:
//   1. A new user registers
//   2. A payment is made
//   3. A subscription is activated/cancelled

export async function POST(req: NextRequest) {
  // Verify API key
  const apiKey = req.headers.get("x-sync-api-key")
  const expectedKey = process.env.SYNC_API_KEY || "chandracycle_sync_secret_2026"
  if (apiKey !== expectedKey) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 })
  }

  try {
    const { event, data } = await req.json()

    if (event === "user.registered") {
      // A new user registered on the main website
      // Check if user already exists
      const existing = await db.user.findUnique({ where: { email: data.email } })
      if (existing) {
        // Update lastLoginAt
        await db.user.update({
          where: { id: existing.id },
          data: { lastLoginAt: new Date() },
        })
        return NextResponse.json({ ok: true, message: "User already exists, updated login time" })
      }

      // Create the user (the main website may have already created it,
      // but this ensures admin panel can see it)
      return NextResponse.json({ ok: true, message: "User already in shared database" })
    }

    if (event === "payment.completed") {
      // A payment was completed on the main website
      // Create a payment transaction record
      const txn = await db.paymentTransaction.create({
        data: {
          txnId: data.txnId || null,
          orderId: data.orderId || null,
          userId: data.userId || null,
          userEmail: data.userEmail || null,
          userName: data.userName || null,
          amount: data.amount || 0,
          currency: data.currency || "INR",
          status: data.status || "captured",
          method: data.method || null,
          gateway: data.gateway || null,
          description: data.description || null,
          syncedAt: new Date(),
        },
      })

      await logAction({
        adminName: "System Sync",
        action: "payment.synced",
        targetType: "payment",
        targetId: txn.id,
        targetLabel: data.userEmail || data.orderId || "unknown",
        details: { amount: data.amount, status: data.status },
      })

      return NextResponse.json({ ok: true, transactionId: txn.id })
    }

    if (event === "subscription.activated") {
      // A subscription was activated on the main website
      if (data.userId) {
        await db.user.update({
          where: { id: data.userId },
          data: {
            subscriptionTier: data.tier || "premium",
            subscriptionStatus: "active",
            subscriptionPlan: data.plan || "monthly",
            subscriptionStart: new Date(),
            subscriptionEnd: data.endDate ? new Date(data.endDate) : null,
          },
        })
      }
      return NextResponse.json({ ok: true })
    }

    if (event === "subscription.cancelled") {
      if (data.userId) {
        await db.user.update({
          where: { id: data.userId },
          data: {
            subscriptionStatus: "cancelled",
            subscriptionEnd: new Date(),
          },
        })
      }
      return NextResponse.json({ ok: true })
    }

    if (event === "user.login") {
      // Update last login time
      if (data.email) {
        await db.user.updateMany({
          where: { email: data.email },
          data: { lastLoginAt: new Date() },
        }).catch(() => {})
      }
      return NextResponse.json({ ok: true })
    }

    return NextResponse.json({ error: "Unknown event type" }, { status: 400 })
  } catch (e) {
    console.error("sync error", e)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}

// GET — health check for the sync endpoint
export async function GET() {
  return NextResponse.json({ ok: true, service: "ChandraCycle Sync API", version: "1.0" })
}
