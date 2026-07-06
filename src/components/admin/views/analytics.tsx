"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  TrendingUp, TrendingDown, IndianRupee, Users, Repeat, Target,
  MapPin, Loader2, Crown, Activity, ArrowUpRight,
} from "lucide-react"
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { adminApi } from "@/lib/admin-api"
import { formatCurrency, formatNumber, cn } from "@/lib/utils"

type Analytics = {
  kpis: {
    arpu: number
    mrr: number
    arr: number
    churnRate: number
    conversionRate: number
    trialingUsers: number
    activeSubs: number
    cancelledRecent: number
    totalRevenue: number
  }
  planRevenue: Array<{ plan: string; revenue: number; count: number }>
  topCities: Array<{ city: string; total: number; premium: number; premiumRate: number }>
  authProviders: Array<{ name: string; value: number; color: string }>
  revenueByMonth: Array<{ month: string; revenue: number; count: number }>
  signupsByMonth: Array<{ month: string; total: number; premium: number }>
  cohorts: Array<{
    cohort: string
    size: number
    retention: Array<{ month: number; pct: number; count: number }>
    premiumRate: number
  }>
  forecast: Array<{ month: string; projected: number; lower: number; upper: number }>
  forecastAssumptions: {
    monthlyChurnRate: number
    trialConversionRate: number
    avgMrrPerSub: number
    currentActiveSubs: number
    currentTrialing: number
  }
}

const PIE_COLORS = ["#e11d63", "#8b5cf6", "#f59e0b", "#10b981", "#06b6d4", "#64748b"]

export function AnalyticsView() {
  const [data, setData] = useState<Analytics | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    adminApi.analytics().then((d) => setData(d as Analytics)).catch(() => {}).finally(() => setLoading(false))
  }, [])

  if (loading || !data) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-80" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  const k = data.kpis
  const kpiCards = [
    { label: "ARPU", value: formatCurrency(k.arpu), icon: IndianRupee, accent: "text-emerald-500", bg: "bg-emerald-500/10", sub: "Avg revenue per paying user" },
    { label: "MRR", value: formatCurrency(k.mrr), icon: TrendingUp, accent: "text-primary", bg: "bg-primary/10", sub: "Monthly recurring revenue" },
    { label: "ARR", value: formatCurrency(k.arr), icon: Activity, accent: "text-violet-500", bg: "bg-violet-500/10", sub: "Annualized run rate" },
    { label: "Churn Rate", value: `${k.churnRate}%`, icon: TrendingDown, accent: "text-rose-500", bg: "bg-rose-500/10", sub: `${k.cancelledRecent} cancelled in 30d`, negative: true },
    { label: "Trial → Paid", value: `${k.conversionRate}%`, icon: Target, accent: "text-amber-500", bg: "bg-amber-500/10", sub: "Conversion rate" },
    { label: "Trialing Now", value: formatNumber(k.trialingUsers), icon: Repeat, accent: "text-sky-500", bg: "bg-sky-500/10", sub: "Potential conversions" },
    { label: "Active Subs", value: formatNumber(k.activeSubs), icon: Crown, accent: "text-amber-500", bg: "bg-amber-500/10", sub: "Currently paying" },
    { label: "Total Revenue", value: formatCurrency(k.totalRevenue), icon: IndianRupee, accent: "text-emerald-500", bg: "bg-emerald-500/10", sub: "Lifetime" },
  ]

  return (
    <div className="space-y-5">
      {/* KPI cards */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpiCards.map((c) => (
          <Card key={c.label} className="overflow-hidden hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <div className={cn("flex size-9 items-center justify-center rounded-lg", c.bg, c.accent)}>
                  <c.icon className="size-4.5" />
                </div>
                {c.negative && c.value !== "0%" && (
                  <Badge variant="outline" className="text-[10px] text-rose-500 border-rose-500/30">
                    <ArrowUpRight className="size-2.5" /> watch
                  </Badge>
                )}
              </div>
              <p className="mt-3 text-xl font-bold tracking-tight">{c.value}</p>
              <p className="text-xs font-medium text-foreground">{c.label}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{c.sub}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Revenue + signups trend */}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><IndianRupee className="size-4 text-emerald-500" /> Revenue & New Subs</CardTitle>
            <CardDescription>Monthly trend · last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={data.revenueByMonth} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                <XAxis dataKey="month" tickFormatter={(m) => new Date(m + "-01").toLocaleDateString("en-IN", { month: "short" })} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
                <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={(v: number, name: string) => name === "revenue" ? [formatCurrency(v), "Revenue"] : [v, "New subs"]} labelFormatter={(m) => new Date((m as string) + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" })} />
                <Area yAxisId="left" type="monotone" dataKey="revenue" stroke="#10b981" strokeWidth={2} fill="url(#revGrad)" name="revenue" />
                <Line yAxisId="right" type="monotone" dataKey="count" stroke="#e11d63" strokeWidth={2} dot={{ r: 3 }} name="count" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Users className="size-4 text-primary" /> Signups vs Premium</CardTitle>
            <CardDescription>New users per month · last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <BarChart data={data.signupsByMonth} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                <XAxis dataKey="month" tickFormatter={(m) => new Date(m + "-01").toLocaleDateString("en-IN", { month: "short" })} tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} labelFormatter={(m) => new Date((m as string) + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" })} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="total" fill="#e11d63" radius={[4, 4, 0, 0]} name="Total signups" />
                <Bar dataKey="premium" fill="#f59e0b" radius={[4, 4, 0, 0]} name="Premium" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Bottom row: cities, plan revenue, auth providers */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Top cities */}
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><MapPin className="size-4 text-primary" /> Top Cities</CardTitle>
            <CardDescription>By user count & premium rate</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2.5">
              {data.topCities.map((c, i) => (
                <div key={c.city} className="flex items-center gap-3">
                  <span className="flex size-6 items-center justify-center rounded-md bg-muted text-xs font-semibold text-muted-foreground">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium truncate">{c.city}</span>
                      <span className="text-xs text-muted-foreground">{c.total} users</span>
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className="h-full rounded-full bg-amber-500" style={{ width: `${c.premiumRate}%` }} />
                      </div>
                      <span className="text-[10px] text-amber-500 font-medium w-8 text-right">{c.premiumRate}%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Plan revenue */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Crown className="size-4 text-amber-500" /> Active Plan Revenue</CardTitle>
            <CardDescription>Currently active subscriptions</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={180}>
              <PieChart>
                <Pie data={data.planRevenue} dataKey="revenue" nameKey="plan" cx="50%" cy="50%" innerRadius={45} outerRadius={75} paddingAngle={2}>
                  {data.planRevenue.map((_, i) => <Cell key={i} fill={i === 0 ? "#e11d63" : "#8b5cf6"} />)}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} formatter={(v: number) => formatCurrency(v)} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-2 space-y-1.5">
              {data.planRevenue.map((p, i) => (
                <div key={p.plan} className="flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2">
                    <span className="size-2.5 rounded-full" style={{ background: i === 0 ? "#e11d63" : "#8b5cf6" }} />
                    {p.plan}
                    <span className="text-xs text-muted-foreground">({p.count})</span>
                  </span>
                  <span className="font-semibold">{formatCurrency(p.revenue)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Auth providers */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2"><Activity className="size-4 text-violet-500" /> Auth Methods</CardTitle>
            <CardDescription>How users sign in</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {data.authProviders.map((p, i) => {
                const total = data.authProviders.reduce((a, b) => a + b.value, 0) || 1
                const pct = Math.round((p.value / total) * 100)
                return (
                  <div key={p.name}>
                    <div className="flex items-center justify-between text-sm mb-1">
                      <span className="font-medium">{p.name}</span>
                      <span className="text-muted-foreground">{p.value} · {pct}%</span>
                    </div>
                    <div className="h-2.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: PIE_COLORS[i % PIE_COLORS.length] }} />
                    </div>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 pt-4 border-t border-border text-center">
              <p className="text-2xl font-bold">{formatNumber(data.authProviders.reduce((a, b) => a + b.value, 0))}</p>
              <p className="text-xs text-muted-foreground">Total registered users</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Cohort retention grid */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base flex items-center gap-2"><Activity className="size-4 text-primary" /> Cohort Retention</CardTitle>
          <CardDescription>% of users still active by months since signup · last 6 monthly cohorts</CardDescription>
        </CardHeader>
        <CardContent>
          {data.cohorts.length === 0 || data.cohorts.every((c) => c.size === 0) ? (
            <div className="py-10 text-center text-muted-foreground">
              <Activity className="size-8 mx-auto opacity-30 mb-2" />
              <p className="text-sm">No cohort data available for this period.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground">Cohort</th>
                    <th className="text-right px-3 py-2 font-medium text-muted-foreground">Size</th>
                    <th className="text-right px-3 py-2 font-medium text-muted-foreground">Premium</th>
                    {[0, 1, 2, 3, 4, 5].map((m) => (
                      <th key={m} className="text-center px-3 py-2 font-medium text-muted-foreground">M{m}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.cohorts.map((c) => {
                    const maxMonths = c.retention.length
                    return (
                      <tr key={c.cohort} className="border-b border-border/50 hover:bg-muted/30 transition-colors">
                        <td className="px-3 py-2.5 font-medium">
                          {new Date(c.cohort + "-01").toLocaleDateString("en-IN", { month: "short", year: "numeric" })}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{c.size}</td>
                        <td className="px-3 py-2.5 text-right">
                          <span className="inline-flex items-center gap-1 text-amber-500 text-xs font-medium">
                            <Crown className="size-3" /> {c.premiumRate}%
                          </span>
                        </td>
                        {[0, 1, 2, 3, 4, 5].map((m) => {
                          const cell = c.retention[m]
                          if (!cell || m >= maxMonths) {
                            return <td key={m} className="px-3 py-2.5 text-center text-muted-foreground/30">—</td>
                          }
                          const pct = cell.pct
                          // Heatmap color: green high, amber mid, rose low
                          const bg = pct >= 75 ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : pct >= 50 ? "bg-amber-500/15 text-amber-600 dark:text-amber-400"
                            : pct >= 25 ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            : "bg-rose-500/20 text-rose-600 dark:text-rose-400"
                          return (
                            <td key={m} className="px-1.5 py-2.5 text-center">
                              <div className={cn("rounded-md py-1.5 px-2 font-semibold tabular-nums", bg)} title={`${cell.count} of ${c.size} users active`}>
                                {pct}%
                              </div>
                            </td>
                          )
                        })}
                      </tr>
                    )
                  })}
                </tbody>
              </table>
              <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                <span>Retention = users with active account status</span>
                <div className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-emerald-500/40" /> ≥75%</span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-amber-500/40" /> 50–74%</span>
                  <span className="flex items-center gap-1.5"><span className="size-2.5 rounded bg-rose-500/40" /> &lt;50%</span>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Revenue forecast */}
      <Card>
        <CardHeader className="pb-2 flex flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base flex items-center gap-2"><TrendingUp className="size-4 text-emerald-500" /> Revenue Forecast</CardTitle>
            <CardDescription>3-month MRR projection with confidence band</CardDescription>
          </div>
          <Badge variant="outline" className="text-xs bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/30">
            ±15% confidence
          </Badge>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={260}>
            <AreaChart
              data={[
                ...data.revenueByMonth.slice(-1).map((r) => ({ month: r.month, projected: r.revenue, lower: r.revenue, upper: r.revenue, isActual: true })),
                ...data.forecast.map((f) => ({ month: f.month, projected: f.projected, lower: f.lower, upper: f.upper, isActual: false })),
              ]}
              margin={{ top: 5, right: 10, left: -10, bottom: 0 }}
            >
              <defs>
                <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.35} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="bandGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10b981" stopOpacity={0.15} />
                  <stop offset="100%" stopColor="#10b981" stopOpacity={0.05} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
              <XAxis
                dataKey="month"
                tickFormatter={(m) => new Date(m + "-01").toLocaleDateString("en-IN", { month: "short" })}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                tickLine={false}
                axisLine={false}
              />
              <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} tickFormatter={(v) => `₹${v / 1000}k`} />
              <Tooltip
                contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                formatter={(v: number, name: string) => {
                  if (name === "upper") return [formatCurrency(v), "Upper bound"]
                  if (name === "lower") return [formatCurrency(v), "Lower bound"]
                  return [formatCurrency(v), "Projected MRR"]
                }}
                labelFormatter={(m) => new Date((m as string) + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
              />
              {/* Confidence band */}
              <Area type="monotone" dataKey="upper" stroke="none" fill="url(#bandGrad)" name="upper" />
              <Area type="monotone" dataKey="lower" stroke="none" fill="var(--background)" name="lower" />
              {/* Projected line */}
              <Area type="monotone" dataKey="projected" stroke="#10b981" strokeWidth={2.5} fill="url(#forecastGrad)" name="projected" dot={{ r: 4, fill: "#10b981" }} />
            </AreaChart>
          </ResponsiveContainer>

          {/* Assumptions */}
          <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-border">
            <Assumption label="Monthly churn" value={`${data.forecastAssumptions.monthlyChurnRate * 100}%`} />
            <Assumption label="Trial conversion" value={`${data.forecastAssumptions.trialConversionRate * 100}%`} />
            <Assumption label="Avg MRR / sub" value={formatCurrency(data.forecastAssumptions.avgMrrPerSub)} />
            <Assumption label="Active + trialing" value={`${data.forecastAssumptions.currentActiveSubs} + ${data.forecastAssumptions.currentTrialing}`} />
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground">
            Forecast model: applies monthly churn to active subs, converts trialing users at the historical conversion rate (spread over 3 months), and projects MRR using the average revenue per active subscription. Confidence band is ±15%.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function Assumption({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-border p-2.5">
      <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
      <p className="text-sm font-semibold mt-0.5">{value}</p>
    </div>
  )
}
