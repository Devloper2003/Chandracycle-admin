"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { MonitorSmartphone, Smartphone, Laptop, Clock, Trash2, Loader2, ShieldCheck, MapPin } from "lucide-react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatDateTime, timeAgo } from "@/lib/utils"

type MySession = {
  id: string
  token: string
  createdAt: string
  expiresAt: string
  ipAddress: string | null
  revoked: boolean
  isCurrent: boolean
}

function deviceIcon() {
  // We don't have device info for admin sessions, so use a generic icon
  return MonitorSmartphone
}

export function MySessionsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [sessions, setSessions] = useState<MySession[]>([])
  const [loading, setLoading] = useState(true)
  const [revoking, setRevoking] = useState(false)

  function load() {
    setLoading(true)
    adminApi.mySessions()
      .then((d) => setSessions((d as { sessions: MySession[] }).sessions || []))
      .catch(() => toast.error("Failed to load sessions"))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (open) load()
  }, [open])

  async function revokeOthers() {
    setRevoking(true)
    try {
      const res = await adminApi.revokeOtherSessions() as { revoked: number }
      toast.success(`Revoked ${res.revoked} other session${res.revoked !== 1 ? "s" : ""}`)
      load()
    } catch (e) {
      toast.error("Failed to revoke sessions")
    } finally {
      setRevoking(false)
    }
  }

  const otherCount = sessions.filter((s) => !s.isCurrent).length

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" /> My Active Sessions</DialogTitle>
          <DialogDescription>Devices currently signed into your admin account. You can revoke all other sessions.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 py-2 max-h-[50vh] overflow-y-auto scrollbar-thin">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-16" />)
          ) : sessions.length === 0 ? (
            <div className="py-8 text-center text-muted-foreground">
              <MonitorSmartphone className="size-8 mx-auto opacity-30 mb-2" />
              <p className="text-sm">No active sessions found.</p>
            </div>
          ) : (
            sessions.map((s) => {
              const Icon = deviceIcon()
              const expired = new Date(s.expiresAt).getTime() < Date.now()
              return (
                <div
                  key={s.id}
                  className={cn(
                    "flex items-center gap-3 rounded-lg border p-3",
                    s.isCurrent ? "border-emerald-500/30 bg-emerald-500/5" : "border-border"
                  )}
                >
                  <div className={cn(
                    "flex size-9 items-center justify-center rounded-lg shrink-0",
                    s.isCurrent ? "bg-emerald-500/10 text-emerald-500" : "bg-muted text-muted-foreground"
                  )}>
                    <Icon className="size-4.5" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium">Admin Console</span>
                      {s.isCurrent && (
                        <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                          <span className="size-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" /> Current
                        </Badge>
                      )}
                      {expired && <Badge variant="outline" className="text-[10px] text-rose-500 border-rose-500/30">Expired</Badge>}
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                      <span className="flex items-center gap-0.5"><MapPin className="size-3" />{s.ipAddress || "Unknown IP"}</span>
                      <span className="flex items-center gap-0.5"><Clock className="size-3" />{timeAgo(s.createdAt)}</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground/70 font-mono mt-0.5">{s.token}</p>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Close</Button>
          {otherCount > 0 && (
            <Button variant="destructive" onClick={revokeOthers} disabled={revoking || loading}>
              {revoking ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
              Revoke {otherCount} other session{otherCount !== 1 ? "s" : ""}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
