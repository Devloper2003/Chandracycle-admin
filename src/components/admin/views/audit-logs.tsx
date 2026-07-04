"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  ScrollText, ChevronLeft, ChevronRight, User, CreditCard, MonitorSmartphone,
  Megaphone, Settings, ShieldCheck, LogIn, LogOut, UserCog, Loader2,
  Trophy, BarChart3, Download,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatDateTime, timeAgo, initials } from "@/lib/utils"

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

type Stats = {
  leaderboard: Array<{ adminId: string | null; adminName: string | null; count: number; lastAction: string }>
  actionTypes: Array<{ action: string; count: number }>
}

function actionIcon(action: string): React.ElementType {
  if (action.startsWith("user.")) return User
  if (action.startsWith("subscription.")) return CreditCard
  if (action.startsWith("session.")) return MonitorSmartphone
  if (action.startsWith("announcement.")) return Megaphone
  if (action.startsWith("settings.")) return Settings
  if (action.startsWith("admin.")) return UserCog
  if (action.startsWith("danger.")) return ShieldCheck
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
  const [stats, setStats] = useState<Stats | null>(null)
  const [statsLoading, setStatsLoading] = useState(true)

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

  useEffect(() => {
    adminApi.auditLogs({ page: 1, pageSize: 1, stats: "true" }).then((d) => {
      const data = d as { stats?: Stats }
      setStats(data.stats || null)
    }).catch(() => {}).finally(() => setStatsLoading(false))
  }, [])

  return (
    <div className="space-y-4">
      {/* Stats row: leaderboard + action types */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Admin activity leaderboard */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Trophy className="size-4 text-amber-500" /> Admin Activity Leaderboard</CardTitle>
            <CardDescription>Top admins by total actions</CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-12" />)}
              </div>
            ) : stats && stats.leaderboard.length > 0 ? (
              <div className="space-y-1.5">
                {stats.leaderboard.slice(0, 6).map((entry, i) => {
                  const maxCount = stats.leaderboard[0]?.count || 1
                  const pct = Math.round((entry.count / maxCount) * 100)
                  const medal = i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : null
                  return (
                    <div key={entry.adminId || "system"} className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/30 transition-colors">
                      <span className="flex size-7 items-center justify-center rounded-lg bg-muted text-xs font-bold shrink-0">
                        {medal || i + 1}
                      </span>
                      <Avatar className="size-8 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-semibold">
                          {initials(entry.adminName || "SY")}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium truncate">{entry.adminName || "System"}</span>
                          <span className="text-sm font-bold tabular-nums shrink-0">{entry.count}</span>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-muted overflow-hidden">
                          <div className={cn("h-full rounded-full", i === 0 ? "bg-amber-500" : i === 1 ? "bg-zinc-400" : i === 2 ? "bg-orange-600" : "bg-primary")} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                <Trophy className="size-8 mx-auto opacity-30 mb-2" />
                <p className="text-sm">No activity yet.</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Action type breakdown */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><BarChart3 className="size-4 text-primary" /> Action Breakdown</CardTitle>
            <CardDescription>Actions by category</CardDescription>
          </CardHeader>
          <CardContent>
            {statsLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-8" />)}
              </div>
            ) : stats && stats.actionTypes.length > 0 ? (
              <div className="space-y-2">
                {stats.actionTypes.map((at) => {
                  const maxCount = stats.actionTypes[0]?.count || 1
                  const pct = Math.round((at.count / maxCount) * 100)
                  const colors: Record<string, string> = {
                    user: "bg-rose-500", subscription: "bg-emerald-500", session: "bg-violet-500",
                    announcement: "bg-sky-500", settings: "bg-amber-500", admin: "bg-primary",
                    danger: "bg-rose-600", session: "bg-violet-500",
                  }
                  const color = colors[at.action] || "bg-muted-foreground"
                  return (
                    <div key={at.action}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="font-medium capitalize flex items-center gap-1.5">
                          {React.createElement(actionIcon(at.action + "."), { className: "size-3.5 text-muted-foreground" })}
                          {at.action}
                        </span>
                        <span className="text-muted-foreground tabular-nums">{at.count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-8 text-center text-muted-foreground">
                <BarChart3 className="size-8 mx-auto opacity-30 mb-2" />
                <p className="text-sm">No actions recorded.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Timeline */}
      <Card>
        <CardContent className="p-0">
          <div className="px-4 py-3 border-b border-border flex items-center justify-between">
            <p className="text-sm font-medium flex items-center gap-2"><ShieldCheck className="size-4 text-primary" /> Action history</p>
            <div className="flex items-center gap-3">
              <p className="text-xs text-muted-foreground">{total} events</p>
              <Button variant="outline" size="sm" onClick={() => {
                const a = document.createElement("a")
                a.href = adminApi.exportUrl("audit-logs")
                a.download = ""
                document.body.appendChild(a); a.click(); document.body.removeChild(a)
                toast.success("Exporting audit logs…")
              }} title="Export all audit logs to CSV">
                <Download className="size-3.5" /> Export CSV
              </Button>
            </div>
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
