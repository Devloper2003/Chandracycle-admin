"use client"

import * as React from "react"
import { useEffect, useState, useCallback } from "react"
import {
  Search, ChevronLeft, ChevronRight, CreditCard, Play, Pause, Ban,
  RotateCcw, Crown, Receipt, Loader2, X, TrendingUp, Calendar,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatCurrency, formatDate, formatDateTime, initials } from "@/lib/utils"
import { SubStatusBadge, TierBadge } from "@/components/admin/status-badges"

// Past-tense labels for subscription actions (avoid "refundd", "cancelld" etc.)
const ACTION_LABELS: Record<string, string> = {
  activate: "activated",
  suspend: "suspended",
  cancel: "cancelled",
  refund: "refunded",
}
function actionLabel(action: string): string {
  return ACTION_LABELS[action] || `${action}d`
}

type Sub = {
  id: string
  plan: string
  tier: string
  amount: number
  gst: number
  total: number
  currency: string
  status: string
  startDate: string
  endDate: string
  paymentMethod: string | null
  transactionId: string | null
  invoiceId: string | null
  createdAt: string
  user: { id: string; email: string; name: string | null }
}

const paymentMethodLabels: Record<string, string> = {
  upi: "UPI", card: "Card", netbanking: "Net Banking", wallet: "Wallet",
  google_pay: "Google Pay", apple_pay: "Apple Pay", admin_grant: "Admin Grant",
}

export function SubscriptionsView() {
  const [subs, setSubs] = useState<Sub[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [plan, setPlan] = useState("all")
  const [refreshKey, setRefreshKey] = useState(0)
  const [stats, setStats] = useState<{ active: number; mrr: number; refunded: number; totalRevenue: number; activeMonthly: number; activeYearly: number } | null>(null)

  useEffect(() => {
    adminApi.analytics().then((d) => {
      const data = d as { kpis: { activeSubs: number; mrr: number; totalRevenue: number }; planRevenue: Array<{ plan: string; count: number }> }
      setStats({
        active: data.kpis.activeSubs,
        mrr: data.kpis.mrr,
        refunded: 0,
        totalRevenue: data.kpis.totalRevenue,
        activeMonthly: data.planRevenue.find((p) => p.plan === "Monthly")?.count ?? 0,
        activeYearly: data.planRevenue.find((p) => p.plan === "Yearly")?.count ?? 0,
      })
    }).catch(() => {})
  }, [refreshKey])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.subscriptions({ search, status, plan, page, pageSize: 15 }) as { subscriptions: Sub[]; total: number; totalPages: number }
      setSubs(data.subscriptions)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } catch {
      toast.error("Failed to load subscriptions")
    } finally {
      setLoading(false)
    }
  }, [search, status, plan, page])

  useEffect(() => { load() }, [load, refreshKey])

  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load() }, 350)
    return () => clearTimeout(t)
  }, [search])
  useEffect(() => { setPage(1) }, [status, plan])

  function refresh() { setRefreshKey((k) => k + 1) }

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search by email, name, txn id, invoice..." className="pl-9" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All status</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                  <SelectItem value="refunded">Refunded</SelectItem>
                </SelectContent>
              </Select>
              <Select value={plan} onValueChange={setPlan}>
                <SelectTrigger className="w-[120px]"><SelectValue placeholder="Plan" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All plans</SelectItem>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="yearly">Yearly</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={() => { setSearch(""); setStatus("all"); setPlan("all") }} variant="outline" size="icon"><X className="size-4" /></Button>
            </div>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{total} subscriptions {loading && "· loading..."}</span>
            <span>Page {page} of {Math.max(1, totalPages)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Mini stats */}
      {stats && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-border p-3 hover:bg-muted/20 transition-colors">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <div className="flex size-6 items-center justify-center rounded bg-emerald-500/10 text-emerald-500"><CreditCard className="size-3.5" /></div>
              Active Subs
            </div>
            <p className="text-xl font-bold tabular-nums">{stats.active}</p>
          </div>
          <div className="rounded-lg border border-border p-3 hover:bg-muted/20 transition-colors">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <div className="flex size-6 items-center justify-center rounded bg-primary/10 text-primary"><TrendingUp className="size-3.5" /></div>
              MRR
            </div>
            <p className="text-xl font-bold tabular-nums">{formatCurrency(stats.mrr)}</p>
          </div>
          <div className="rounded-lg border border-border p-3 hover:bg-muted/20 transition-colors">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <div className="flex size-6 items-center justify-center rounded bg-violet-500/10 text-violet-500"><Crown className="size-3.5" /></div>
              Total Revenue
            </div>
            <p className="text-xl font-bold tabular-nums">{formatCurrency(stats.totalRevenue)}</p>
          </div>
          <div className="rounded-lg border border-border p-3 hover:bg-muted/20 transition-colors">
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <div className="flex size-6 items-center justify-center rounded bg-amber-500/10 text-amber-500"><Calendar className="size-3.5" /></div>
              M / Y Plans
            </div>
            <p className="text-xl font-bold tabular-nums">{stats.activeMonthly}<span className="text-sm text-muted-foreground"> / {stats.activeYearly}</span></p>
          </div>
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm table-zebra">
              <thead className="border-b border-border bg-muted/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium text-muted-foreground">User</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Plan</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Amount</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Payment</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Period</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && subs.length === 0 ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-b border-border/50"><td colSpan={7} className="px-4 py-3"><div className="h-9 animate-pulse rounded bg-muted" /></td></tr>
                  ))
                ) : subs.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No subscriptions found.</td></tr>
                ) : (
                  subs.map((s) => (
                    <tr key={s.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9">
                            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials(s.user.name)}</AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-medium truncate">{s.user.name || "Unnamed"}</p>
                            <p className="text-xs text-muted-foreground truncate">{s.user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <span className="capitalize font-medium">{s.plan}</span>
                          <TierBadge tier={s.tier} />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold">{formatCurrency(s.total, s.currency)}</p>
                        <p className="text-xs text-muted-foreground">incl. ₹{s.gst} GST</p>
                      </td>
                      <td className="px-4 py-3"><SubStatusBadge status={s.status} /></td>
                      <td className="px-4 py-3 hidden md:table-cell">
                        <p className="text-sm">{paymentMethodLabels[s.paymentMethod || ""] || s.paymentMethod || "—"}</p>
                        <p className="text-xs text-muted-foreground font-mono">{s.transactionId}</p>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">
                        <p className="text-xs">{formatDate(s.startDate)}</p>
                        <p className="text-xs">→ {formatDate(s.endDate)}</p>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <SubscriptionActions sub={s} onChanged={refresh} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">Showing {subs.length} of {total}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}><ChevronLeft className="size-4" /> Prev</Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>Next <ChevronRight className="size-4" /></Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function SubscriptionActions({ sub, onChanged }: { sub: Sub; onChanged: () => void }) {
  const [reason, setReason] = useState("")
  const [dialogAction, setDialogAction] = useState<string | null>(null)

  async function run(action: string, withReason?: boolean) {
    if (withReason) { setDialogAction(action); return }
    try {
      await adminApi.subscriptionAction(sub.id, action)
      toast.success(`Subscription ${actionLabel(action)}`)
      onChanged()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  async function confirmAction() {
    if (!dialogAction) return
    try {
      await adminApi.subscriptionAction(sub.id, dialogAction, reason)
      toast.success(`Subscription ${actionLabel(dialogAction)}`)
      onChanged()
      setDialogAction(null); setReason("")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="sm">Actions</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => run("activate")} disabled={sub.status === "active"}>
            <Play className="size-4 text-emerald-500" /> Activate service
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => run("suspend")} disabled={sub.status === "suspended"}>
            <Pause className="size-4 text-amber-500" /> Suspend service
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => run("cancel", true)} disabled={sub.status === "cancelled"}>
            <Ban className="size-4 text-rose-500" /> Cancel
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => run("refund", true)} disabled={sub.status === "refunded"}>
            <RotateCcw className="size-4 text-violet-500" /> Issue refund
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={!!dialogAction} onOpenChange={(o) => !o && setDialogAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {dialogAction === "refund" ? <RotateCcw className="size-5 text-violet-500" /> : <Ban className="size-5 text-rose-500" />}
              {dialogAction === "refund" ? "Issue refund" : "Cancel subscription"}
            </DialogTitle>
            <DialogDescription>
              {dialogAction === "refund"
                ? `This will refund ${formatCurrency(sub.total, sub.currency)} to ${sub.user.email} and cancel the subscription.`
                : `This will cancel the subscription for ${sub.user.email}.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label>Reason / note</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason for this action..." rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogAction(null)}>Cancel</Button>
            <Button variant={dialogAction === "refund" ? "default" : "destructive"} onClick={confirmAction}>
              {dialogAction === "refund" ? "Issue refund" : "Cancel subscription"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
