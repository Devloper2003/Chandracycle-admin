"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  Database, Server, Cpu, HardDrive, Activity, CheckCircle2, XCircle,
  Loader2, HeartPulse, ShieldCheck, ToggleRight, ToggleLeft, Clock,
  Wrench, Bell, UserCog, IndianRupee, Calendar,
} from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { adminApi } from "@/lib/admin-api"
import { cn, formatDateTime, timeAgo, initials, formatNumber } from "@/lib/utils"
import type { ViewKey } from "@/components/admin/admin-app"

type SystemData = {
  db: {
    tables: Array<{ name: string; total: number; breakdown?: Record<string, number> }>
    totalRecords: number
  }
  featureFlags: Array<{ key: string; label: string; enabled: boolean }>
  recentAdmins: Array<{ id: string; name: string; email: string; role: string; lastLoginAt: string | null; active: boolean }>
  meta: {
    brandName: string
    currency: string
    maintenanceMode: boolean
    newSignups: boolean
    trialDays: string
    monthlyPrice: string
    yearlyPrice: string
    gstPercent: string
  }
  timestamp: string
}

export function SystemView({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const [data, setData] = useState<SystemData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminApi.system().then((d) => setData(d as SystemData)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    )
  }

  const enabledFlags = data.featureFlags.filter((f) => f.enabled).length
  const dbTableColors = ["bg-rose-500/15 text-rose-500", "bg-emerald-500/15 text-emerald-500", "bg-violet-500/15 text-violet-500", "bg-amber-500/15 text-amber-500", "bg-sky-500/15 text-sky-500", "bg-primary/15 text-primary", "bg-muted text-muted-foreground"]

  return (
    <div className="space-y-5">
      {/* System status banner */}
      <div className={cn(
        "relative overflow-hidden rounded-xl border p-5 animate-fade-in-up",
        data.meta.maintenanceMode
          ? "border-amber-500/30 bg-amber-500/5"
          : "border-emerald-500/30 bg-emerald-500/5"
      )}>
        <div className="absolute -right-8 -top-8 size-32 rounded-full blur-2xl opacity-50"
          style={{ background: data.meta.maintenanceMode ? "var(--chart-3)" : "var(--chart-2)" }} />
        <div className="relative flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex size-11 items-center justify-center rounded-xl",
              data.meta.maintenanceMode ? "bg-amber-500/15 text-amber-500" : "bg-emerald-500/15 text-emerald-500"
            )}>
              <HeartPulse className="size-6" />
            </div>
            <div>
              <h2 className="text-lg font-semibold flex items-center gap-2">
                {data.meta.maintenanceMode ? "Maintenance Mode Active" : "All Systems Operational"}
                <span className={cn(
                  "inline-flex size-2 rounded-full animate-pulse",
                  data.meta.maintenanceMode ? "bg-amber-500" : "bg-emerald-500"
                )} />
              </h2>
              <p className="text-sm text-muted-foreground mt-0.5">
                {data.meta.brandName} · {data.db.totalRecords.toLocaleString()} records · {data.db.tables.length} tables · {enabledFlags}/{data.featureFlags.length} features enabled
              </p>
            </div>
          </div>
          <Button variant="outline" size="sm" onClick={() => onNavigate("settings")}>
            <Wrench className="size-4" /> Configure
          </Button>
        </div>
      </div>

      {/* Top KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="card-lift hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary mb-3">
              <Database className="size-4.5" />
            </div>
            <p className="text-2xl font-bold">{formatNumber(data.db.totalRecords)}</p>
            <p className="text-xs text-muted-foreground">Total DB records</p>
          </CardContent>
        </Card>
        <Card className="card-lift hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-violet-500/10 text-violet-500 mb-3">
              <Server className="size-4.5" />
            </div>
            <p className="text-2xl font-bold">{data.db.tables.length}</p>
            <p className="text-xs text-muted-foreground">Database tables</p>
          </CardContent>
        </Card>
        <Card className="card-lift hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500 mb-3">
              <ToggleRight className="size-4.5" />
            </div>
            <p className="text-2xl font-bold">{enabledFlags}<span className="text-base text-muted-foreground">/{data.featureFlags.length}</span></p>
            <p className="text-xs text-muted-foreground">Features enabled</p>
          </CardContent>
        </Card>
        <Card className="card-lift hover:shadow-md">
          <CardContent className="p-4">
            <div className="flex size-9 items-center justify-center rounded-lg bg-amber-500/10 text-amber-500 mb-3">
              <UserCog className="size-4.5" />
            </div>
            <p className="text-2xl font-bold">{data.recentAdmins.length}</p>
            <p className="text-xs text-muted-foreground">Admin accounts</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* DB tables */}
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Database className="size-4 text-primary" /> Database Tables</CardTitle>
            <CardDescription>Record counts across the SQLite database</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              {data.db.tables.map((t, i) => (
                <div key={t.name} className="flex items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
                  <div className={cn("flex size-9 items-center justify-center rounded-lg text-xs font-bold", dbTableColors[i % dbTableColors.length])}>
                    {t.name.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium">{t.name}</p>
                    {t.breakdown ? (
                      <div className="flex flex-wrap gap-x-2 gap-y-0.5 mt-0.5">
                        {Object.entries(t.breakdown).slice(0, 3).map(([k, v]) => (
                          <span key={k} className="text-[10px] text-muted-foreground">
                            <span className="font-medium text-foreground">{v}</span> {k}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-muted-foreground">No breakdown</p>
                    )}
                  </div>
                  <span className="text-lg font-bold tabular-nums">{formatNumber(t.total)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Configuration summary */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="size-4 text-violet-500" /> Configuration</CardTitle>
            <CardDescription>Key site settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <ConfigRow icon={Wrench} label="Maintenance mode" value={data.meta.maintenanceMode ? "ON" : "Off"} danger={data.meta.maintenanceMode} />
            <ConfigRow icon={Bell} label="New signups" value={data.meta.newSignups ? "Allowed" : "Blocked"} />
            <ConfigRow icon={Calendar} label="Trial duration" value={`${data.meta.trialDays} days`} />
            <ConfigRow icon={IndianRupee} label="Monthly plan" value={`₹${data.meta.monthlyPrice}`} />
            <ConfigRow icon={IndianRupee} label="Yearly plan" value={`₹${data.meta.yearlyPrice}`} />
            <ConfigRow icon={IndianRupee} label="GST" value={`${data.meta.gstPercent}%`} />
            <ConfigRow icon={Activity} label="Currency" value={data.meta.currency} />
            <div className="pt-2 border-t border-border">
              <p className="text-[10px] text-muted-foreground">Last synced: {timeAgo(data.timestamp)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Feature flags + recent admins */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2"><ToggleLeft className="size-4 text-amber-500" /> Feature Flags</CardTitle>
              <CardDescription>Module availability for end users</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate("settings")}>Edit</Button>
          </CardHeader>
          <CardContent>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {data.featureFlags.map((f) => (
                <div key={f.key} className={cn(
                  "flex items-center justify-between rounded-lg border px-3 py-2",
                  f.enabled ? "border-emerald-500/20 bg-emerald-500/[0.03]" : "border-border bg-muted/20"
                )}>
                  <div className="flex items-center gap-2 min-w-0">
                    {f.enabled ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0" /> : <XCircle className="size-4 text-muted-foreground shrink-0" />}
                    <span className="text-sm truncate">{f.label}</span>
                  </div>
                  <Switch checked={f.enabled} disabled />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base flex items-center gap-2"><UserCog className="size-4 text-primary" /> Recent Admin Activity</CardTitle>
              <CardDescription>Latest admin logins</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => onNavigate("admins")}>View all</Button>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {data.recentAdmins.map((a) => (
                <div key={a.id} className="flex items-center gap-3 rounded-lg border border-border p-2.5 hover:bg-muted/30 transition-colors">
                  <Avatar className="size-9">
                    <AvatarFallback className={cn("text-xs font-semibold", a.role === "super_admin" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary")}>
                      {initials(a.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">{a.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{a.email}</p>
                  </div>
                  <div className="text-right">
                    <Badge variant="outline" className="text-[10px] capitalize">{a.role.replace("_", " ")}</Badge>
                    <p className="text-[10px] text-muted-foreground mt-0.5">{a.lastLoginAt ? timeAgo(a.lastLoginAt) : "never"}</p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

function ConfigRow({ icon: Icon, label, value, danger }: { icon: React.ElementType; label: string; value: string; danger?: boolean }) {
  return (
    <div className="flex items-center justify-between">
      <span className="flex items-center gap-2 text-sm text-muted-foreground">
        <Icon className="size-3.5" /> {label}
      </span>
      <span className={cn("text-sm font-semibold", danger ? "text-amber-500" : "text-foreground")}>{value}</span>
    </div>
  )
}
