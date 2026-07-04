"use client"

import * as React from "react"
import { useEffect, useState, useCallback } from "react"
import {
  MonitorSmartphone, Smartphone, Laptop, ChevronLeft, ChevronRight,
  KeyRound, MapPin, Ban, Trash2, Loader2, Download,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { formatDateTime, timeAgo, initials } from "@/lib/utils"

type Session = {
  id: string
  token: string
  deviceInfo: string | null
  ipAddress: string | null
  location: string | null
  createdAt: string
  expiresAt: string
  revoked: boolean
  revokedAt: string | null
  revokedReason: string | null
  user: { id: string; email: string; name: string | null }
}

function deviceIcon(deviceInfo: string | null) {
  if (!deviceInfo) return MonitorSmartphone
  if (/iphone|android|pixel|samsung|mobile/i.test(deviceInfo)) return Smartphone
  if (/mac|windows|linux|chromebook/i.test(deviceInfo)) return Laptop
  return MonitorSmartphone
}

export function SessionsView() {
  const [sessions, setSessions] = useState<Session[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState("active")
  const [refreshKey, setRefreshKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.sessions({ filter, page, pageSize: 15 }) as { sessions: Session[]; total: number; totalPages: number }
      setSessions(data.sessions)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } catch {
      toast.error("Failed to load sessions")
    } finally {
      setLoading(false)
    }
  }, [filter, page])

  useEffect(() => { load() }, [load, refreshKey])
  useEffect(() => { setPage(1) }, [filter])

  function refresh() { setRefreshKey((k) => k + 1) }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
          <div>
            <p className="text-sm font-medium">Active login sessions</p>
            <p className="text-xs text-muted-foreground">Monitor and revoke active user sessions across devices.</p>
          </div>
          <div className="flex items-center gap-2">
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All sessions</SelectItem>
                <SelectItem value="active">Active only</SelectItem>
                <SelectItem value="revoked">Revoked only</SelectItem>
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={() => {
              const a = document.createElement("a")
              a.href = adminApi.exportUrl("sessions", filter !== "all" ? { filter } : {})
              a.download = ""
              document.body.appendChild(a); a.click(); document.body.removeChild(a)
              toast.success("Exporting sessions…")
            }} title="Export sessions to CSV">
              <Download className="size-3.5" /> Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3">
        {loading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-4 flex items-center gap-4">
                <div className="size-11 rounded-xl bg-muted animate-pulse shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-40 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-64 animate-pulse rounded bg-muted" />
                </div>
                <div className="size-16 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))
        ) : sessions.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <MonitorSmartphone className="size-10 mx-auto text-muted-foreground/30 mb-3" />
              <p className="font-medium text-foreground">No sessions found</p>
              <p className="text-sm text-muted-foreground mt-0.5">Try a different filter or check back later.</p>
            </CardContent>
          </Card>
        ) : (
          sessions.map((s) => {
            const Icon = deviceIcon(s.deviceInfo)
            return (
              <Card key={s.id} className={s.revoked ? "opacity-60" : ""}>
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="flex size-11 items-center justify-center rounded-xl bg-muted shrink-0">
                    <Icon className="size-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-medium truncate">{s.user.name || s.user.email}</p>
                      <Badge variant="outline" className="text-xs">{s.user.email}</Badge>
                      {s.revoked ? (
                        <Badge variant="outline" className="text-rose-500 border-rose-500/30">Revoked</Badge>
                      ) : (
                        <Badge variant="outline" className="text-emerald-500 border-emerald-500/30">Active</Badge>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-0.5 text-xs text-muted-foreground">
                      <span>{s.deviceInfo || "Unknown device"}</span>
                      <span className="flex items-center gap-1"><KeyRound className="size-3" /> {s.ipAddress || "—"}</span>
                      <span className="flex items-center gap-1"><MapPin className="size-3" /> {s.location || "—"}</span>
                      <span>Created {timeAgo(s.createdAt)}</span>
                      {!s.revoked && <span>Expires {timeAgo(s.expiresAt)}</span>}
                    </div>
                    {s.revoked && s.revokedReason && (
                      <p className="mt-1 text-xs text-rose-500">Reason: {s.revokedReason}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {!s.revoked && (
                      <Button variant="outline" size="sm" onClick={async () => {
                        try {
                          await adminApi.revokeSession(s.id, "Revoked by admin")
                          toast.success("Session revoked")
                          refresh()
                        } catch { toast.error("Failed") }
                      }}>
                        <Ban className="size-4" /> Revoke
                      </Button>
                    )}
                    <Button variant="ghost" size="icon" className="text-rose-500 hover:text-rose-600" onClick={async () => {
                      if (!confirm("Delete this session record?")) return
                      try {
                        await adminApi.deleteSession(s.id)
                        toast.success("Session deleted")
                        refresh()
                      } catch { toast.error("Failed") }
                    }}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            )
          })
        )}
      </div>

      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{total} sessions</p>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft className="size-4" /> Prev</Button>
          <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="size-4" /></Button>
        </div>
      </div>
    </div>
  )
}
