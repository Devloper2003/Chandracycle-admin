"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  Ban, AlertTriangle, UserPlus, CreditCard, RotateCcw, Megaphone,
  Bell, ChevronRight, Clock, ScrollText,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { adminApi } from "@/lib/admin-api"
import { cn, formatDateTime, timeAgo } from "@/lib/utils"
import type { ViewKey } from "@/components/admin/admin-app"

type Log = {
  id: string
  adminName: string | null
  action: string
  targetType: string | null
  targetLabel: string | null
  details: string | null
  createdAt: string
}

function iconFor(action: string): { icon: React.ElementType; color: string; bg: string } {
  if (action.includes("ban")) return { icon: Ban, color: "text-rose-500", bg: "bg-rose-500/10" }
  if (action.includes("refund")) return { icon: RotateCcw, color: "text-violet-500", bg: "bg-violet-500/10" }
  if (action.includes("suspend") || action.includes("cancel")) return { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/10" }
  if (action.includes("create")) return { icon: UserPlus, color: "text-emerald-500", bg: "bg-emerald-500/10" }
  if (action.includes("subscription")) return { icon: CreditCard, color: "text-primary", bg: "bg-primary/10" }
  if (action.includes("announcement")) return { icon: Megaphone, color: "text-sky-500", bg: "bg-sky-500/10" }
  if (action.includes("login")) return { icon: Bell, color: "text-emerald-500", bg: "bg-emerald-500/10" }
  if (action.includes("logout")) return { icon: Bell, color: "text-muted-foreground", bg: "bg-muted" }
  return { icon: Bell, color: "text-muted-foreground", bg: "bg-muted" }
}

export function RecentActivityWidget({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminApi.auditLogs({ page: 1, pageSize: 6 })
      .then((d) => setLogs((d as { logs: Log[] }).logs || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <Card className="animate-fade-in-up">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="size-4 text-primary" /> Recent Activity
          </CardTitle>
          <CardDescription>Latest admin actions across the platform</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => onNavigate("audit-logs")}>
          View all <ChevronRight className="size-4" />
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-lg" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-48" />
                  <Skeleton className="h-3 w-32" />
                </div>
              </div>
            ))}
          </div>
        ) : logs.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <ScrollText className="size-8 mx-auto opacity-30 mb-2" />
            <p className="text-sm">No recent activity.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {logs.map((log) => {
              const { icon: Icon, color, bg } = iconFor(log.action)
              return (
                <div
                  key={log.id}
                  className="flex items-center gap-3 rounded-lg p-2 hover:bg-muted/40 transition-colors group"
                >
                  <div className={cn("flex size-8 items-center justify-center rounded-lg shrink-0", bg)}>
                    <Icon className={cn("size-4", color)} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-sm font-medium">{log.adminName || "System"}</span>
                      <Badge variant="outline" className="text-[10px] font-mono py-0 px-1.5">
                        {log.action}
                      </Badge>
                    </div>
                    {log.targetLabel && (
                      <p className="text-xs text-muted-foreground truncate">→ {log.targetLabel}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-muted-foreground whitespace-nowrap">{timeAgo(log.createdAt)}</p>
                    <p className="text-[10px] text-muted-foreground/70 whitespace-nowrap">{formatDateTime(log.createdAt)}</p>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
