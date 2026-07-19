"use client"

import * as React from "react"
import { useEffect, useState, useCallback } from "react"
import {
  Search, Filter, ChevronLeft, ChevronRight, Loader2, MoreHorizontal,
  UserCheck, Ban, AlertTriangle, Trash2, Crown, Clock, Mail, Phone,
  MapPin, Calendar, KeyRound, CreditCard, ShieldAlert, Play, Pause,
  Plus, X, FileText, Download, Users as UsersIcon, History, ScrollText,
  UserRound, Copy, Check, Flag,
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
  Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription,
} from "@/components/ui/sheet"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Checkbox } from "@/components/ui/checkbox"
import { toast } from "sonner"
import { adminApi, type EndUser } from "@/lib/admin-api"
import { cn, formatDate, formatDateTime, timeAgo, initials } from "@/lib/utils"
import { AccountStatusBadge, SubStatusBadge, TierBadge, ProviderBadge } from "@/components/admin/status-badges"
import { useSavedFilters } from "@/hooks/use-saved-filters"
import { Bookmark, BookmarkPlus, X as XIcon, Star } from "lucide-react"

function toCsv(rows: EndUser[]): string {
  const headers = ["id", "name", "email", "phone", "city", "country", "authProvider", "accountStatus", "subscriptionTier", "subscriptionStatus", "subscriptionPlan", "subscriptionEnd", "createdAt", "lastLoginAt"]
  const escape = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v)
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
  }
  const lines = [headers.join(",")]
  for (const r of rows) {
    lines.push(headers.map((h) => escape((r as unknown as Record<string, unknown>)[h])).join(","))
  }
  return lines.join("\n")
}

function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// Past-tense labels for actions (avoid "suspendd", "band", "deactivated" mismatches)
const ACCOUNT_ACTION_LABELS: Record<string, string> = {
  activate: "activated",
  suspend: "suspended",
  ban: "banned",
  active: "activated",
  suspended: "suspended",
  banned: "banned",
}
const SUB_ACTION_LABELS: Record<string, string> = {
  activate: "activated",
  deactivate: "deactivated",
  extend: "extended",
  change_plan: "plan changed",
}
function accountLabel(action: string): string {
  return ACCOUNT_ACTION_LABELS[action] || `${action}d`
}
function subLabel(action: string): string {
  return SUB_ACTION_LABELS[action] || `${action}d`
}

export function UsersView({ openUserId, onOpenUserConsumed }: { openUserId?: string | null; onOpenUserConsumed?: () => void }) {
  const [users, setUsers] = useState<EndUser[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [subStatus, setSubStatus] = useState("all")
  const [tier, setTier] = useState("all")
  const [provider, setProvider] = useState("all")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [showCreate, setShowCreate] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  // Bulk selection
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [allMatchingSelected, setAllMatchingSelected] = useState(false)
  const [fetchingAllIds, setFetchingAllIds] = useState(false)
  const [bulkProgress, setBulkProgress] = useState<{ action: string; current: number; total: number; ok: number } | null>(null)
  // Saved filters
  const { filters: savedFilters, add: addSavedFilter, remove: removeSavedFilter } = useSavedFilters()
  const [showSaveName, setShowSaveName] = useState(false)
  const [saveName, setSaveName] = useState("")

  function applySavedFilter(f: { search: string; status: string; subStatus: string; tier: string; provider: string }) {
    setSearch(f.search); setStatus(f.status); setSubStatus(f.subStatus); setTier(f.tier); setProvider(f.provider)
  }
  function saveCurrentFilter() {
    if (!saveName.trim()) return
    addSavedFilter(saveName.trim(), { search, status, subStatus, tier, provider })
    toast.success(`Filter "${saveName}" saved`)
    setSaveName(""); setShowSaveName(false)
  }

  // React to external "open user" requests (e.g. from command palette)
  useEffect(() => {
    if (openUserId) {
      setSelectedId(openUserId)
      onOpenUserConsumed?.()
    }
  }, [openUserId, onOpenUserConsumed])

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await adminApi.users({ search, status, subStatus, tier, provider, page, pageSize: 15 }) as { users: EndUser[]; total: number; totalPages: number }
      setUsers(data.users)
      setTotal(data.total)
      setTotalPages(data.totalPages)
    } catch (e) {
      toast.error("Failed to load users")
    } finally {
      setLoading(false)
    }
  }, [search, status, subStatus, tier, provider, page])

  useEffect(() => { load() }, [load, refreshKey])

  // Debounce search
  useEffect(() => {
    const t = setTimeout(() => { setPage(1); load() }, 350)
    return () => clearTimeout(t)
  }, [search])

  useEffect(() => { setPage(1); setSelected(new Set()); setAllMatchingSelected(false) }, [status, subStatus, tier, provider])

  function refresh() { setRefreshKey((k) => k + 1) }

  function toggleSelect(id: string) {
    setSelected((s) => {
      const next = new Set(s)
      if (next.has(id)) next.delete(id); else next.add(id)
      return next
    })
  }
  function toggleSelectAll() {
    setSelected((s) => {
      if (s.size === users.length) return new Set()
      return new Set(users.map((u) => u.id))
    })
    setAllMatchingSelected(false)
  }
  async function selectAllMatching() {
    setFetchingAllIds(true)
    try {
      const data = await adminApi.userIds({ search, status, subStatus, tier, provider }) as { ids: string[]; total: number }
      setSelected(new Set(data.ids))
      setAllMatchingSelected(true)
      toast.success(`Selected all ${data.total} matching users`)
    } catch (e) {
      toast.error("Failed to fetch all matching users")
    } finally {
      setFetchingAllIds(false)
    }
  }
  async function bulkStatus(action: "active" | "suspended" | "banned") {
    if (selected.size === 0) return
    const ids = Array.from(selected)
    const total = ids.length
    let ok = 0
    setBulkProgress({ action: accountLabel(action), current: 0, total, ok: 0 })
    for (let i = 0; i < ids.length; i++) {
      try {
        await adminApi.setUserStatus(ids[i], { accountStatus: action, banReason: action === "banned" ? "Bulk action" : undefined })
        ok++
      } catch { /* */ }
      setBulkProgress({ action: accountLabel(action), current: i + 1, total, ok })
    }
    setBulkProgress(null)
    toast.success(`${ok} user${ok !== 1 ? "s" : ""} ${accountLabel(action)}`)
    setSelected(new Set())
    setAllMatchingSelected(false)
    refresh()
  }
  function exportCsv(scope: "all" | "selected") {
    const rows = scope === "selected" ? users.filter((u) => selected.has(u.id)) : users
    if (rows.length === 0) { toast.error("No users to export"); return }
    const csv = toCsv(rows)
    downloadCsv(`chandracycle-users-${scope}-${new Date().toISOString().slice(0, 10)}.csv`, csv)
    toast.success(`Exported ${rows.length} user${rows.length !== 1 ? "s" : ""} to CSV`)
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by name, email, phone, city..."
                className="pl-9"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Account" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All accounts</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="banned">Banned</SelectItem>
                  <SelectItem value="pending">Pending</SelectItem>
                </SelectContent>
              </Select>
              <Select value={subStatus} onValueChange={setSubStatus}>
                <SelectTrigger className="w-[140px]"><SelectValue placeholder="Sub" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All subs</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="trialing">Trialing</SelectItem>
                  <SelectItem value="expired">Expired</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
                  <SelectItem value="suspended">Suspended</SelectItem>
                  <SelectItem value="none">None</SelectItem>
                </SelectContent>
              </Select>
              <Select value={tier} onValueChange={setTier}>
                <SelectTrigger className="w-[120px]"><SelectValue placeholder="Tier" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All tiers</SelectItem>
                  <SelectItem value="basic">Basic</SelectItem>
                  <SelectItem value="premium">Premium</SelectItem>
                </SelectContent>
              </Select>
              <Select value={provider} onValueChange={setProvider}>
                <SelectTrigger className="w-[130px]"><SelectValue placeholder="Auth" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All auth</SelectItem>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="apple">Apple</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={() => { setSearch(""); setStatus("all"); setSubStatus("all"); setTier("all"); setProvider("all") }} variant="outline" size="icon" title="Reset filters">
                <X className="size-4" />
              </Button>
              <Button variant="outline" onClick={() => exportCsv("all")} title="Export current page to CSV">
                <Download className="size-4" /> Export
              </Button>
              <Button onClick={() => setShowCreate(true)}>
                <Plus className="size-4" /> Add user
              </Button>
            </div>
          </div>

          {/* Saved filters row */}
          <div className="mt-3 flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Bookmark className="size-3.5" /> Saved:
            </div>
            {savedFilters.length === 0 && !showSaveName && (
              <span className="text-xs text-muted-foreground/60 italic">No saved filters yet</span>
            )}
            {savedFilters.map((f) => (
              <div key={f.id} className="group flex items-center gap-1 rounded-full border border-border bg-card pl-2.5 pr-1 py-0.5 hover:bg-muted/40 transition-colors">
                <button
                  onClick={() => applySavedFilter(f.filters)}
                  className="text-xs font-medium hover:text-primary transition-colors"
                  title={`Apply: ${f.name}`}
                >
                  <Star className="size-3 inline mr-1 text-amber-500" />{f.name}
                </button>
                <button
                  onClick={() => { removeSavedFilter(f.id); toast.success(`Removed "${f.name}"`) }}
                  className="size-4 rounded-full hover:bg-rose-500/15 hover:text-rose-500 flex items-center justify-center transition-colors"
                  title="Delete filter"
                >
                  <XIcon className="size-3" />
                </button>
              </div>
            ))}
            {showSaveName ? (
              <div className="flex items-center gap-1">
                <Input
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") saveCurrentFilter(); if (e.key === "Escape") { setShowSaveName(false); setSaveName("") } }}
                  placeholder="Filter name…"
                  className="h-7 w-32 text-xs"
                  autoFocus
                />
                <Button size="sm" className="h-7 px-2" onClick={saveCurrentFilter} disabled={!saveName.trim()}>
                  Save
                </Button>
                <Button size="sm" variant="ghost" className="h-7 px-2" onClick={() => { setShowSaveName(false); setSaveName("") }}>
                  Cancel
                </Button>
              </div>
            ) : (
              <Button variant="outline" size="sm" className="h-7 text-xs" onClick={() => setShowSaveName(true)} title="Save current filters">
                <BookmarkPlus className="size-3.5" /> Save current
              </Button>
            )}
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
            <span>{total} users {loading && "· loading..."}</span>
            <span>Page {page} of {Math.max(1, totalPages)}</span>
          </div>
        </CardContent>
      </Card>

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 px-4 py-2.5 animate-fade-in">
          <UsersIcon className="size-4 text-primary" />
          <span className="text-sm font-medium">
            {selected.size} selected
            {allMatchingSelected && <span className="text-primary ml-1">(all matching)</span>}
          </span>
          {!allMatchingSelected && selected.size === users.length && total > users.length && (
            <button
              onClick={selectAllMatching}
              disabled={fetchingAllIds}
              className="text-xs text-primary hover:underline font-medium disabled:opacity-50"
            >
              {fetchingAllIds ? "Fetching…" : `Select all ${total} matching`}
            </button>
          )}
          <div className="h-4 w-px bg-border mx-1" />
          <Button size="sm" variant="outline" onClick={() => bulkStatus("active")}>
            <UserCheck className="size-3.5 text-emerald-500" /> Activate
          </Button>
          <Button size="sm" variant="outline" onClick={() => bulkStatus("suspended")}>
            <Pause className="size-3.5 text-amber-500" /> Suspend
          </Button>
          <Button size="sm" variant="outline" onClick={() => bulkStatus("banned")}>
            <Ban className="size-3.5 text-rose-500" /> Ban
          </Button>
          <div className="h-4 w-px bg-border mx-1" />
          <Button size="sm" variant="outline" onClick={() => exportCsv("selected")}>
            <Download className="size-3.5" /> Export selected
          </Button>
          <div className="flex-1" />
          <Button size="sm" variant="ghost" onClick={() => { setSelected(new Set()); setAllMatchingSelected(false) }}>
            <X className="size-3.5" /> Clear
          </Button>
        </div>
      )}

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm table-zebra">
              <thead className="border-b border-border bg-muted/40">
                <tr className="text-left">
                  <th className="w-10 px-3 py-3">
                    <Checkbox
                      checked={users.length > 0 && selected.size === users.length}
                      onCheckedChange={toggleSelectAll}
                      aria-label="Select all"
                    />
                  </th>
                  <th className="w-10 px-2 py-3 font-medium text-muted-text"></th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">User</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">Account</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground">Subscription</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Location</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">Joined</th>
                  <th className="px-4 py-3 font-medium text-muted-foreground hidden xl:table-cell">Last login</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && users.length === 0 ? (
                  Array.from({ length: 8 }).map((_, i) => (
                    <tr key={i} className="border-b border-border/50">
                      <td colSpan={8} className="px-4 py-3"><div className="h-9 animate-pulse rounded bg-muted" /></td>
                    </tr>
                  ))
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-16 text-center">
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <UsersIcon className="size-10 opacity-30" />
                        <p className="font-medium">No users found</p>
                        <p className="text-xs">Try adjusting your search or filters.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSel = selected.has(u.id)
                    return (
                    <tr
                      key={u.id}
                      className={cn(
                        "border-b border-border/50 hover:bg-muted/30 transition-colors cursor-pointer",
                        isSel && "bg-primary/5 hover:bg-primary/10"
                      )}
                      onClick={() => setSelectedId(u.id)}
                    >
                      <td className="px-3 py-3" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={isSel}
                          onCheckedChange={() => toggleSelect(u.id)}
                          aria-label={`Select ${u.name || u.email}`}
                        />
                      </td>
                      <td className="px-2 py-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={async () => {
                            try {
                              await adminApi.toggleFlag(u.id, !u.flagged)
                              toast.success(u.flagged ? "User unflagged" : "User flagged")
                              refresh()
                            } catch { toast.error("Failed") }
                          }}
                          className={cn(
                            "transition-all hover:scale-110",
                            u.flagged ? "text-amber-500" : "text-muted-foreground/30 hover:text-amber-500"
                          )}
                          title={u.flagged ? "Unflag user" : "Flag user for priority"}
                        >
                          <Flag className={cn("size-4", u.flagged && "fill-current")} />
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9">
                            <AvatarFallback className={cn("text-xs font-semibold", u.subscriptionTier === "premium" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary")}>
                              {initials(u.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <p className="font-medium truncate flex items-center gap-1.5">
                              {u.name || "Unnamed"}
                              {u.subscriptionTier === "premium" && <Crown className="size-3 text-amber-500" />}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell"><AccountStatusBadge status={u.accountStatus} /></td>
                      <td className="px-4 py-3">
                        <div className="flex flex-col gap-1">
                          <SubStatusBadge status={u.subscriptionStatus} />
                          {u.subscriptionPlan && <span className="text-xs text-muted-foreground capitalize">{u.subscriptionPlan}</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">{u.city || "—"}</td>
                      <td className="px-4 py-3 hidden lg:table-cell text-muted-foreground">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3 hidden xl:table-cell text-muted-foreground">{timeAgo(u.lastLoginAt)}</td>
                      <td className="px-4 py-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="size-8"><MoreHorizontal className="size-4" /></Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem onClick={() => setSelectedId(u.id)}>
                              <FileText className="size-4" /> View details
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => quickAction(u, "activate", refresh)}>
                              <UserCheck className="size-4 text-emerald-500" /> Activate account
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => quickAction(u, "suspend", refresh)}>
                              <Pause className="size-4 text-amber-500" /> Suspend account
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => quickAction(u, "ban", refresh)}>
                              <Ban className="size-4 text-rose-500" /> Ban user
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => quickSub(u, "activate", refresh)}>
                              <Play className="size-4 text-emerald-500" /> Activate subscription
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => quickSub(u, "deactivate", refresh)}>
                              <Pause className="size-4 text-amber-500" /> Deactivate subscription
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-4 py-3 border-t border-border">
            <p className="text-xs text-muted-foreground">Showing {users.length} of {total}</p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft className="size-4" /> Prev
              </Button>
              <Button variant="outline" size="sm" disabled={page >= totalPages || loading} onClick={() => setPage((p) => p + 1)}>
                Next <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Detail drawer */}
      <UserDetailDrawer userId={selectedId} onClose={() => setSelectedId(null)} onChanged={refresh} />

      {/* Create dialog */}
      <CreateUserDialog open={showCreate} onOpenChange={setShowCreate} onCreated={refresh} />

      {/* Bulk action progress dialog */}
      <BulkProgressDialog progress={bulkProgress} />
    </div>
  )
}

function BulkProgressDialog({ progress }: { progress: { action: string; current: number; total: number; ok: number } | null }) {
  if (!progress) return null
  const pct = progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0
  return (
    <Dialog open={!!progress} onOpenChange={() => { /* prevent close */ }}>
      <DialogContent className="sm:max-w-sm" >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Loader2 className="size-5 animate-spin text-primary" />
            Bulk action in progress
          </DialogTitle>
          <DialogDescription>
            {progress.action} {progress.current} of {progress.total} users…
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="h-2.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>{progress.current} / {progress.total} processed</span>
            <span className="text-emerald-500 font-medium">{progress.ok} succeeded</span>
          </div>
          <p className="text-center text-[11px] text-muted-foreground">{pct}% complete</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}

async function quickAction(u: EndUser, action: "activate" | "suspend" | "ban", refresh: () => void) {
  const map = { activate: "active", suspend: "suspended", ban: "banned" } as const
  try {
    await adminApi.setUserStatus(u.id, { accountStatus: map[action], banReason: action === "ban" ? "Banned via quick action" : undefined })
    toast.success(`Account ${accountLabel(action)}`)
    refresh()
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Action failed")
  }
}

async function quickSub(u: EndUser, action: "activate" | "deactivate", refresh: () => void) {
  try {
    await adminApi.setUserSubscription(u.id, { action, plan: "monthly", tier: "premium" })
    toast.success(`Subscription ${subLabel(action)}`)
    refresh()
  } catch (e) {
    toast.error(e instanceof Error ? e.message : "Action failed")
  }
}

function UserDetailDrawer({ userId, onClose, onChanged }: { userId: string | null; onClose: () => void; onChanged: () => void }) {
  const [user, setUser] = useState<EndUser | null>(null)
  const [subs, setSubs] = useState<Array<Record<string, unknown>>>([])
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([])
  const [activity, setActivity] = useState<Array<Record<string, unknown>>>([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [loading, setLoading] = useState(false)
  const [banReason, setBanReason] = useState("")
  const [notes, setNotes] = useState("")
  const [extendDays, setExtendDays] = useState("30")
  const [tab, setTab] = useState("overview")
  const [impersonateToken, setImpersonateToken] = useState<string | null>(null)
  const [impersonateLoading, setImpersonateLoading] = useState(false)

  useEffect(() => {
    if (!userId) return
    setLoading(true)
    Promise.all([adminApi.user(userId), adminApi.userSessions(userId)])
      .then(([u, s]) => {
        const data = u as { user: EndUser & { subscriptions: Array<Record<string, unknown>> } }
        setUser(data.user)
        setSubs(data.user.subscriptions || [])
        setSessions((s as { sessions: Array<Record<string, unknown>> }).sessions || [])
        setNotes(data.user.notes || "")
        setBanReason(data.user.banReason || "")
      })
      .catch(() => toast.error("Failed to load user"))
      .finally(() => setLoading(false))
  }, [userId])

  // Lazily load activity timeline when the Activity tab is opened
  useEffect(() => {
    if (tab !== "activity" || !userId || activity.length > 0) return
    setActivityLoading(true)
    adminApi.auditLogs({ targetId: userId, page: 1, pageSize: 30 })
      .then((d) => setActivity((d as { logs: Array<Record<string, unknown>> }).logs || []))
      .catch(() => { /* silent */ })
      .finally(() => setActivityLoading(false))
  }, [tab, userId, activity.length])

  async function doStatus(action: "active" | "suspended" | "banned") {
    if (!user) return
    try {
      await adminApi.setUserStatus(user.id, { accountStatus: action, banReason: action === "banned" ? banReason : undefined, notes })
      toast.success(`Account ${accountLabel(action)}`)
      onChanged()
      onClose()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  async function doSub(action: "activate" | "deactivate" | "extend" | "change_plan", extra?: Record<string, unknown>) {
    if (!user) return
    try {
      await adminApi.setUserSubscription(user.id, { action, plan: "monthly", tier: "premium", days: Number(extendDays), ...extra })
      toast.success(`Subscription ${subLabel(action)}`)
      onChanged()
      const u = await adminApi.user(user.id) as { user: EndUser }
      setUser(u.user)

    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    }
  }

  async function saveNotes() {
    if (!user) return
    try {
      await adminApi.updateUser(user.id, { notes })
      toast.success("Notes saved")
      onChanged()
    } catch (e) {
      toast.error("Failed to save notes")
    }
  }

  async function resetPassword() {
    if (!user) return
    try {
      await adminApi.updateUser(user.id, { password: "newpass123" })
      toast.success("Password reset to: newpass123")
    } catch (e) {
      toast.error("Failed")
    }
  }

  async function impersonate() {
    if (!user) return
    setImpersonateLoading(true)
    try {
      const res = await adminApi.impersonateUser(user.id) as { token: string; expiresAt: string; note: string }
      setImpersonateToken(res.token)
      toast.success("Impersonation token generated (valid 1 hour)")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to impersonate")
    } finally {
      setImpersonateLoading(false)
    }
  }

  async function deleteUser() {
    if (!user) return
    if (!confirm(`Delete ${user.email}? This cannot be undone.`)) return
    try {
      await adminApi.deleteUser(user.id)
      toast.success("User deleted")
      onChanged()
      onClose()
    } catch (e) {
      toast.error("Failed to delete")
    }
  }

  return (
    <Sheet open={!!userId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full sm:max-w-2xl overflow-y-auto p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b border-border sticky top-0 bg-background z-10">
          <SheetTitle className="sr-only">User account details</SheetTitle>
          <SheetDescription className="sr-only">View and manage this user's account, subscription, sessions and access.</SheetDescription>
          {loading || !user ? (
            <div className="space-y-2">
              <div className="h-6 w-40 animate-pulse rounded bg-muted" />
              <div className="h-4 w-60 animate-pulse rounded bg-muted" />
            </div>
          ) : (
            <div className="flex items-start gap-4">
              <Avatar className="size-12">
                <AvatarFallback className={cn("font-semibold", user.subscriptionTier === "premium" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary")}>
                  {initials(user.name)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1 min-w-0">
                <p className="text-lg font-semibold flex items-center gap-2">
                  {user.name || "Unnamed"}
                  {user.subscriptionTier === "premium" && <Crown className="size-4 text-amber-500" />}
                </p>
                <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <AccountStatusBadge status={user.accountStatus} />
                  <SubStatusBadge status={user.subscriptionStatus} />
                  <TierBadge tier={user.subscriptionTier} />
                  <ProviderBadge provider={user.authProvider} />
                </div>
              </div>
            </div>
          )}
        </SheetHeader>

        {!loading && user && (
          <div className="px-6 py-5 space-y-5">
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="grid w-full grid-cols-5">
                <TabsTrigger value="overview">Overview</TabsTrigger>
                <TabsTrigger value="subscription">Subscription</TabsTrigger>
                <TabsTrigger value="sessions">Sessions</TabsTrigger>
                <TabsTrigger value="activity">Activity</TabsTrigger>
                <TabsTrigger value="manage">Manage</TabsTrigger>
              </TabsList>

              {/* Overview */}
              <TabsContent value="overview" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-3">
                  <InfoTile icon={Mail} label="Email" value={user.email} />
                  <InfoTile icon={Phone} label="Phone" value={user.phone || "—"} />
                  <InfoTile icon={MapPin} label="Location" value={[user.city, user.country].filter(Boolean).join(", ") || "—"} />
                  <InfoTile icon={Calendar} label="Date of birth" value={user.dateOfBirth || "—"} />
                  <InfoTile icon={Calendar} label="Joined" value={formatDate(user.createdAt)} />
                  <InfoTile icon={Clock} label="Last login" value={formatDateTime(user.lastLoginAt)} />
                </div>
                <div className="rounded-lg border border-border p-4 space-y-2">
                  <Label className="flex items-center gap-2"><FileText className="size-4" /> Internal notes</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add private notes about this user..." rows={3} />
                  <Button size="sm" onClick={saveNotes}><FileText className="size-4" /> Save notes</Button>
                </div>
              </TabsContent>

              {/* Subscription */}
              <TabsContent value="subscription" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-3">
                  <InfoTile icon={Crown} label="Tier" value={<span className="capitalize">{user.subscriptionTier}</span>} />
                  <InfoTile icon={CreditCard} label="Plan" value={<span className="capitalize">{user.subscriptionPlan || "—"}</span>} />
                  <InfoTile icon={Calendar} label="Start" value={formatDate(user.subscriptionStart)} />
                  <InfoTile icon={Calendar} label="End" value={formatDate(user.subscriptionEnd)} />
                  <InfoTile icon={Clock} label="Trial ends" value={formatDate(user.trialEndDate)} />
                  <InfoTile icon={ShieldAlert} label="Status" value={<SubStatusBadge status={user.subscriptionStatus} />} />
                </div>

                <div className="rounded-lg border border-border p-4 space-y-3">
                  <p className="text-sm font-semibold flex items-center gap-2"><CreditCard className="size-4" /> Subscription controls</p>
                  <div className="grid grid-cols-2 gap-2">
                    <Button variant="outline" onClick={() => doSub("activate")} className="justify-start">
                      <Play className="size-4 text-emerald-500" /> Activate (grant)
                    </Button>
                    <Button variant="outline" onClick={() => doSub("deactivate")} className="justify-start">
                      <Pause className="size-4 text-amber-500" /> Deactivate
                    </Button>
                    <Button variant="outline" onClick={() => doSub("change_plan", { plan: "yearly", tier: "premium" })} className="justify-start">
                      <Crown className="size-4 text-amber-500" /> Upgrade to Yearly
                    </Button>
                    <Button variant="outline" onClick={() => doSub("change_plan", { plan: "monthly", tier: "basic" })} className="justify-start">
                      <CreditCard className="size-4" /> Downgrade to Basic
                    </Button>
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <Label className="text-xs">Extend by days</Label>
                      <Input type="number" value={extendDays} onChange={(e) => setExtendDays(e.target.value)} />
                    </div>
                    <Button onClick={() => doSub("extend")}>Extend</Button>
                  </div>
                </div>

                {subs.length > 0 && (
                  <div className="rounded-lg border border-border">
                    <p className="px-4 py-2.5 text-sm font-semibold border-b border-border">Payment history</p>
                    <div className="divide-y divide-border">
                      {subs.map((s) => (
                        <div key={s.id as string} className="px-4 py-2.5 flex items-center justify-between text-sm">
                          <div>
                            <p className="font-medium capitalize">{s.plan as string} · {s.tier as string}</p>
                            <p className="text-xs text-muted-foreground">Txn: {s.transactionId as string}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">₹{s.total as number}</p>
                            <Badge variant="outline" className="text-xs capitalize">{s.status as string}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </TabsContent>

              {/* Sessions */}
              <TabsContent value="sessions" className="space-y-3 mt-4">
                {sessions.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-8">No active sessions</p>
                ) : (
                  <div className="space-y-2">
                    {sessions.map((s) => (
                      <div key={s.id as string} className="flex items-center justify-between rounded-lg border border-border p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex size-9 items-center justify-center rounded-lg bg-muted">
                            <KeyRound className="size-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{s.deviceInfo as string || "Unknown device"}</p>
                            <p className="text-xs text-muted-foreground">{s.ipAddress as string} · {s.location as string}</p>
                            <p className="text-xs text-muted-foreground">Created {timeAgo(s.createdAt as string)}</p>
                          </div>
                        </div>
                        {s.revoked ? (
                          <Badge variant="outline" className="text-rose-500 border-rose-500/30">Revoked</Badge>
                        ) : (
                          <Button variant="outline" size="sm" onClick={async () => {
                            await adminApi.revokeSession(s.id as string, "Revoked from user detail")
                            toast.success("Session revoked")
                            onChanged()
                          }}>Revoke</Button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Activity */}
              <TabsContent value="activity" className="space-y-3 mt-4">
                <div className="flex items-center justify-between mb-1">
                  <p className="text-sm font-semibold flex items-center gap-2"><History className="size-4 text-primary" /> Action history for this user</p>
                  <Button variant="ghost" size="sm" className="h-7 text-xs" onClick={() => { setActivity([]) }}>
                    <ScrollText className="size-3.5" /> Refresh
                  </Button>
                </div>
                {activityLoading ? (
                  <div className="flex justify-center py-8"><Loader2 className="size-5 animate-spin text-muted-foreground" /></div>
                ) : activity.length === 0 ? (
                  <div className="py-10 text-center text-muted-foreground">
                    <History className="size-8 mx-auto opacity-30 mb-2" />
                    <p className="text-sm">No activity recorded for this user yet.</p>
                  </div>
                ) : (
                  <div className="relative space-y-0 before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-border">
                    {activity.map((log) => {
                      const action = log.action as string
                      const isNegative = /ban|cancel|refund|suspend|deactivate|revoke|delete/.test(action)
                      const isPositive = /activate|create|login/.test(action) && !isNegative
                      return (
                        <div key={log.id as string} className="relative flex gap-3 py-2.5 pl-0">
                          <div className={cn(
                            "relative z-10 flex size-7 items-center justify-center rounded-full ring-4 ring-background shrink-0",
                            isNegative ? "bg-rose-500/15 text-rose-500" : isPositive ? "bg-emerald-500/15 text-emerald-500" : "bg-muted text-muted-foreground"
                          )}>
                            <span className="size-2 rounded-full bg-current" />
                          </div>
                          <div className="flex-1 min-w-0 pb-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-medium">{log.adminName as string || "System"}</span>
                              <Badge variant="outline" className="text-[10px] font-mono">{action}</Badge>
                            </div>
                            {log.details && (
                              <p className="text-xs text-muted-foreground mt-0.5">{log.details as string}</p>
                            )}
                            <p className="text-[11px] text-muted-foreground mt-0.5">{formatDateTime(log.createdAt as string)} · {timeAgo(log.createdAt as string)}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                )}
              </TabsContent>

              {/* Manage */}
              <TabsContent value="manage" className="space-y-4 mt-4">
                <div className="rounded-lg border border-border p-4 space-y-3">
                  <p className="text-sm font-semibold flex items-center gap-2"><ShieldAlert className="size-4" /> Account status</p>
                  <div className="grid grid-cols-3 gap-2">
                    <Button variant="outline" onClick={() => doStatus("active")} className="justify-start"><UserCheck className="size-4 text-emerald-500" /> Activate</Button>
                    <Button variant="outline" onClick={() => doStatus("suspended")} className="justify-start"><Pause className="size-4 text-amber-500" /> Suspend</Button>
                    <Button variant="outline" onClick={() => doStatus("banned")} className="justify-start"><Ban className="size-4 text-rose-500" /> Ban</Button>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Ban reason (if banning)</Label>
                    <Input value={banReason} onChange={(e) => setBanReason(e.target.value)} placeholder="Reason for ban..." />
                  </div>
                </div>

                <div className="rounded-lg border border-border p-4 space-y-3">
                  <p className="text-sm font-semibold flex items-center gap-2"><KeyRound className="size-4" /> Security</p>
                  <Button variant="outline" onClick={resetPassword} className="w-full justify-start">
                    <KeyRound className="size-4" /> Reset password to "newpass123"
                  </Button>
                </div>

                {/* Impersonation (super admin only) */}
                <div className="rounded-lg border border-violet-500/30 bg-violet-500/5 p-4 space-y-3">
                  <p className="text-sm font-semibold flex items-center gap-2 text-violet-600 dark:text-violet-400"><UserRound className="size-4" /> Impersonation</p>
                  <p className="text-xs text-muted-foreground">Generate a one-time token to sign in as this user for support debugging. Token expires in 1 hour. The action is logged to the audit trail.</p>
                  {impersonateToken ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <Input
                          readOnly
                          value={impersonateToken}
                          className="font-mono text-xs"
                          onClick={(e) => e.currentTarget.select()}
                        />
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => {
                            navigator.clipboard.writeText(impersonateToken)
                            toast.success("Token copied to clipboard")
                          }}
                          title="Copy token"
                        >
                          <Copy className="size-4" />
                        </Button>
                      </div>
                      <p className="text-[11px] text-violet-500">Set this as the <code className="font-mono">user_session</code> cookie in the end-user app to impersonate.</p>
                      <Button variant="ghost" size="sm" className="w-full" onClick={() => setImpersonateToken(null)}>
                        <X className="size-3.5" /> Clear token
                      </Button>
                    </div>
                  ) : (
                    <Button variant="outline" onClick={impersonate} disabled={impersonateLoading || user.accountStatus !== "active"} className="w-full justify-start border-violet-500/30 hover:bg-violet-500/10">
                      {impersonateLoading ? <Loader2 className="size-4 animate-spin" /> : <UserRound className="size-4" />}
                      Generate impersonation token
                    </Button>
                  )}
                  {user.accountStatus !== "active" && (
                    <p className="text-[11px] text-rose-500">User must be active to impersonate.</p>
                  )}
                </div>

                <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
                  <p className="text-sm font-semibold flex items-center gap-2 text-rose-600 dark:text-rose-400"><Trash2 className="size-4" /> Danger zone</p>
                  <p className="text-xs text-muted-foreground">Deleting a user permanently removes their account, subscriptions, and sessions. This cannot be undone.</p>
                  <Button variant="destructive" onClick={deleteUser} className="w-full">
                    <Trash2 className="size-4" /> Delete user permanently
                  </Button>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

function InfoTile({ icon: Icon, label, value }: { icon: React.ElementType; label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground mb-1">
        <Icon className="size-3.5" /> {label}
      </p>
      <div className="text-sm font-medium truncate">{value}</div>
    </div>
  )
}

function CreateUserDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (o: boolean) => void; onCreated: () => void }) {
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [phone, setPhone] = useState("")
  const [city, setCity] = useState("")
  const [password, setPassword] = useState("")
  const [provider, setProvider] = useState("email")
  const [loading, setLoading] = useState(false)

  async function submit() {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, name, phone, city, authProvider: provider, password }),
      })
      if (!res.ok) {
        const d = await res.json().catch(() => ({}))
        throw new Error(d.error || "Failed")
      }
      toast.success("User created")
      onCreated()
      onOpenChange(false)
      setEmail(""); setName(""); setPhone(""); setCity(""); setPassword(""); setProvider("email")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create new user</DialogTitle>
          <DialogDescription>Add a user account manually. They can sign in with the provided credentials.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" />
            </div>
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@example.com" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91..." />
            </div>
            <div className="space-y-1.5">
              <Label>City</Label>
              <Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="Mumbai" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Auth provider</Label>
              <Select value={provider} onValueChange={setProvider}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="email">Email</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="apple">Apple</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Password {provider === "email" && "*"}</Label>
              <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Set initial password" />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading || !email}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create user
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
