"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { Database, Server, HardDrive, Activity, ChevronRight } from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { adminApi } from "@/lib/admin-api"
import { cn, formatNumber } from "@/lib/utils"
import type { ViewKey } from "@/components/admin/admin-app"

type SystemData = {
  db: {
    totalRecords: number
    tables: Array<{ name: string; total: number }>
  }
  meta: {
    maintenanceMode: boolean
    newSignups: boolean
    brandName: string
  }
  timestamp: string
}

export function SystemHealthWidget({ onNavigate }: { onNavigate: (v: ViewKey) => void }) {
  const [data, setData] = useState<SystemData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminApi.system().then((d) => setData(d as SystemData)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  return (
    <Card className="card-lift hover:shadow-md cursor-pointer animate-fade-in-up" onClick={() => onNavigate("system")}>
      <CardContent className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-500">
              <Server className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold">System Health</p>
              <p className="text-[10px] text-muted-foreground">Click for details</p>
            </div>
          </div>
          <ChevronRight className="size-4 text-muted-foreground" />
        </div>

        {loading ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        ) : data ? (
          <div className="space-y-2">
            {/* Status indicator */}
            <div className="flex items-center justify-between rounded-lg bg-muted/40 px-2.5 py-1.5">
              <span className="flex items-center gap-1.5 text-xs">
                <span className={cn(
                  "size-2 rounded-full",
                  data.meta.maintenanceMode ? "bg-amber-500" : "bg-emerald-500 animate-pulse"
                )} />
                <span className="font-medium">{data.meta.maintenanceMode ? "Maintenance" : "Operational"}</span>
              </span>
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Activity className="size-3" /> Live
              </span>
            </div>

            {/* Mini stats */}
            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border border-border p-2 text-center">
                <Database className="size-3.5 mx-auto text-muted-foreground mb-0.5" />
                <p className="text-sm font-bold tabular-nums">{formatNumber(data.db.totalRecords)}</p>
                <p className="text-[9px] text-muted-foreground uppercase">Records</p>
              </div>
              <div className="rounded-lg border border-border p-2 text-center">
                <HardDrive className="size-3.5 mx-auto text-muted-foreground mb-0.5" />
                <p className="text-sm font-bold tabular-nums">{data.db.tables.length}</p>
                <p className="text-[9px] text-muted-foreground uppercase">Tables</p>
              </div>
              <div className="rounded-lg border border-border p-2 text-center">
                <Server className="size-3.5 mx-auto text-muted-foreground mb-0.5" />
                <p className="text-sm font-bold tabular-nums">SQLite</p>
                <p className="text-[9px] text-muted-foreground uppercase">DB</p>
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">Failed to load</p>
        )}
      </CardContent>
    </Card>
  )
}
