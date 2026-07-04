"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  Megaphone, Plus, Pencil, Trash2, Loader2, Info, AlertTriangle,
  CheckCircle2, Wrench, X,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Badge } from "@/components/ui/badge"
import { Switch } from "@/components/ui/switch"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn, formatDateTime } from "@/lib/utils"

type Announcement = {
  id: string
  title: string
  message: string
  type: string
  audience: string
  active: boolean
  startDate: string | null
  endDate: string | null
  createdAt: string
}

const typeMeta: Record<string, { icon: React.ElementType; color: string; bg: string; label: string }> = {
  info: { icon: Info, color: "text-sky-500", bg: "bg-sky-500/10", label: "Info" },
  warning: { icon: AlertTriangle, color: "text-amber-500", bg: "bg-amber-500/10", label: "Warning" },
  success: { icon: CheckCircle2, color: "text-emerald-500", bg: "bg-emerald-500/10", label: "Success" },
  maintenance: { icon: Wrench, color: "text-violet-500", bg: "bg-violet-500/10", label: "Maintenance" },
}

export function AnnouncementsView() {
  const [items, setItems] = useState<Announcement[]>([])
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState<Announcement | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    adminApi.announcements().then((d) => setItems((d as { announcements: Announcement[] }).announcements))
      .catch(() => toast.error("Failed to load"))
      .finally(() => setLoading(false))
  }, [refreshKey])

  function refresh() { setRefreshKey((k) => k + 1) }

  async function toggleActive(a: Announcement) {
    try {
      await adminApi.updateAnnouncement(a.id, { active: !a.active })
      toast.success(a.active ? "Announcement hidden" : "Announcement published")
      refresh()
    } catch { toast.error("Failed") }
  }

  async function remove(a: Announcement) {
    if (!confirm(`Delete "${a.title}"?`)) return
    try {
      await adminApi.deleteAnnouncement(a.id)
      toast.success("Announcement deleted")
      refresh()
    } catch { toast.error("Failed") }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Broadcast messages shown to end users in the app.</p>
        <Button onClick={() => { setEditing(null); setShowForm(true) }}>
          <Plus className="size-4" /> New announcement
        </Button>
      </div>

      {loading ? (
        <div className="grid gap-3 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i}>
              <div className="h-10 animate-pulse bg-muted rounded-t-xl" />
              <CardContent className="p-4 space-y-2">
                <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                <div className="h-3 w-full animate-pulse rounded bg-muted" />
                <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Megaphone className="size-10 mx-auto text-muted-foreground/30 mb-3" />
            <p className="font-medium text-foreground">No announcements yet</p>
            <p className="text-sm text-muted-foreground mt-0.5">Create your first broadcast message to reach all users.</p>
            <Button className="mt-4" onClick={() => { setEditing(null); setShowForm(true) }}>
              <Plus className="size-4" /> New announcement
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((a) => {
            const meta = typeMeta[a.type] || typeMeta.info
            return (
              <Card key={a.id} className={cn("overflow-hidden", !a.active && "opacity-60")}>
                <div className={cn("flex items-center gap-2 px-4 py-2 border-b border-border", meta.bg)}>
                  <meta.icon className={cn("size-4", meta.color)} />
                  <span className={cn("text-xs font-semibold uppercase tracking-wide", meta.color)}>{meta.label}</span>
                  <Badge variant="outline" className="ml-auto text-xs capitalize">{a.audience}</Badge>
                </div>
                <CardContent className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold">{a.title}</p>
                    <Switch checked={a.active} onCheckedChange={() => toggleActive(a)} />
                  </div>
                  <p className="text-sm text-muted-foreground">{a.message}</p>
                  {(a.startDate || a.endDate) && (
                    <p className="text-xs text-muted-foreground">
                      {a.startDate ? formatDateTime(a.startDate) : "now"} → {a.endDate ? formatDateTime(a.endDate) : "indefinite"}
                    </p>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    <span className="text-xs text-muted-foreground">Created {formatDateTime(a.createdAt)}</span>
                    <div className="flex items-center gap-1">
                      <Button variant="ghost" size="icon" className="size-8" onClick={() => { setEditing(a); setShowForm(true) }}>
                        <Pencil className="size-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="size-8 text-rose-500" onClick={() => remove(a)}>
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <AnnouncementForm
        open={showForm}
        onOpenChange={setShowForm}
        editing={editing}
        onSaved={refresh}
      />
    </div>
  )
}

function AnnouncementForm({ open, onOpenChange, editing, onSaved }: {
  open: boolean
  onOpenChange: (o: boolean) => void
  editing: Announcement | null
  onSaved: () => void
}) {
  const [title, setTitle] = useState("")
  const [message, setMessage] = useState("")
  const [type, setType] = useState("info")
  const [audience, setAudience] = useState("all")
  const [active, setActive] = useState(true)
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (open) {
      setTitle(editing?.title || "")
      setMessage(editing?.message || "")
      setType(editing?.type || "info")
      setAudience(editing?.audience || "all")
      setActive(editing?.active ?? true)
      setStartDate(editing?.startDate ? editing.startDate.slice(0, 16) : "")
      setEndDate(editing?.endDate ? editing.endDate.slice(0, 16) : "")
    }
  }, [open, editing])

  async function submit() {
    if (!title || !message) { toast.error("Title and message required"); return }
    setLoading(true)
    try {
      const data = { title, message, type, audience, active, startDate: startDate || null, endDate: endDate || null }
      if (editing) {
        await adminApi.updateAnnouncement(editing.id, data)
        toast.success("Announcement updated")
      } else {
        await adminApi.createAnnouncement(data)
        toast.success("Announcement created")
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
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Megaphone className="size-5 text-primary" /> {editing ? "Edit announcement" : "New announcement"}</DialogTitle>
          <DialogDescription>{editing ? "Update the broadcast message." : "Create a new broadcast message shown to users."}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Scheduled maintenance" />
          </div>
          <div className="space-y-1.5">
            <Label>Message</Label>
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Message body..." rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="info">Info</SelectItem>
                  <SelectItem value="warning">Warning</SelectItem>
                  <SelectItem value="success">Success</SelectItem>
                  <SelectItem value="maintenance">Maintenance</SelectItem>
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
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start (optional)</Label>
              <Input type="datetime-local" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End (optional)</Label>
              <Input type="datetime-local" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border p-3">
            <div>
              <Label className="text-sm">Active</Label>
              <p className="text-xs text-muted-foreground">Show this announcement to users</p>
            </div>
            <Switch checked={active} onCheckedChange={setActive} />
          </div>

          {/* Live preview */}
          {title && (
            <div className="rounded-lg border border-dashed border-border bg-muted/30 p-3">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground mb-2">Live preview</p>
              <AnnouncementPreview title={title} message={message} type={type} audience={audience} />
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : null}
            {editing ? "Save changes" : "Create"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function AnnouncementPreview({ title, message, type, audience }: { title: string; message: string; type: string; audience: string }) {
  const meta = typeMeta[type] || typeMeta.info
  const Icon = meta.icon
  return (
    <div className="rounded-lg overflow-hidden border border-border">
      <div className={cn("flex items-center gap-2 px-3 py-1.5", meta.bg)}>
        <Icon className={cn("size-3.5", meta.color)} />
        <span className={cn("text-[10px] font-semibold uppercase tracking-wide", meta.color)}>{meta.label}</span>
        <Badge variant="outline" className="ml-auto text-[9px] capitalize py-0 px-1.5">{audience}</Badge>
      </div>
      <div className="bg-background p-3">
        <p className="text-sm font-semibold">{title || "Untitled announcement"}</p>
        {message && <p className="text-xs text-muted-foreground mt-1">{message}</p>}
      </div>
    </div>
  )
}
