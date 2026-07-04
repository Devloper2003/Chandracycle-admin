"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  ScrollText, ChevronLeft, ChevronRight, User, CreditCard, MonitorSmartphone,
  Megaphone, Settings, ShieldCheck, LogIn, LogOut, UserCog, Loader2,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { adminApi } from "@/lib/admin-api"
import { formatDateTime, timeAgo, initials } from "@/lib/utils"

type Log = {
  id: string
  adminId: string | null
  adminName: string | null
  action: string
  targetType: string | null
  targetId: string | null
  targetLabel: string | null
  details: string | null
  ipAddress: string | null
  createdAt: string
}

function actionIcon(action: string): React.ElementType {
  if (action.startsWith("user.")) return User
  if (action.startsWith("subscription.")) return CreditCard
  if (action.startsWith("session.")) return MonitorSmartphone
  if (action.startsWith("announcement.")) return Megaphone
  if (action.startsWith("settings.")) return Settings
  if (action.startsWith("admin.")) return UserCog
  if (action.includes("login")) return LogIn
  if (action.includes("logout")) return LogOut
  return ScrollText
}

function actionColor(action: string): string {
  if (action.includes("delete") || action.includes("ban") || action.includes("refund") || action.includes("cancel") || action.includes("deactivate") || action.includes("revoke")) return "text-rose-500 bg-rose-500/10"
  if (action.includes("activate") || action.includes("create") || action.includes("login")) return "text-emerald-500 bg-emerald-500/10"
  if (action.includes("suspend") || action.includes("update") || action.includes("change")) return "text-amber-500 bg-amber-500/10"
  if (action.includes("logout")) return "text-muted-foreground bg-muted"
  return "text-sky-500 bg-sky-500/10"
}

export function AuditLogsView() {
  const [logs, setLogs] = useState<Log[]>([])
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    adminApi.auditLogs({ page, pageSize: 25 }).then((d) => {
      const data = d as { logs: Log[]; total: number; totalPages: number }
      setLogs(data.logs)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    }).catch(() => {})
      .finally(() => setLoading(false))
  }, [page])

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <p className="text-sm font-medium flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> Action history</p>
            <p className="text-xs text-muted-foreground">{total} events</p>
          </div>

          {loading ? (
            <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>
          ) : logs.length === 0 ? (
            <p className="py-12 text-center text-muted-foreground">No audit logs yet.</p>
          ) : (
            <div className="divide-y divide-border max-h-[70vh] overflow-y-auto">
              {logs.map((log) => {
                const Icon = actionIcon(log.action)
                const color = actionColor(log.action)
                let details: Record<string, unknown> | null = null
                try { details = log.details ? JSON.parse(log.details) : null } catch { /* */ }
                return (
                  <div key={log.id} className="flex items-start gap-3 px-4 py-3 hover:bg-muted/30 transition-colors">
                    <div className={`flex size-9 items-center justify-center rounded-lg shrink-0 ${color}`}>
                      <Icon className="size-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-medium">{log.adminName || "System"}</span>
                        <Badge variant="outline" className="text-xs font-mono">{log.action}</Badge>
                        {log.targetLabel && (
                          <span className="text-xs text-muted-foreground">→ {log.targetLabel}</span>
                        )}
                      </div>
                      {details && Object.keys(details).length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1.5">
                          {Object.entries(details).slice(0, 5).map(([k, v]) => (
                            <Badge key={k} variant="secondary" className="text-xs font-normal">
                              {k}: {String(v).slice(0, 30)}
                            </Badge>
                          ))}
                        </div>
                      )}
                      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{formatDateTime(log.createdAt)}</span>
                        {log.ipAddress && <span>· {log.ipAddress}</span>}
                        <span>· {timeAgo(log.createdAt)}</span>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">Page {page} of {Math.max(1, totalPages)}</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft className="size-4" /> Prev</Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </div>
  )
}
