"use client"

import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"

const accountStatusStyles: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  suspended: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  banned: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  pending: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
}

const subStatusStyles: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  trialing: "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30",
  expired: "bg-zinc-500/15 text-zinc-500 dark:text-zinc-400 border-zinc-500/30",
  cancelled: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  suspended: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  none: "bg-zinc-500/10 text-zinc-500 dark:text-zinc-500 border-zinc-500/20",
}

export function AccountStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("capitalize font-medium border", accountStatusStyles[status] || "bg-muted text-muted-foreground border-border")}>
      <span className="size-1.5 rounded-full bg-current mr-1.5" />
      {status}
    </Badge>
  )
}

export function SubStatusBadge({ status }: { status: string }) {
  return (
    <Badge variant="outline" className={cn("capitalize font-medium border", subStatusStyles[status] || "bg-muted text-muted-foreground border-border")}>
      <span className="size-1.5 rounded-full bg-current mr-1.5" />
      {status}
    </Badge>
  )
}

export function TierBadge({ tier }: { tier: string }) {
  if (tier === "premium") {
    return (
      <Badge variant="outline" className="bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30 font-semibold capitalize">
        ★ {tier}
      </Badge>
    )
  }
  return (
    <Badge variant="outline" className="bg-muted text-muted-foreground border-border capitalize font-medium">
      {tier}
    </Badge>
  )
}

export function ProviderBadge({ provider }: { provider: string }) {
  const styles: Record<string, string> = {
    email: "bg-muted text-muted-foreground border-border",
    google: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/30",
    apple: "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300 border-zinc-500/30",
  }
  const labels: Record<string, string> = { email: "Email", google: "Google", apple: "Apple" }
  return (
    <Badge variant="outline" className={cn("font-medium border capitalize", styles[provider] || styles.email)}>
      {labels[provider] || provider}
    </Badge>
  )
}
