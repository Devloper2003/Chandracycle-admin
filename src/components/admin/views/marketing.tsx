"use client"

import * as React from "react"
import { useEffect, useState, useCallback } from "react"
import {
  Megaphone, Plus, Pencil, Trash2, Loader2, Eye, MousePointer, Target,
  TrendingUp, IndianRupee, Play, Pause, Copy, Check, X, Image as ImageIcon,
  LayoutDashboard, Bell, Mail, Share2, ExternalLink, Calendar,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatCurrency, formatNumber, formatDate, timeAgo } from "@/lib/utils"

type Campaign = {
  id: string
  name: string
  type: string
  title: string
  message: string
  ctaText: string | null
  ctaLink: string | null
  imageUrl: string | null
  position: string
  audience: string
  status: string
  startDate: string | null
  endDate: string | null
  budget: number | null
  spent: number
  impressions: number
  clicks: number
  conversions: number
  createdAt: string
}

type Stats = {
  total: number
  active: number
  totalImpressions: number
  totalClicks: number
  totalSpent: number
  ctr: number
}

const typeMeta: Record<string, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  banner: { icon: LayoutDashboard, color: "text-primary", bg: "bg-primary/10", label: "Banner" },
  popup: { icon: Target, color: "text-violet-500", bg: "bg-violet-500/10", label: "Popup" },
  notification: { icon: Bell, color: "text-sky-500", bg: "bg-sky-500/10", label: "Notification" },
  email: { icon: Mail, color: "text-amber-500", bg: "bg-amber-500/10", label: "Email" },
  social: { icon: Share2, color: "text-emerald-500", bg: "bg-emerald-500/10", label: "Social" },
}

const statusStyles: Record<string, string> = {
  active: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30",
  paused: "bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30",
  draft: "bg-zinc-500/15 text-zinc-500 dark:text-zinc-400 border-zinc-500/30",
  ended: "bg-rose-500/15 text-rose-600 dark:text-rose-400 border-rose-500/30",
}

export function MarketingView() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Campaign | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.campaigns() as { campaigns: Campaign[]; stats: Stats }
      setCampaigns(data.campaigns || [])
      setStats(data.stats || null)
    } catch {
      toast.error("Failed to load campaigns")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  function refresh() { setRefreshKey((k) => k + 1) }

  async function quickStatus(c: Campaign, status: string) {
    try {
      await adminApi.updateCampaign(c.id, { status })
      toast.success(`Campaign ${status}`)
      refresh()
    } catch { toast.error("Failed") }
  }

  async function duplicate(c: Campaign) {
    try {
      await adminApi.createCampaign({
        name: `${c.name} (Copy)`, type: c.type, title: c.title, message: c.message,
        ctaText: c.ctaText, ctaLink: c.ctaLink, imageUrl: c.imageUrl,
        position: c.position, audience: c.audience, status: "draft", budget: c.budget,
      })
      toast.success("Campaign duplicated as draft")
      refresh()
    } catch { toast.error("Failed") }
  }

  async function remove(c: Campaign) {
    if (!confirm(`Delete campaign "${c.name}"?`)) return
    try {
      await adminApi.deleteCampaign(c.id)
      toast.success("Campaign deleted")
      refresh()
    } catch { toast.error("Failed") }
  }

  return (
    <div className="space-y-5">
      {/* Stats cards */}
      {stats && (
        <div className="grid gap-3 grid-cols-2 lg:grid-cols-5">
          <StatCard icon={Megaphone} label="Total Campaigns" value={formatNumber(stats.total)} accent="text-primary" bg="bg-primary/10" />
          <StatCard icon={Play} label="Active" value={formatNumber(stats.active)} accent="text-emerald-500" bg="bg-emerald-500/10" />
          <StatCard icon={Eye} label="Impressions" value={formatNumber(stats.totalImpressions)} accent="text-sky-500" bg="bg-sky-500/10" />
          <StatCard icon={MousePointer} label="Clicks" value={formatNumber(stats.totalClicks)} accent="text-violet-500" bg="bg-violet-500/10" />
          <StatCard icon={IndianRupee} label="Spent" value={formatCurrency(stats.totalSpent)} accent="text-amber-500" bg="bg-amber-500/10" sub={`CTR ${stats.ctr}%`} />
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Create and manage marketing campaigns, banners, and ads shown to end users.</p>
        <Button onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus className="size-4" /> New Campaign
        </Button>
      </div>

      {/* Campaign grid */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-64" />)}
        </div>
      ) : campaigns.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Megaphone className="size-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="font-medium text-foreground">No campaigns yet</p>
            <p className="text-sm text-muted-foreground mt-0.5">Create your first marketing campaign to reach your users.</p>
            <Button className="mt-4" onClick={() => { setEditing(null); setShowForm(true) }}>
              <Plus className="size-4" /> New Campaign
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {campaigns.map((c) => {
            const meta = typeMeta[c.type] || typeMeta.banner
            const ctr = c.impressions > 0 ? ((c.clicks / c.impressions) * 100).toFixed(1) : "0.0"
            const budgetUsed = c.budget ? Math.round((c.spent / c.budget) * 100) : 0
            return (
              <Card key={c.id} className="card-lift hover:shadow-lg flex flex-col animate-fade-in-up">
                {/* Preview banner */}
                <div className={cn("relative flex items-center gap-2 px-4 py-2.5 border-b border-border", meta.bg)}>
                  <meta.icon className={cn("size-4 shrink-0", meta.color)} />
                  <span className={cn("text-xs font-semibold uppercase tracking-wide", meta.color)}>{meta.label}</span>
                  <Badge variant="outline" className={cn("ml-auto text-[10px] capitalize", statusStyles[c.status])}>
                    <span className="size-1.5 rounded-full bg-current mr-1" />
                    {c.status}
                  </Badge>
                </div>

                <CardContent className="p-4 flex-1 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <p className="font-semibold truncate flex-1">{c.name}</p>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="size-7 shrink-0"><Eye className="size-3.5" /></Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem onClick={() => { setEditing(c); setShowForm(true) }}>
                          <Pencil className="size-4" /> Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem onClick={() => duplicate(c)}>
                          <Copy className="size-4" /> Duplicate
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {c.status !== "active" && (
                          <DropdownMenuItem onClick={() => quickStatus(c, "active")}>
                            <Play className="size-4 text-emerald-500" /> Activate
                          </DropdownMenuItem>
                        )}
                        {c.status === "active" && (
                          <DropdownMenuItem onClick={() => quickStatus(c, "paused")}>
                            <Pause className="size-4 text-amber-500" /> Pause
                          </DropdownMenuItem>
                        )}
                        {c.status !== "ended" && (
                          <DropdownMenuItem onClick={() => quickStatus(c, "ended")}>
                            <X className="size-4 text-rose-500" /> End campaign
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem onClick={() => remove(c)} className="text-rose-500 focus:text-rose-500">
                          <Trash2 className="size-4" /> Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>

                  {/* Preview */}
                  <div className="rounded-lg border border-border bg-muted/30 p-3 mb-3">
                    <p className="text-sm font-semibold">{c.title}</p>
                    <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{c.message}</p>
                    {c.ctaText && (
                      <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[10px] font-medium text-primary-foreground">
                        {c.ctaText} <ExternalLink className="size-2.5" />
                      </div>
                    )}
                  </div>

                  {/* Meta tags */}
                  <div className="flex flex-wrap gap-1 mb-3">
                    <Badge variant="outline" className="text-[10px] capitalize">{c.position}</Badge>
                    <Badge variant="outline" className="text-[10px] capitalize">{c.audience}</Badge>
                    {c.budget && (
                      <Badge variant="outline" className="text-[10px]">{formatCurrency(c.budget)} budget</Badge>
                    )}
                  </div>

                  {/* Metrics */}
                  <div className="mt-auto grid grid-cols-3 gap-2 pt-3 border-t border-border">
                    <Metric label="Imp." value={formatNumber(c.impressions)} />
                    <Metric label="Clicks" value={formatNumber(c.clicks)} />
                    <Metric label="CTR" value={`${ctr}%`} />
                  </div>
                  {c.budget && (
                    <div className="mt-2">
                      <div className="flex justify-between text-[10px] text-muted-foreground mb-0.5">
                        <span>{formatCurrency(c.spent)} spent</span>
                        <span>{budgetUsed}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden">
                        <div className={cn("h-full rounded-full", budgetUsed >= 100 ? "bg-rose-500" : budgetUsed >= 75 ? "bg-amber-500" : "bg-emerald-500")} style={{ width: `${Math.min(budgetUsed, 100)}%` }} />
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <CampaignForm open={showForm} onOpenChange={setShowForm} editing={editing} onSaved={refresh} />
    </div>
  )
}

function StatCard({ icon: Icon, label, value, accent, bg, sub }: { icon: React.ElementType; label: string; value: string; accent: string; bg: string; sub?: string }) {
  return (
    <Card className="card-lift hover:shadow-md">
      <CardContent className="p-3">
        <div className="flex items-center gap-2 mb-2">
          <div className={cn("flex size-7 items-center justify-center rounded-lg", bg, accent)}>
            <Icon className="size-3.5" />
          </div>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</span>
        </div>
        <p className="text-lg font-bold tabular-nums">{value}</p>
        {sub && <p className="text-[10px] text-muted-foreground">{sub}</p>}
      </CardContent>
    </Card>
  )
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <p className="text-sm font-bold tabular-nums">{value}</p>
      <p className="text-[9px] text-muted-foreground uppercase">{label}</p>
    </div>
  )
}

function CampaignForm({ open, onOpenChange, editing, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; editing: Campaign | null; onSaved: () => void }) {
  const [name, setName] = useState("")
  const [type, setType] = useState("banner")
  const [title, setTitle] = useState("")
  const [message, setMessage] = useState("")
  const [ctaText, setCtaText] = useState("")
  const [ctaLink, setCtaLink] = useState("")
  const [imageUrl, setImageUrl] = useState("")
  const [position, setPosition] = useState("top")
  const [audience, setAudience] = useState("all")
  const [status, setStatus] = useState("draft")
  const [budget, setBudget] = useState("")
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setName(editing?.name || "")
      setType(editing?.type || "banner")
      setTitle(editing?.title || "")
      setMessage(editing?.message || "")
      setCtaText(editing?.ctaText || "")
      setCtaLink(editing?.ctaLink || "")
      setImageUrl(editing?.imageUrl || "")
      setPosition(editing?.position || "top")
      setAudience(editing?.audience || "all")
      setStatus(editing?.status || "draft")
      setBudget(editing?.budget ? String(editing.budget) : "")
      setStartDate(editing?.startDate ? editing.startDate.slice(0, 16) : "")
      setEndDate(editing?.endDate ? editing.endDate.slice(0, 16) : "")
    }
  }, [open, editing])

  async function submit() {
    if (!name || !title || !message) { toast.error("Name, title and message are required"); return }
    setLoading(true)
    try {
      const data = { name, type, title, message, ctaText, ctaLink, imageUrl, position, audience, status, budget: budget || null, startDate: startDate || null, endDate: endDate || null }
      if (editing) {
        await adminApi.updateCampaign(editing.id, data)
        toast.success("Campaign updated")
      } else {
        await adminApi.createCampaign(data)
        toast.success("Campaign created")
      }
      onSaved()
      onOpenChange(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setLoading(false)
    }
  }

  const meta = typeMeta[type] || typeMeta.banner
  const Icon = meta.icon

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] overflow-y-auto scrollbar-thin">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Megaphone className="size-5 text-primary" /> {editing ? "Edit Campaign" : "New Campaign"}</DialogTitle>
          <DialogDescription>{editing ? "Update your marketing campaign." : "Create a new marketing campaign, banner, or ad."}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 py-2">
          {/* Live preview */}
          {title && (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Live preview (how users see it)</p>
              <div className={cn("rounded-lg overflow-hidden border border-border")}>
                <div className={cn("flex items-center gap-2 px-3 py-1.5", meta.bg)}>
                  <Icon className={cn("size-3.5", meta.color)} />
                  <span className={cn("text-[10px] font-semibold uppercase tracking-wide", meta.color)}>{meta.label}</span>
                  <Badge variant="outline" className="ml-auto text-[9px] capitalize">{audience}</Badge>
                </div>
                <div className="bg-background p-3">
                  <p className="text-sm font-semibold">{title}</p>
                  {message && <p className="text-xs text-muted-foreground mt-1">{message}</p>}
                  {ctaText && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded-md bg-primary px-2.5 py-1 text-xs font-medium text-primary-foreground">
                      {ctaText} <ExternalLink className="size-3" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Campaign name *</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Summer Sale 2026" />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="banner">Banner</SelectItem>
                  <SelectItem value="popup">Popup</SelectItem>
                  <SelectItem value="notification">Notification</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="social">Social</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Title *</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. ☀️ Summer Sale — 50% Off!" />
          </div>

          <div className="space-y-1.5">
            <Label>Message *</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Campaign message shown to users..." rows={2} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>CTA button text</Label>
              <Input value={ctaText} onChange={(e) => setCtaText(e.target.value)} placeholder="e.g. Upgrade Now" />
            </div>
            <div className="space-y-1.5">
              <Label>CTA link</Label>
              <Input value={ctaLink} onChange={(e) => setCtaLink(e.target.value)} placeholder="/premium" />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Image URL (optional)</Label>
            <Input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Position</Label>
              <Select value={position} onValueChange={setPosition}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="top">Top</SelectItem>
                  <SelectItem value="bottom">Bottom</SelectItem>
                  <SelectItem value="sidebar">Sidebar</SelectItem>
                  <SelectItem value="modal">Modal</SelectItem>
                  <SelectItem value="feed">Feed</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Audience</Label>
              <Select value={audience} onValueChange={setAudience}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All users</SelectItem>
                  <SelectItem value="free">Free only</SelectItem>
                  <SelectItem value="premium">Premium only</SelectItem>
                  <SelectItem value="trial">Trial only</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="paused">Paused</SelectItem>
                  <SelectItem value="ended">Ended</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="space-y-1.5">
              <Label>Budget (₹)</Label>
              <Input type="number" value={budget} onChange={(e) => setBudget(e.target.value)} placeholder="5000" />
            </div>
            <div className="space-y-1.5">
              <Label>Start date</Label>
              <Input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End date</Label>
              <Input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            {editing ? "Save changes" : "Create campaign"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
