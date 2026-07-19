// Client-side helpers for admin API calls

export type AdminUser = {
  id: string
  email: string
  name: string
  role: string
  avatar: string | null
}

export type EndUser = {
  id: string
  email: string
  name: string | null
  phone: string | null
  city: string | null
  country: string | null
  dateOfBirth: string | null
  authProvider: string
  emailVerified: boolean
  subscriptionTier: string
  subscriptionStatus: string
  subscriptionPlan: string | null
  subscriptionStart: string | null
  subscriptionEnd: string | null
  trialEndDate: string | null
  accountStatus: string
  banReason: string | null
  notes: string | null
  flagged: boolean
  lastLoginAt: string | null
  createdAt: string
  _count?: { subscriptions: number; sessions: number }
}

async function api<T = unknown>(
  path: string,
  options?: RequestInit & { json?: unknown }
): Promise<T> {
  const init: RequestInit = {
    ...options,
    headers: {
      ...(options?.json ? { "Content-Type": "application/json" } : {}),
      ...(options?.headers || {}),
    },
    credentials: "include",
  }
  if (options?.json !== undefined) {
    init.body = JSON.stringify(options.json)
  }
  const res = await fetch(path, init)
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    const msg = data?.error || res.statusText
    throw new Error(typeof msg === "string" ? msg : "Request failed")
  }
  return data as T
}

export const adminApi = {
  me: () => api<{ admin: AdminUser | null }>("/api/admin/me"),
  login: (email: string, password: string) =>
    api<{ admin: AdminUser }>("/api/admin/login", { json: { email, password }, method: "POST" }),
  logout: () => api("/api/admin/logout", { method: "POST" }),

  stats: () => api("/api/admin/stats"),
  analytics: () => api("/api/admin/analytics"),
  system: () => api("/api/admin/system"),

  users: (params: Record<string, string | number>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => q.set(k, String(v)))
    return api(`/api/admin/users?${q.toString()}`)
  },
  user: (id: string) => api(`/api/admin/users/${id}`),
  updateUser: (id: string, data: Record<string, unknown>) =>
    api(`/api/admin/users/${id}`, { method: "PATCH", json: data }),
  deleteUser: (id: string) => api(`/api/admin/users/${id}`, { method: "DELETE" }),
  setUserStatus: (id: string, data: { accountStatus: string; banReason?: string; notes?: string }) =>
    api(`/api/admin/users/${id}/status`, { method: "PATCH", json: data }),
  setUserSubscription: (id: string, data: { action: string; plan?: string; tier?: string; days?: number; reason?: string }) =>
    api(`/api/admin/users/${id}/subscription`, { method: "PATCH", json: data }),
  userSessions: (id: string) => api(`/api/admin/users/${id}/sessions`),
  impersonateUser: (id: string) =>
    api(`/api/admin/users/${id}/impersonate`, { method: "POST" }),
  toggleFlag: (id: string, flagged: boolean) =>
    api(`/api/admin/users/${id}/flag`, { method: "PATCH", json: { flagged } }),

  subscriptions: (params: Record<string, string | number>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => q.set(k, String(v)))
    return api(`/api/admin/subscriptions?${q.toString()}`)
  },
  subscriptionAction: (id: string, action: string, reason?: string) =>
    api(`/api/admin/subscriptions/${id}`, { method: "PATCH", json: { action, reason } }),

  sessions: (params: Record<string, string | number>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => q.set(k, String(v)))
    return api(`/api/admin/sessions?${q.toString()}`)
  },
  revokeSession: (id: string, reason?: string) =>
    api(`/api/admin/sessions/${id}`, { method: "PATCH", json: { reason } }),
  deleteSession: (id: string) => api(`/api/admin/sessions/${id}`, { method: "DELETE" }),

  settings: () => api("/api/admin/settings"),
  updateSettings: (settings: Record<string, string>) =>
    api("/api/admin/settings", { method: "PATCH", json: { settings } }),

  announcements: () => api("/api/admin/announcements"),
  createAnnouncement: (data: Record<string, unknown>) =>
    api("/api/admin/announcements", { method: "POST", json: data }),
  updateAnnouncement: (id: string, data: Record<string, unknown>) =>
    api(`/api/admin/announcements/${id}`, { method: "PATCH", json: data }),
  deleteAnnouncement: (id: string) =>
    api(`/api/admin/announcements/${id}`, { method: "DELETE" }),

  auditLogs: (params: Record<string, string | number>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => q.set(k, String(v)))
    return api(`/api/admin/audit-logs?${q.toString()}`)
  },

  admins: () => api("/api/admin/admins"),
  createAdmin: (data: { email: string; name: string; password: string; role?: string }) =>
    api("/api/admin/admins", { method: "POST", json: data }),

  danger: (action: string, olderThanDays?: number) =>
    api("/api/admin/danger", { method: "POST", json: { action, olderThanDays } }),

  changePassword: (currentPassword: string, newPassword: string) =>
    api("/api/admin/change-password", { method: "POST", json: { currentPassword, newPassword } }),

  recentUsers: () => api("/api/admin/recent-users"),

  mySessions: () => api("/api/admin/my-sessions"),
  revokeOtherSessions: () => api("/api/admin/my-sessions", { method: "DELETE" }),

  search: (q: string) => api(`/api/admin/search?q=${encodeURIComponent(q)}`),

  userIds: (params: Record<string, string | number>) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => q.set(k, String(v)))
    return api(`/api/admin/users/ids?${q.toString()}`)
  },

  exportUrl: (type: "users" | "subscriptions" | "audit-logs" | "sessions", params: Record<string, string> = {}) => {
    const q = new URLSearchParams({ type, ...params })
    return `/api/admin/export?${q.toString()}`
  },

  campaigns: () => api("/api/admin/campaigns"),
  createCampaign: (data: Record<string, unknown>) =>
    api("/api/admin/campaigns", { method: "POST", json: data }),
  updateCampaign: (id: string, data: Record<string, unknown>) =>
    api(`/api/admin/campaigns/${id}`, { method: "PATCH", json: data }),
  deleteCampaign: (id: string) =>
    api(`/api/admin/campaigns/${id}`, { method: "DELETE" }),

  // Backup & Restore
  backupList: () => api("/api/admin/backup"),
  backupStatus: () => api("/api/admin/backup/status"),
  createBackup: () => api("/api/admin/backup", { method: "POST" }),
  restoreBackup: (filename: string) =>
    api(`/api/admin/backup/${filename}`, { method: "POST" }),
  deleteBackup: (filename: string) =>
    api(`/api/admin/backup/${filename}`, { method: "DELETE" }),
  backupLogs: (params: Record<string, string | number> = {}) => {
    const q = new URLSearchParams()
    Object.entries(params).forEach(([k, v]) => q.set(k, String(v)))
    return api(`/api/admin/backup-logs?${q.toString()}`)
  },

  // Payment Management
  payment: () => api("/api/admin/payment"),
  createPaymentConfig: (data: Record<string, unknown>) =>
    api("/api/admin/payment", { method: "POST", json: data }),
  updatePaymentConfig: (id: string, data: Record<string, unknown>) =>
    api(`/api/admin/payment/${id}`, { method: "PATCH", json: data }),
  deletePaymentConfig: (id: string) =>
    api(`/api/admin/payment/${id}`, { method: "DELETE" }),
  testPaymentConfig: (configId: string) =>
    api("/api/admin/payment/test", { method: "POST", json: { configId } }),
}
