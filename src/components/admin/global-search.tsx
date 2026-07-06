"use client"

import * as React from "react"
import { useEffect, useState, useRef } from "react"
import {
  Search, Users, CreditCard, Megaphone, ArrowRight, Loader2,
  Crown, Hash, FileText,
} from "lucide-react"
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ScrollArea } from "@/components/ui/scroll-area"
import { adminApi } from "@/lib/admin-api"
import { cn, formatCurrency, timeAgo, initials } from "@/lib/utils"
import { TierBadge } from "@/components/admin/status-badges"
import type { ViewKey } from "@/components/admin/admin-app"

type UserHit = { id: string; email: string; name: string | null; city: string | null; subscriptionTier: string; accountStatus: string; lastLoginAt: string | null; type: "user" }
type SubHit = { id: string; type: "subscription"; transactionId: string | null; invoiceId: string | null; status: string; plan: string; total: number; user: { id: string; email: string; name: string | null } }
type AnnHit = { id: string; type: "announcement"; title: string; message: string; type: string; active: boolean; createdAt: string }
type SearchResults = { results: { users: UserHit[]; subscriptions: SubHit[]; announcements: AnnHit[] }; total: number }

export function GlobalSearch({
  onNavigate, onOpenUser, onOpenSubscription,
}: {
  onNavigate: (v: ViewKey) => void
  onOpenUser: (id: string) => void
  onOpenSubscription: () => void
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [results, setResults] = useState<SearchResults | null>(null)
  const [loading, setLoading] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Debounced search
  useEffect(() => {
    if (query.trim().length < 2) { setResults(null); return }
    const t = setTimeout(async () => {
      setLoading(true)
      try {
        const data = await adminApi.search(query.trim()) as SearchResults
        setResults(data)
      } catch { setResults(null) }
      finally { setLoading(false) }
    }, 250)
    return () => clearTimeout(t)
  }, [query])

  const total = results?.total ?? 0
  const hasResults = total > 0

  function selectUser(id: string) {
    onOpenUser(id)
    setOpen(false); setQuery(""); setResults(null)
  }
  function selectAnnouncement() {
    onNavigate("announcements")
    setOpen(false); setQuery(""); setResults(null)
  }
  function selectSubscription() {
    onOpenSubscription()
    setOpen(false); setQuery(""); setResults(null)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          className="hidden md:flex h-9 w-56 lg:w-72 items-center gap-2 rounded-lg border border-border bg-card px-3 text-left text-muted-foreground hover:bg-muted/40 transition-colors"
          onClick={() => setOpen(true)}
        >
          <Search className="size-4 shrink-0" />
          <span className="flex-1 truncate text-sm">Search users, payments, announcements…</span>
          <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground">
            ⌘K
          </kbd>
        </button>
      </PopoverTrigger>
      <PopoverContent
        className="w-[400px] p-0"
        align="start"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Search input */}
        <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
          <Search className="size-4 text-muted-foreground shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Type to search…"
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            autoFocus
          />
          {loading && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
        </div>

        {/* Results */}
        <ScrollArea className="max-h-[400px]">
          {query.trim().length < 2 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <Search className="size-7 mx-auto opacity-30 mb-2" />
              <p>Start typing to search across the platform.</p>
            </div>
          ) : !loading && !hasResults ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <Search className="size-7 mx-auto opacity-30 mb-2" />
              <p>No results for “{query}”.</p>
            </div>
          ) : (
            <div className="p-1">
              {/* Users */}
              {results && results.results.users.length > 0 && (
                <SearchGroup label="Users" icon={Users} count={results.results.users.length}>
                  {results.results.users.map((u) => (
                    <button
                      key={u.id}
                      onClick={() => selectUser(u.id)}
                      className="w-full flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50 transition-colors group text-left"
                    >
                      <Avatar className="size-8 shrink-0">
                        <AvatarFallback className={cn("text-[10px] font-semibold", u.subscriptionTier === "premium" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary")}>
                          {initials(u.name)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate flex items-center gap-1">
                          {u.name || "Unnamed"}
                          {u.subscriptionTier === "premium" && <Crown className="size-3 text-amber-500" />}
                        </p>
                        <p className="text-xs text-muted-foreground truncate">{u.email}</p>
                      </div>
                      <ArrowRight className="size-3.5 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                    </button>
                  ))}
                </SearchGroup>
              )}

              {/* Subscriptions */}
              {results && results.results.subscriptions.length > 0 && (
                <SearchGroup label="Subscriptions" icon={CreditCard} count={results.results.subscriptions.length}>
                  {results.results.subscriptions.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => selectSubscription()}
                      className="w-full flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50 transition-colors group text-left"
                    >
                      <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary shrink-0">
                        <Hash className="size-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate font-mono">{s.transactionId || s.invoiceId || "—"}</p>
                        <p className="text-xs text-muted-foreground truncate">{s.user.name || s.user.email} · {s.plan} · {formatCurrency(s.total)}</p>
                      </div>
                      <Badge variant="outline" className="text-[10px] capitalize shrink-0">{s.status}</Badge>
                    </button>
                  ))}
                </SearchGroup>
              )}

              {/* Announcements */}
              {results && results.results.announcements.length > 0 && (
                <SearchGroup label="Announcements" icon={Megaphone} count={results.results.announcements.length}>
                  {results.results.announcements.map((a) => (
                    <button
                      key={a.id}
                      onClick={() => selectAnnouncement()}
                      className="w-full flex items-center gap-3 rounded-lg p-2 hover:bg-muted/50 transition-colors group text-left"
                    >
                      <div className="flex size-8 items-center justify-center rounded-lg bg-violet-500/10 text-violet-500 shrink-0">
                        <FileText className="size-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{a.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{a.message.slice(0, 60)}…</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(a.createdAt)}</span>
                    </button>
                  ))}
                </SearchGroup>
              )}
            </div>
          )}
        </ScrollArea>
      </PopoverContent>
    </Popover>
  )
}

function SearchGroup({ label, icon: Icon, count, children }: { label: string; icon: React.ElementType; count: number; children: React.ReactNode }) {
  return (
    <div className="mb-1">
      <div className="flex items-center gap-1.5 px-2 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Icon className="size-3" /> {label}
        <span className="ml-auto rounded-full bg-muted px-1.5 py-0.5 text-[9px] tabular-nums">{count}</span>
      </div>
      {children}
    </div>
  )
}
