"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  LayoutDashboard, Users, CreditCard, MonitorSmartphone, Megaphone,
  Settings as SettingsIcon, ScrollText, UserCog, Search, CornerDownLeft,
  User as UserIcon, ArrowRight, Sun, Moon, LogOut, TrendingUp, Server, Radio, Database, Wallet,
} from "lucide-react"
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput,
  CommandItem, CommandList, CommandSeparator, CommandShortcut,
} from "@/components/ui/command"
import { type ViewKey } from "@/components/admin/admin-app"
import { adminApi } from "@/lib/admin-api"
import { initials } from "@/lib/utils"

type UserHit = { id: string; email: string; name: string | null; accountStatus: string }

export function CommandPalette({
  open, onOpenChange, onNavigate, onToggleTheme, onLogout,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onNavigate: (v: ViewKey) => void
  onToggleTheme: () => void
  onLogout: () => void
}) {
  const [search, setSearch] = useState("")
  const [userHits, setUserHits] = useState<UserHit[]>([])
  const [loadingUsers, setLoadingUsers] = useState(false)

  // Debounced user search
  useEffect(() => {
    if (!open) { setSearch(""); setUserHits([]); return }
    if (search.trim().length < 2) { setUserHits([]); return }
    const t = setTimeout(async () => {
      setLoadingUsers(true)
      try {
        const data = await adminApi.users({ search, page: 1, pageSize: 5 }) as { users: UserHit[] }
        setUserHits(data.users)
      } catch { setUserHits([]) }
      finally { setLoadingUsers(false) }
    }, 250)
    return () => clearTimeout(t)
  }, [search, open])

  const navItems: Array<{ key: ViewKey; label: string; icon: React.ElementType; shortcut: string }> = [
    { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, shortcut: "G D" },
    { key: "analytics", label: "Analytics", icon: TrendingUp, shortcut: "G N" },
    { key: "users", label: "Users", icon: Users, shortcut: "G U" },
    { key: "subscriptions", label: "Subscriptions", icon: CreditCard, shortcut: "G S" },
    { key: "sessions", label: "Sessions", icon: MonitorSmartphone, shortcut: "G E" },
    { key: "marketing", label: "Marketing", icon: Radio, shortcut: "G K" },
    { key: "announcements", label: "Announcements", icon: Megaphone, shortcut: "G A" },
    { key: "settings", label: "Site Settings", icon: SettingsIcon, shortcut: "G T" },
    { key: "admins", label: "Admin Team", icon: UserCog, shortcut: "G M" },
    { key: "audit-logs", label: "Audit Logs", icon: ScrollText, shortcut: "G L" },
    { key: "system", label: "System", icon: Server, shortcut: "G Y" },
    { key: "backup", label: "Backup & Restore", icon: Database, shortcut: "G B" },
    { key: "payment", label: "Payment Management", icon: Wallet, shortcut: "G P" },
  ]

  function runNav(key: ViewKey) {
    onNavigate(key)
    onOpenChange(false)
  }

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput
        placeholder="Search pages, users by name/email, or run a command..."
        value={search}
        onValueChange={setSearch}
      />
      <CommandList>
        <CommandEmpty>No results found.</CommandEmpty>

        {/* Navigation */}
        <CommandGroup heading="Navigate">
          {navItems.map((item) => (
            <CommandItem
              key={item.key}
              value={`go ${item.label}`}
              onSelect={() => runNav(item.key)}
              className="group"
            >
              <item.icon className="size-4 text-muted-foreground group-aria-selected:text-primary" />
              <span>Go to {item.label}</span>
              <CommandShortcut>{item.shortcut}</CommandShortcut>
            </CommandItem>
          ))}
        </CommandGroup>

        {/* User search results */}
        {(userHits.length > 0 || (loadingUsers && search.trim().length >= 2)) && (
          <>
            <CommandSeparator />
            <CommandGroup heading={loadingUsers ? "Searching users…" : "Users"}>
              {userHits.map((u) => (
                <CommandItem
                  key={u.id}
                  value={`user ${u.email} ${u.name ?? ""}`}
                  onSelect={() => {
                    onNavigate("users")
                    onOpenChange(false)
                    // Defer to let users view mount, then open drawer
                    setTimeout(() => {
                      window.dispatchEvent(new CustomEvent("admin:open-user", { detail: u.id }))
                    }, 150)
                  }}
                  className="group"
                >
                  <div className="flex size-6 items-center justify-center rounded-md bg-primary/10 text-primary text-[10px] font-semibold">
                    {initials(u.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="block truncate font-medium">{u.name || "Unnamed"}</span>
                    <span className="block truncate text-xs text-muted-foreground">{u.email}</span>
                  </div>
                  <ArrowRight className="size-3.5 text-muted-foreground opacity-0 group-aria-selected:opacity-100" />
                </CommandItem>
              ))}
              {userHits.length === 0 && !loadingUsers && (
                <CommandItem disabled>No users match “{search}”.</CommandItem>
              )}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />

        {/* Quick actions */}
        <CommandGroup heading="Actions">
          <CommandItem
            value="toggle theme dark light"
            onSelect={() => { onToggleTheme(); onOpenChange(false) }}
            className="group"
          >
            <Sun className="size-4 text-muted-foreground group-aria-selected:text-primary" />
            <span>Toggle theme</span>
            <CommandShortcut>⌘ J</CommandShortcut>
          </CommandItem>
          <CommandItem
            value="sign out logout"
            onSelect={() => { onLogout(); onOpenChange(false) }}
            className="group"
          >
            <LogOut className="size-4 text-muted-foreground group-aria-selected:text-primary" />
            <span>Sign out</span>
          </CommandItem>
        </CommandGroup>
      </CommandList>

      <div className="border-t border-border px-3 py-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <CornerDownLeft className="size-3" /> to select
        </span>
        <span className="flex items-center gap-1">
          <Search className="size-3" /> powered by ChandraCycle Console
        </span>
      </div>
    </CommandDialog>
  )
}
