"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  Users, Crown, IndianRupee, Activity, AlertTriangle, Ban, UserPlus,
  TrendingUp, CreditCard, Bell, ArrowUpRight, ArrowDownRight, Loader2,
} from "lucide-react"
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis,
  CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from "recharts"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { adminApi } from "@/lib/admin-api"
import { formatCurrency, formatNumber } from "@/lib/utils"
import type { ViewKey } from "@/components/admin/admin-app"
import { RecentActivityWidget } from "@/components/admin/recent-activity-widget"
import { RecentUsersWidget } from "@/components/admin/recent-users-widget"
import { SystemHealthWidget } from "@/components/admin/system-health-widget"

type Stats = {
  totals: {
    totalUsers: number
    activeSubs: number
    trialingUsers: number
    bannedUsers: number
    suspendedUsers: number
    pendingUsers: number
    totalSessions: number
    activeAnnouncements: number
    totalRevenue: number
    mrr: number
  }
  charts: {
    userGrowth: Array<{ date: string; count: number }>
    subDistribution: Array<{ name: string; value: number; color: string }>
    planDistribution: Array<{ name: string; value: number }>
    revenueByMonth: Array<{ month: string; amount: number }>
  }
}

const CHART_COLORS = ["#e11d63", "#10b981", "#f59e0b", "#8b5cf6", "#ef4444", "#64748b"]

export function DashboardView({ onNavigate, onOpenUser }: { onNavigate: (v: ViewKey) => void; onOpenUser: (id: string) => void }) {
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    adminApi.stats().then((s) => { if (!cancelled) { setStats(s as Stats); setLoading(false) } })
      .catch(() => setLoading(false))
    return () => { cancelled = true }
  }, [])

  if (loading || !stats) {
    return (
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32" />)}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-80 lg:col-span-2" />
          <Skeleton className="h-80" />
        </div>
      </div>
    )
  }

  const t = stats.totals
  const cards = [
    { label: "Total Users", value: formatNumber(t.totalUsers), icon: Users, accent: "text-primary", bg: "bg-primary/10", sub: `${t.pendingUsers} pending`, trend: "+12%", trendUp: true, view: "users" as ViewKey },
    { label: "Active Subscriptions", value: formatNumber(t.activeSubs), icon: Crown, accent: "text-amber-500", bg: "bg-amber-500/10", sub: `${t.trialingUsers} on trial`, trend: "+8%", trendUp: true, view: "subscriptions" as ViewKey },
    { label: "Total Revenue", value: formatCurrency(t.totalRevenue), icon: IndianRupee, accent: "text-emerald-500", bg: "bg-emerald-500/10", sub: `MRR ${formatCurrency(t.mrr)}`, trend: "+23%", trendUp: true, view: "subscriptions" as ViewKey },
    { label: "Active Sessions", value: formatNumber(t.totalSessions), icon: Activity, accent: "text-violet-500", bg: "bg-violet-500/10", sub: `${t.activeAnnouncements} announcements live`, trend: "live", trendUp: true, view: "sessions" as ViewKey },
  ]

  return (
    <div className="space-y-5">
      {/* Welcome banner */}
      <div className="relative overflow-hidden rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-primary/5 to-chart-4/10 p-5 animate-fade-in-up">
        <div className="absolute -right-8 -top-8 size-32 rounded-full bg-primary/10 blur-2xl" />
        <div className="relative flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <span className="text-gradient">ChandraCycle Operations</span>
              <span className="inline-flex size-2 rounded-full bg-emerald-500 animate-pulse" />
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">All systems operational · {formatNumber(t.totalUsers)} users · {formatCurrency(t.mrr)} MRR</p>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => onNavigate("analytics")} className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-background/60 px-3 py-1.5 text-sm font-medium hover:bg-background transition-colors">
              <TrendingUp className="size-4 text-primary" /> View analytics
            </button>
            <button onClick={() => onNavigate("users")} className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
              <Users className="size-4" /> Manage users
            </button>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <Card key={c.label} className="relative overflow-hidden group card-lift hover:shadow-lg animate-fade-in-up" style={{ animationDelay: `${i * 60}ms` }}>
            <div className={`absolute inset-x-0 top-0 h-1 ${c.bg}`} />
            <CardContent className="p-5">
              <div className="flex items-start justify-between">
                <div className={`flex size-10 items-center justify-center rounded-xl ${c.bg} ${c.accent} transition-transform group-hover:scale-110`}>
                  <c.icon className="size-5" />
                </div>
                <span className={`inline-flex items-center gap-0.5 text-xs font-medium ${c.trendUp ? "text-emerald-500" : "text-rose-500"}`}>
                  {c.trend !== "live" && (c.trendUp ? <ArrowUpRight className="size-3" /> : <ArrowDownRight className="size-3" />)}
                  {c.trend}
                </span>
              </div>
              <p className="mt-4 text-2xl font-bold tracking-tight">{c.value}</p>
              <p className="text-sm text-muted-foreground">{c.label}</p>
              <div className="mt-2 flex items-center justify-between">
                <p className="text-xs text-muted-foreground">{c.sub}</p>
                <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => onNavigate(c.view)}>
                  View →
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Charts row 1 */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* User growth */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base">User Growth</CardTitle>
              <CardDescription>New registrations · last 30 days</CardDescription>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <UserPlus className="size-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={280}>
              <AreaChart data={stats.charts.userGrowth} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="userGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#e11d63" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="#e11d63" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" className="stroke-border" vertical={false} />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                  tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                  tickLine={false}
                  axisLine={false}
                  minTickGap={24}
                />
                <YAxis tick={{ fontSize: 11, fill: "var(--muted-foreground)" }} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }}
                  labelFormatter={(d) => new Date(d as string).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                />
                <Area type="monotone" dataKey="count" stroke="#e11d63" strokeWidth={2} fill="url(#userGrowthGrad)" name="New users" />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Subscription distribution */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Subscriptions</CardTitle>
            <CardDescription>Status distribution</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={stats.charts.subDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={85}
                  paddingAngle={2}
                >
                  {stats.charts.subDistribution.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
            <div className="mt-3 grid grid-cols-2 gap-1.5 text-xs">
              {stats.charts.subDistribution.map((s, i) => (
                <div key={s.name} className="flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                  <span className="text-muted-foreground">{s.name}</span>
                  <span className="ml-auto font-medium">{s.value}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts row 2 */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Revenue by month */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base">Revenue Trend</CardTitle>
              <CardDescription>Subscription revenue · last 6 months</CardDescription>
            </div>
            <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-500">
              <TrendingUp className="size-4.5" />
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={stats.charts.revenueByMonth} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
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
                  formatter={(v: number) => [formatCurrency(v), "Revenue"]}
                  labelFormatter={(m) => new Date((m as string) + "-01").toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
                />
                <Bar dataKey="amount" fill="#10b981" radius={[6, 6, 0, 0]} name="Revenue" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Plan distribution + alerts */}
        <div className="space-y-4">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Active Plans</CardTitle>
              <CardDescription>Monthly vs Yearly</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {stats.charts.planDistribution.map((p, i) => {
                  const total = stats.charts.planDistribution.reduce((a, b) => a + b.value, 0) || 1
                  const pct = Math.round((p.value / total) * 100)
                  return (
                    <div key={p.name}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="flex items-center gap-2">
                          <CreditCard className="size-4 text-muted-foreground" />
                          {p.name}
                        </span>
                        <span className="font-medium">{p.value} · {pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-muted overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${pct}%`, background: i === 0 ? "#e11d63" : "#8b5cf6" }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          <Card className="border-amber-500/30 bg-amber-500/5">
            <CardContent className="p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="size-4 text-amber-500" />
                <p className="text-sm font-semibold">Needs attention</p>
              </div>
              <div className="space-y-2 text-sm">
                <button onClick={() => onNavigate("users")} className="w-full flex items-center justify-between rounded-lg bg-background/60 p-2 hover:bg-background transition-colors">
                  <span className="flex items-center gap-2"><Ban className="size-4 text-rose-500" /> Banned users</span>
                  <span className="font-semibold">{t.bannedUsers}</span>
                </button>
                <button onClick={() => onNavigate("users")} className="w-full flex items-center justify-between rounded-lg bg-background/60 p-2 hover:bg-background transition-colors">
                  <span className="flex items-center gap-2"><AlertTriangle className="size-4 text-amber-500" /> Suspended</span>
                  <span className="font-semibold">{t.suspendedUsers}</span>
                </button>
                <button onClick={() => onNavigate("announcements")} className="w-full flex items-center justify-between rounded-lg bg-background/60 p-2 hover:bg-background transition-colors">
                  <span className="flex items-center gap-2"><Bell className="size-4 text-violet-500" /> Active announcements</span>
                  <span className="font-semibold">{t.activeAnnouncements}</span>
                </button>
              </div>
            </CardContent>
          </Card>

          {/* System health mini-widget */}
          <SystemHealthWidget onNavigate={onNavigate} />
        </div>
      </div>

      {/* Recent activity + recently active users */}
      <div className="grid gap-4 lg:grid-cols-2">
        <RecentUsersWidget onNavigate={onNavigate} onOpenUser={onOpenUser} />
        <RecentActivityWidget onNavigate={onNavigate} />
      </div>
    </div>
  )
}
