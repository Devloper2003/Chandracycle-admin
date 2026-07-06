"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { Clock, ChevronRight, Crown, MapPin } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { adminApi } from "@/lib/admin-api"
import { cn, timeAgo, initials } from "@/lib/utils"
import { AccountStatusBadge, TierBadge } from "@/components/admin/status-badges"
import type { ViewKey } from "@/components/admin/admin-app"

type RecentUser = {
  id: string
  email: string
  name: string | null
  city: string | null
  authProvider: string
  subscriptionTier: string
  subscriptionStatus: string
  accountStatus: string
  lastLoginAt: string | null
  createdAt: string
}

export function RecentUsersWidget({ onNavigate, onOpenUser }: { onNavigate: (v: ViewKey) => void; onOpenUser: (id: string) => void }) {
  const [users, setUsers] = useState<RecentUser[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminApi.recentUsers()
      .then((d) => setUsers((d as { users: RecentUser[] }).users || []))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  return (
    <Card className="animate-fade-in-up">
      <CardHeader className="pb-2 flex flex-row items-center justify-between">
        <div>
          <CardTitle className="text-base flex items-center gap-2">
            <Clock className="size-4 text-emerald-500" /> Recently Active Users
          </CardTitle>
          <CardDescription>Users who logged in within the last 24 hours</CardDescription>
        </div>
        <Button variant="ghost" size="sm" onClick={() => onNavigate("users")}>
          View all <ChevronRight className="size-4" />
        </Button>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="size-9 rounded-full" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-40" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <Skeleton className="h-5 w-16" />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            <Clock className="size-8 mx-auto opacity-30 mb-2" />
            <p className="text-sm">No users active in the last 24 hours.</p>
          </div>
        ) : (
          <div className="space-y-1">
            {users.map((u) => (
              <button
                key={u.id}
                onClick={() => onOpenUser(u.id)}
                className="w-full flex items-center gap-3 rounded-lg p-2 hover:bg-muted/40 transition-colors group text-left"
              >
                <div className="relative shrink-0">
                  <Avatar className="size-9">
                    <AvatarFallback className={cn("text-xs font-semibold", u.subscriptionTier === "premium" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary")}>
                      {initials(u.name)}
                    </AvatarFallback>
                  </Avatar>
                  <span className="absolute -bottom-0.5 -right-0.5 size-3 rounded-full bg-emerald-500 ring-2 ring-background" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-medium truncate">{u.name || "Unnamed"}</span>
                    {u.subscriptionTier === "premium" && <Crown className="size-3 text-amber-500 shrink-0" />}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground">
                    <span className="truncate">{u.email}</span>
                    {u.city && <span className="flex items-center gap-0.5 shrink-0"><MapPin className="size-3" />{u.city}</span>}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20">
                    <span className="size-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" />
                    {timeAgo(u.lastLoginAt)}
                  </Badge>
                  <TierBadge tier={u.subscriptionTier} />
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
