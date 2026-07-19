"use client"

import * as React from "react"
import { useEffect, useState, useCallback } from "react"
import {
  CreditCard, Wallet, Globe, ShieldCheck, Zap, CheckCircle2, XCircle,
  AlertTriangle, Loader2, Settings as SettingsIcon, Eye, EyeOff, Lock,
  RefreshCw, Trash2, Rocket, Link2, Server, TrendingUp, IndianRupee,
  Copy, ExternalLink,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatCurrency, formatDateTime, timeAgo, formatNumber } from "@/lib/utils"

type PaymentConfig = {
  id: string
  gateway: string
  displayName: string
  apiKey: string | null
  apiSecret: string | null
  merchantId: string | null
  webhookSecret: string | null
  webhookUrl: string | null
  paymentLinkUrl: string | null
  successUrl: string | null
  failureUrl: string | null
  mode: string
  active: boolean
  currency: string
  supportedMethods: string | null
  lastSyncedAt: string | null
  lastSyncStatus: string | null
  lastSyncMessage: string | null
  createdAt: string
}

type Transaction = {
  id: string
  txnId: string | null
  orderId: string | null
  userEmail: string
  userName: string
  amount: number
  currency: string
  status: string
  method: string | null
  gateway: string | null
  description: string | null
  errorMsg: string | null
  syncedAt: string | null
  createdAt: string
}

type PaymentData = {
  configs: PaymentConfig[]
  activeConfigId: string | null
  isLive: boolean
  transactions: Transaction[]
  stats: {
    totalTxns: number
    captured: number
    failed: number
    refunded: number
    totalRevenue: number
    successRate: number
  }
}

type CheckResult = { name: string; status: "pass" | "fail" | "warn"; detail: string }

const gatewayIcons: Record<string, React.ElementType> = {
  razorpay: CreditCard,
  stripe: CreditCard,
  upi: Wallet,
  manual: SettingsIcon,
}

const statusStyles: Record<string, string> = {
  captured: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  failed: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
  refunded: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  created: "bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30",
  authorized: "bg-violet-500/15 text-violet-600 dark:text-violet-400 border-violet-500/30",
}

export function PaymentView({ isSuperAdmin }: { isSuperAdmin: boolean }) {
  const [data, setData] = useState<PaymentData | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<PaymentConfig | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [testing, setTesting] = useState<string | null>(null)
  const [testResults, setTestResults] = useState<{ configId: string; checks: CheckResult[]; message: string; readyForLive: boolean } | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const d = await adminApi.payment() as PaymentData
      setData(d)
    } catch { toast.error("Failed to load payment data") }
    finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load, refreshKey])
  function refresh() { setRefreshKey((k) => k + 1) }

  async function activate(id: string) {
    try {
      await adminApi.updatePaymentConfig(id, { active: true })
      toast.success("Payment gateway activated")
      refresh()
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed") }
  }

  async function toggleMode(config: PaymentConfig) {
    const newMode = config.mode === "test" ? "live" : "test"
    try {
      await adminApi.updatePaymentConfig(config.id, { mode: newMode })
      toast.success(`Switched to ${newMode} mode`)
      refresh()
    } catch (e) { toast.error(e instanceof Error ? e.message : "Failed") }
  }

  async function testConnection(config: PaymentConfig) {
    setTesting(config.id)
    setTestResults(null)
    try {
      const res = await adminApi.testPaymentConfig(config.id) as { checks: CheckResult[]; message: string; readyForLive: boolean }
      setTestResults({ configId: config.id, checks: res.checks, message: res.message, readyForLive: res.readyForLive })
      toast.success("Test completed")
      refresh()
    } catch (e) { toast.error(e instanceof Error ? e.message : "Test failed") }
    finally { setTesting(null) }
  }

  if (!isSuperAdmin) {
    return (
      <Card>
        <CardContent className="py-16 text-center">
          <Lock className="size-10 mx-auto text-muted-foreground/30 mb-3" />
          <p className="font-medium text-foreground">Super Admin Access Required</p>
          <p className="text-sm text-muted-foreground mt-0.5">Only super admins can manage payment configuration.</p>
        </CardContent>
      </Card>
    )
  }

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  const s = data.stats
  const activeConfig = data.configs.find((c) => c.id === data.activeConfigId)

  return (
    <div className="space-y-5">
      {/* Live status banner */}
      <Card className={cn(
        "border-2 animate-fade-in-up",
        data.isLive ? "border-emerald-500/30 bg-emerald-500/[0.03]" : "border-amber-500/30 bg-amber-500/[0.03]"
      )}>
        <CardContent className="p-5">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4">
              <div className={cn(
                "relative flex size-12 items-center justify-center rounded-xl",
                data.isLive ? "bg-emerald-500/10 text-emerald-500" : "bg-amber-500/10 text-amber-500"
              )}>
                <Rocket className="size-6" />
                {data.isLive && <span className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 animate-pulse ring-2 ring-background" />}
              </div>
              <div>
                <h2 className="text-lg font-semibold flex items-center gap-2">
                  {data.isLive ? "Payment Gateway Live" : "Payment Gateway in Test Mode"}
                  <Badge variant="outline" className={cn(
                    "text-[10px]",
                    data.isLive ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                  )}>
                    <span className={cn("size-1.5 rounded-full mr-1", data.isLive ? "bg-emerald-500 animate-pulse" : "bg-amber-500")} />
                    {data.isLive ? "LIVE" : "TEST"}
                  </Badge>
                </h2>
                <p className="text-sm text-muted-foreground mt-0.5">
                  {activeConfig ? (
                    <>Active gateway: <span className="font-medium text-foreground">{activeConfig.displayName}</span> · {activeConfig.currency}</>
                  ) : (
                    "No active payment gateway configured"
                  )}
                </p>
              </div>
            </div>
            {activeConfig && (
              <Button variant="outline" onClick={() => testConnection(activeConfig)} disabled={testing === activeConfig.id}>
                {testing === activeConfig.id ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
                Test Connection
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stats cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={TrendingUp} label="Total Revenue" value={formatCurrency(s.totalRevenue)} accent="text-emerald-500" bg="bg-emerald-500/10" sub={`${s.captured} captured`} />
        <StatCard icon={CreditCard} label="Transactions" value={formatNumber(s.totalTxns)} accent="text-primary" bg="bg-primary/10" sub={`${s.successRate}% success rate`} />
        <StatCard icon={XCircle} label="Failed" value={formatNumber(s.failed)} accent="text-rose-500" bg="bg-rose-500/10" />
        <StatCard icon={RefreshCw} label="Refunded" value={formatNumber(s.refunded)} accent="text-amber-500" bg="bg-amber-500/10" />
      </div>

      {/* Test results */}
      {testResults && (
        <Card className="border-violet-500/30 animate-fade-in-up">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="size-4 text-violet-500" /> Connection Test Results</CardTitle>
            <CardDescription>{testResults.message}</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {testResults.checks.map((c, i) => (
                <div key={i} className={cn(
                  "flex items-start gap-2 rounded-lg border p-3",
                  c.status === "pass" ? "border-emerald-500/20 bg-emerald-500/[0.03]" :
                  c.status === "fail" ? "border-rose-500/20 bg-rose-500/[0.03]" :
                  "border-amber-500/20 bg-amber-500/[0.03]"
                )}>
                  {c.status === "pass" ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0 mt-0.5" /> :
                   c.status === "fail" ? <XCircle className="size-4 text-rose-500 shrink-0 mt-0.5" /> :
                   <AlertTriangle className="size-4 text-amber-500 shrink-0 mt-0.5" />}
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{c.detail}</p>
                  </div>
                </div>
              ))}
            </div>
            {testResults.readyForLive && (
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
                <Rocket className="size-5 text-emerald-500" />
                <div className="flex-1">
                  <p className="text-sm font-medium text-emerald-600 dark:text-emerald-400">Ready to go live!</p>
                  <p className="text-xs text-muted-foreground">All checks passed. Switch to live mode when you're ready to accept real payments.</p>
                </div>
                {activeConfig && (
                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => toggleMode(activeConfig)}>
                    <Rocket className="size-3.5" /> Go Live
                  </Button>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Payment configs */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2"><CreditCard className="size-4 text-primary" /> Payment Gateways</CardTitle>
            <CardDescription>Configure and manage payment receiving links & APIs</CardDescription>
          </div>
          <Button size="sm" onClick={() => { setEditing(null); setShowForm(true) }}>
            <SettingsIcon className="size-3.5" /> Add Gateway
          </Button>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {data.configs.map((c) => {
              const Icon = gatewayIcons[c.gateway] || CreditCard
              return (
                <div key={c.id} className={cn(
                  "rounded-lg border p-4 transition-colors",
                  c.active ? "border-primary/30 bg-primary/[0.03]" : "border-border"
                )}>
                  <div className="flex items-start gap-4 flex-wrap">
                    <div className={cn(
                      "flex size-11 items-center justify-center rounded-xl shrink-0",
                      c.active ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
                    )}>
                      <Icon className="size-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="font-semibold">{c.displayName}</p>
                        <Badge variant="outline" className="text-[10px] capitalize">{c.gateway}</Badge>
                        <Badge variant="outline" className={cn(
                          "text-[10px] capitalize",
                          c.mode === "live" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30" : "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30"
                        )}>
                          {c.mode}
                        </Badge>
                        {c.active && <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/30">Active</Badge>}
                      </div>
                      <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1 text-xs text-muted-foreground">
                        {c.apiKey && <span className="flex items-center gap-1"><Lock className="size-3" /> Key: <code className="font-mono">{c.apiKey.slice(0, 12)}...</code></span>}
                        {c.paymentLinkUrl && <span className="flex items-center gap-1 truncate"><Link2 className="size-3" /> <code className="font-mono truncate">{c.paymentLinkUrl.slice(0, 40)}</code></span>}
                        {c.webhookUrl && <span className="flex items-center gap-1 truncate"><Server className="size-3" /> <code className="font-mono truncate">{c.webhookUrl.slice(0, 40)}</code></span>}
                        {c.currency && <span className="flex items-center gap-1"><IndianRupee className="size-3" /> {c.currency}</span>}
                      </div>
                      {c.lastSyncedAt && (
                        <p className="mt-1.5 text-[10px] text-muted-foreground">
                          Last test: {timeAgo(c.lastSyncedAt)} ·
                          <span className={cn(
                            "ml-1 font-medium",
                            c.lastSyncStatus === "success" ? "text-emerald-500" : c.lastSyncStatus === "failed" ? "text-rose-500" : "text-amber-500"
                          )}>{c.lastSyncStatus}</span>
                          {c.lastSyncMessage && ` — ${c.lastSyncMessage}`}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {!c.active && (
                        <Button variant="outline" size="sm" onClick={() => activate(c.id)} title="Activate this gateway">
                          <Zap className="size-3.5" /> Activate
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => testConnection(c)} disabled={testing === c.id} title="Test connection">
                        {testing === c.id ? <Loader2 className="size-4 animate-spin" /> : <ShieldCheck className="size-4" />}
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => { setEditing(c); setShowForm(true) }} title="Edit">
                        <SettingsIcon className="size-4" />
                      </Button>
                      {!c.active && (
                        <Button variant="ghost" size="icon" className="size-8 text-rose-500" onClick={async () => {
                          if (!confirm(`Delete ${c.displayName}?`)) return
                          try { await adminApi.deletePaymentConfig(c.id); toast.success("Deleted"); refresh() }
                          catch (e) { toast.error(e instanceof Error ? e.message : "Failed") }
                        }} title="Delete">
                          <Trash2 className="size-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  {/* Mode toggle */}
                  {c.active && (
                    <div className="mt-3 pt-3 border-t border-border flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Switch checked={c.mode === "live"} onCheckedChange={() => toggleMode(c)} />
                        <span className="text-sm font-medium">{c.mode === "live" ? "Live Mode (real payments)" : "Test Mode (sandbox)"}</span>
                      </div>
                      {c.mode === "live" ? (
                        <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
                          <span className="size-1.5 rounded-full bg-emerald-500 mr-1 animate-pulse" /> Accepting real payments
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">Switch to live when ready to accept real payments</span>
                      )}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </CardContent>
      </Card>

      {/* Recent transactions */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="size-4 text-primary" /> Recent Transactions</CardTitle>
            <CardDescription>Synced from the main application</CardDescription>
          </div>
          <Button variant="ghost" size="sm" onClick={refresh}>
            <RefreshCw className="size-3.5" />
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm table-zebra">
              <thead className="border-b border-border bg-muted/40">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium text-muted-foreground">Order ID</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">User</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Amount</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Method</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Status</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.transactions.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">No transactions yet.</td></tr>
                ) : (
                  data.transactions.map((t) => (
                    <tr key={t.id} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs">{t.orderId || "—"}</td>
                      <td className="px-4 py-3">
                        <p className="font-medium truncate max-w-40">{t.userName}</p>
                        <p className="text-xs text-muted-foreground truncate max-w-40">{t.userEmail}</p>
                      </td>
                      <td className="px-4 py-3 font-semibold">{formatCurrency(t.amount / 100)}</td>
                      <td className="px-4 py-3 capitalize">{t.method || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={cn("text-xs capitalize", statusStyles[t.status] || "")}>{t.status}</Badge>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground text-xs">{formatDateTime(t.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <PaymentConfigForm open={showForm} onOpenChange={setShowForm} editing={editing} onSaved={refresh} />
    </div>
  )
}

function StatCard({ icon: Icon, label, value, accent, bg, sub }: { icon: React.ElementType; label: string; value: string; accent: string; bg: string; sub?: string }) {
  return (
    <Card className="card-lift hover:shadow-md">
      <CardContent className="p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className={cn("flex size-7 items-center justify-center rounded-lg", bg, accent)}>
            <Icon className="size-3.5" />
          </div>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</span>
        </div>
        <p className="text-xl font-bold tabular-nums">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  )
}

function PaymentConfigForm({ open, onOpenChange, editing, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; editing: PaymentConfig | null; onSaved: () => void }) {
  const [gateway, setGateway] = useState("razorpay")
  const [displayName, setDisplayName] = useState("")
  const [apiKey, setApiKey] = useState("")
  const [apiSecret, setApiSecret] = useState("")
  const [merchantId, setMerchantId] = useState("")
  const [webhookSecret, setWebhookSecret] = useState("")
  const [webhookUrl, setWebhookUrl] = useState("")
  const [paymentLinkUrl, setPaymentLinkUrl] = useState("")
  const [successUrl, setSuccessUrl] = useState("")
  const [failureUrl, setFailureUrl] = useState("")
  const [mode, setMode] = useState("test")
  const [currency, setCurrency] = useState("INR")
  const [showSecret, setShowSecret] = useState(false)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setGateway(editing?.gateway || "razorpay")
      setDisplayName(editing?.displayName || "")
      setApiKey(editing?.apiKey?.replace(/••••••••/g, "") || "")
      setApiSecret("")
      setMerchantId(editing?.merchantId || "")
      setWebhookSecret("")
      setWebhookUrl(editing?.webhookUrl || "")
      setPaymentLinkUrl(editing?.paymentLinkUrl || "")
      setSuccessUrl(editing?.successUrl || "")
      setFailureUrl(editing?.failureUrl || "")
      setMode(editing?.mode || "test")
      setCurrency(editing?.currency || "INR")
    }
  }, [open, editing])

  async function submit() {
    if (!displayName) { toast.error("Display name required"); return }
    setLoading(true)
    try {
      const data: Record<string, unknown> = {
        gateway, displayName, webhookUrl, paymentLinkUrl, successUrl, failureUrl, mode, currency, merchantId,
      }
      // Only update keys if provided (don't overwrite with empty)
      if (apiKey) data.apiKey = apiKey
      if (apiSecret) data.apiSecret = apiSecret
      if (webhookSecret) data.webhookSecret = webhookSecret

      if (editing) {
        await adminApi.updatePaymentConfig(editing.id, data)
        toast.success("Payment config updated")
      } else {
        await adminApi.createPaymentConfig(data)
        toast.success("Payment config created")
      }
      onSaved()
      onOpenChange(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><CreditCard className="size-5 text-primary" /> {editing ? "Edit Payment Gateway" : "Add Payment Gateway"}</DialogTitle>
          <DialogDescription>Configure the payment receiving API that the main app uses.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Gateway</Label>
              <Select value={gateway} onValueChange={setGateway}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="razorpay">Razorpay</SelectItem>
                  <SelectItem value="stripe">Stripe</SelectItem>
                  <SelectItem value="upi">UPI Direct</SelectItem>
                  <SelectItem value="manual">Manual</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Display Name *</Label>
              <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="e.g. Razorpay India" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>API Key / Key ID</Label>
              <Input value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="rzp_test_..." className="font-mono text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label>API Secret {editing && <span className="text-[10px] text-muted-foreground">(leave blank to keep)</span>}</Label>
              <div className="relative">
                <Input type={showSecret ? "text" : "password"} value={apiSecret} onChange={(e) => setApiSecret(e.target.value)} placeholder="••••••••" className="font-mono text-xs pr-9" />
                <button type="button" onClick={() => setShowSecret((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                  {showSecret ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Merchant ID</Label>
              <Input value={merchantId} onChange={(e) => setMerchantId(e.target.value)} placeholder="MERCHANT_XXX" className="font-mono text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label>Webhook Secret {editing && <span className="text-[10px] text-muted-foreground">(blank = keep)</span>}</Label>
              <Input type="password" value={webhookSecret} onChange={(e) => setWebhookSecret(e.target.value)} placeholder="••••••••" className="font-mono text-xs" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><Link2 className="size-3.5" /> Payment Link URL</Label>
            <Input value={paymentLinkUrl} onChange={(e) => setPaymentLinkUrl(e.target.value)} placeholder="https://api.razorpay.com/v1/payment_links" className="font-mono text-xs" />
            <p className="text-[10px] text-muted-foreground">The URL the main app calls to initiate payments</p>
          </div>

          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><Server className="size-3.5" /> Webhook URL</Label>
            <Input value={webhookUrl} onChange={(e) => setWebhookUrl(e.target.value)} placeholder="https://yourapp.com/api/payment/webhook" className="font-mono text-xs" />
            <p className="text-[10px] text-muted-foreground">Your endpoint that receives payment status from the gateway</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Success URL</Label>
              <Input value={successUrl} onChange={(e) => setSuccessUrl(e.target.value)} placeholder="https://yourapp.com/payment/success" className="font-mono text-xs" />
            </div>
            <div className="space-y-1.5">
              <Label>Failure URL</Label>
              <Input value={failureUrl} onChange={(e) => setFailureUrl(e.target.value)} placeholder="https://yourapp.com/payment/failure" className="font-mono text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Mode</Label>
              <Select value={mode} onValueChange={setMode}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="test">Test (Sandbox)</SelectItem>
                  <SelectItem value="live">Live (Real Payments)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="INR">INR (₹)</SelectItem>
                  <SelectItem value="USD">USD ($)</SelectItem>
                  <SelectItem value="EUR">EUR (€)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            {editing ? "Save changes" : "Add gateway"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
