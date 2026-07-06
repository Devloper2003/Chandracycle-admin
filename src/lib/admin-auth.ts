import bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { db } from "@/lib/db"
import crypto from "crypto"

const SESSION_COOKIE = "admin_session"
const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7 days

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10)
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash)
}

export async function createAdminSession(adminId: string, ipAddress?: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex")
  const now = new Date()
  const expiresAt = new Date(now.getTime() + SESSION_MAX_AGE * 1000)
  await db.adminSession.create({
    data: { token, adminId, createdAt: now, expiresAt, ipAddress },
  })
  await db.adminUser.update({
    where: { id: adminId },
    data: { lastLoginAt: now },
  })
  return token
}

export async function revokeAdminSession(token: string) {
  try {
    await db.adminSession.updateMany({
      where: { token },
      data: { revoked: true },
    })
  } catch { /* ignore */ }
}

export async function getAdminFromRequest(): Promise<{
  id: string
  email: string
  name: string
  role: string
  avatar: string | null
} | null> {
  const cookieStore = await cookies()
  const token = cookieStore.get(SESSION_COOKIE)?.value
  if (!token) return null

  // Look up the session in the DB
  const session = await db.adminSession.findUnique({
    where: { token },
    select: { adminId: true, expiresAt: true, revoked: true },
  })
  if (!session || session.revoked) return null
  if (session.expiresAt.getTime() < Date.now()) {
    // Expired — mark as revoked
    await db.adminSession.updateMany({ where: { token }, data: { revoked: true } })
    return null
  }

  const admin = await db.adminUser.findUnique({
    where: { id: session.adminId },
    select: { id: true, email: true, name: true, role: true, avatar: true, active: true },
  })
  if (!admin || !admin.active) return null
  return admin
}

export async function setSessionCookie(token: string) {
  const cookieStore = await cookies()
  cookieStore.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: false,
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  })
}

export async function clearSessionCookie() {
  const cookieStore = await cookies()
  cookieStore.delete(SESSION_COOKIE)
}

export async function getRequestToken(): Promise<string | undefined> {
  const cookieStore = await cookies()
  return cookieStore.get(SESSION_COOKIE)?.value
}

export async function logAction(params: {
  adminId?: string
  adminName?: string
  action: string
  targetType?: string
  targetId?: string
  targetLabel?: string
  details?: Record<string, unknown>
  ipAddress?: string
}) {
  try {
    await db.auditLog.create({
      data: {
        adminId: params.adminId ?? null,
        adminName: params.adminName ?? null,
        action: params.action,
        targetType: params.targetType ?? null,
        targetId: params.targetId ?? null,
        targetLabel: params.targetLabel ?? null,
        details: params.details ? JSON.stringify(params.details) : null,
        ipAddress: params.ipAddress ?? null,
      },
    })
  } catch (e) {
    console.error("Failed to write audit log", e)
  }
}

export { SESSION_COOKIE }
