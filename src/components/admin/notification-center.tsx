"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  Bell, Ban, AlertTriangle, UserPlus, CreditCard, RotateCcw, Megaphone,
  ChevronRight, CheckCheck, Inbox,
} from "lucide-react"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuTrigger, DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { ScrollArea } from "@/components/ui/scroll-area"
import { cn, formatDateTime, timeAgo } from "@/lib/utils"
import { adminApi } from "@/lib/admin-api"

type Log = {
  id: string
  adminName: string | null
  action: string
  targetType: string | null
  targetLabel: string | null
  details: string | null
  createdAt: string
}

function priorityOf(action: string): "high" | "medium" | "low" {
  if (action.includes("delete") || action.includes("ban") || action.includes("refund")) return "high"
  if (action.includes("suspend") || action.includes("cancel") || action.includes("deactivate") || action.includes("revoke") || action.includes("create")) return "medium"
  return "low"
}

function iconFor(action: string): { icon: React.ElementType; color: string; bg: string } {
  if (action.includes("ban")) return { icon: Ban, color: "text-rose-500", bg: "bg-rose-500/10" }
  if (action.includes("refund")) return { icon: RotateCcw, color: "text-violet-500", bg: "bg-violet-500/10" }
  if (action.includes("suspend") || action.includes("cancel")) return { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/10" }
  if (action.includes("create")) return { icon: UserPlus, color: "text-emerald-500", bg: "bg-emerald-500/10" }
  if (action.includes("subscription")) return { icon: CreditCard, color: "text-primary", bg: "bg-primary/10" }
  if (action.includes("announcement")) return { icon: Megaphone, color: "text-sky-500", bg: "bg-sky-500/10" }
  return { icon: Bell, color: "text-muted-foreground", bg: "bg-muted" }
}

export function NotificationCenter({ onOpenAudit }: { onOpenAudit: () => void }) {
  const [logs, setLogs] = useState<Log[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)

  async function load() {
    try {
      const data = await adminApi.auditLogs({ page: 1, pageSize: 12 }) as { logs: Log[] }
      setLogs(data.logs)
    } catch { /* */ }
    finally { setLoading(false) }
  }

  useEffect(() => {
    load()
    const interval = setInterval(load, 30000) // refresh every 30s
    return () => clearInterval(interval)
  }, [])

  const highCount = logs.filter((l) => priorityOf(l.action) === "high").length

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" title="Notifications">
          <Bell className="size-4.5" />
          {highCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white animate-pulse">
              {highCount}
            </span>
          )}
          {highCount === 0 && logs.length > 0 && (
            <span className="absolute top-1 right-1.5 size-1.5 rounded-full bg-emerald-500" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[360px] p-0">
        <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
          <div className="flex items-center gap-2">
            <Bell className="size-4 text-primary" />
            <span className="text-sm font-semibold">Activity feed</span>
            {highCount > 0 && (
              <Badge variant="outline" className="text-[10px] bg-rose-500/10 text-rose-500 border-rose-500/30">
                {highCount} high priority
              </Badge>
            )}
          </div>
          <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { load(); }}>
            <CheckCheck className="size-3.5" /> Refresh
          </Button>
        </div>

        <ScrollArea className="max-h-[360px]">
          {loading ? (
            <div className="p-6 text-center text-sm text-muted-foreground">Loading recent activity…</div>
          ) : logs.length === 0 ? (
            <div className="p-8 text-center">
              <Inbox className="size-8 mx-auto text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">No recent activity.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {logs.map((log) => {
                const { icon: Icon, color, bg } = iconFor(log.action)
                const prio = priorityOf(log.action)
                return (
                  <div
                    key={log.id}
                    className={cn(
                      "flex items-start gap-3 px-3 py-2.5 hover:bg-muted/40 transition-colors cursor-default",
                      prio === "high" && "bg-rose-500/[0.03]"
                    )}
                  >
                    <div className={cn("flex size-8 items-center justify-center rounded-lg shrink-0", bg)}>
                      <Icon className={cn("size-4", color)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm leading-snug">
                        <span className="font-medium">{log.adminName || "System"}</span>{" "}
                        <span className="text-muted-foreground">{log.action.replace(/[.]/g, " ")}</span>
                      </p>
                      {log.targetLabel && (
                        <p className="text-xs text-muted-foreground truncate">→ {log.targetLabel}</p>
                      )}
                      <p className="text-[11px] text-muted-foreground mt-0.5">{timeAgo(log.createdAt)} · {formatDateTime(log.createdAt)}</p>
                    </div>
                    {prio === "high" && (
                      <span className="size-2 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </ScrollArea>

        <DropdownMenuSeparator />
        <button
          onClick={() => { setOpen(false); onOpenAudit() }}
          className="w-full flex items-center justify-between px-3 py-2.5 text-sm font-medium hover:bg-muted/40 transition-colors"
        >
          <span className="flex items-center gap-2"><ScrollTextIcon /> View all activity</span>
          <ChevronRight className="size-4 text-muted-foreground" />
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ScrollTextIcon() {
  return <Bell className="size-4" />
}
