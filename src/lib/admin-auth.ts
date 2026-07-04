import bcrypt from "bcryptjs"
import { cookies } from "next/headers"
import { db } from "@/lib/db"
import crypto from "crypto"

const SESSION_COOKIE = "admin_session"
const SESSION_MAX_AGE = 60 * 60 * 24 * 7 // 7 days

// In-memory session store keyed by random token (persisted in DB via AdminUser.lastLoginAt)
// For a real deployment you'd use a Session table; this keeps things simple but secure enough.
const sessions = new Map<string, { adminId: string; expiresAt: number; createdAt: number }>()

export function hashPassword(password: string): string {
  return bcrypt.hashSync(password, 10)
}

export function verifyPassword(password: string, hash: string): boolean {
  return bcrypt.compareSync(password, hash)
}

export async function createAdminSession(adminId: string): Promise<string> {
  const token = crypto.randomBytes(32).toString("hex")
  const createdAt = Date.now()
  const expiresAt = createdAt + SESSION_MAX_AGE * 1000
  sessions.set(token, { adminId, expiresAt, createdAt })
  await db.adminUser.update({
    where: { id: adminId },
    data: { lastLoginAt: new Date() },
  })
  return token
}

export function revokeAdminSession(token: string) {
  sessions.delete(token)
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
  const session = sessions.get(token)
  if (!session) return null
  if (session.expiresAt < Date.now()) {
    sessions.delete(token)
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

export function getSessionToken(): string | undefined {
  // helper for reading in route handlers
  return undefined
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
