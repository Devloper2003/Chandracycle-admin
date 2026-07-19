"use client"

import * as React from "react"
import { useState, useMemo, useEffect, useCallback } from "react"
import {
  LayoutDashboard, Users, CreditCard, MonitorSmartphone, Megaphone,
  Settings as SettingsIcon, ScrollText, UserCog, HeartPulse, LogOut,
  Menu, X, Moon, Sun, Search, ChevronRight, Bell, Command as CommandIcon,
  TrendingUp, Server, KeyRound, Keyboard as KeyboardIcon, Radio, Database,
  Wallet,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, DropdownMenuLabel, DropdownMenuGroup,
} from "@/components/ui/dropdown-menu"
import { useTheme } from "next-themes"
import { cn, initials, timeAgo } from "@/lib/utils"
import { adminApi, type AdminUser } from "@/lib/admin-api"
import { toast } from "sonner"

import { DashboardView } from "@/components/admin/views/dashboard"
import { AnalyticsView } from "@/components/admin/views/analytics"
import { UsersView } from "@/components/admin/views/users"
import { SubscriptionsView } from "@/components/admin/views/subscriptions"
import { SessionsView } from "@/components/admin/views/sessions"
import { AnnouncementsView } from "@/components/admin/views/announcements"
import { SettingsView } from "@/components/admin/views/settings"
import { AuditLogsView } from "@/components/admin/views/audit-logs"
import { AdminsView } from "@/components/admin/views/admins"
import { SystemView } from "@/components/admin/views/system"
import { MarketingView } from "@/components/admin/views/marketing"
import { BackupView } from "@/components/admin/views/backup"
import { PaymentView } from "@/components/admin/views/payment"
import { CommandPalette } from "@/components/admin/command-palette"
import { NotificationCenter } from "@/components/admin/notification-center"
import { ChangePasswordDialog } from "@/components/admin/change-password-dialog"
import { GlobalSearch } from "@/components/admin/global-search"
import { KeyboardHelp } from "@/components/admin/keyboard-help"
import { MySessionsDialog } from "@/components/admin/my-sessions-dialog"

export type ViewKey =
  | "dashboard" | "analytics" | "users" | "subscriptions" | "sessions"
  | "announcements" | "marketing" | "settings" | "audit-logs" | "admins" | "system" | "backup" | "payment"

const navGroups: Array<{
  label: string
  items: Array<{ key: ViewKey; label: string; icon: React.ElementType; description: string }>
}> = [
  {
    label: "Overview",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, description: "Key metrics & growth charts" },
      { key: "analytics", label: "Analytics", icon: TrendingUp, description: "Revenue, ARPU, churn & cohorts" },
    ],
  },
  {
    label: "Manage",
    items: [
      { key: "users", label: "Users", icon: Users, description: "Accounts & profiles" },
      { key: "subscriptions", label: "Subscriptions", icon: CreditCard, description: "Plans & payments" },
      { key: "sessions", label: "Sessions", icon: MonitorSmartphone, description: "Active login sessions" },
      { key: "marketing", label: "Marketing", icon: Radio, description: "Campaigns, banners & ads" },
    ],
  },
  {
    label: "Control",
    items: [
      { key: "announcements", label: "Announcements", icon: Megaphone, description: "Broadcast messages" },
      { key: "settings", label: "Site Settings", icon: SettingsIcon, description: "Features & pricing" },
      { key: "admins", label: "Admin Team", icon: UserCog, description: "Admin accounts" },
      { key: "audit-logs", label: "Audit Logs", icon: ScrollText, description: "Action history" },
      { key: "system", label: "System", icon: Server, description: "DB, health & feature flags" },
      { key: "backup", label: "Backup & Restore", icon: Database, description: "Database snapshots & recovery" },
      { key: "payment", label: "Payment Management", icon: Wallet, description: "Gateway config & live mode (Super Admin)" },
    ],
  },
]

export function AdminApp({ admin, onLogout }: { admin: AdminUser; onLogout: () => void }) {
  const [view, setView] = useState<ViewKey>("dashboard")
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)
  const [openUserId, setOpenUserId] = useState<string | null>(null)
  const [pwdOpen, setPwdOpen] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [sessionsOpen, setSessionsOpen] = useState(false)
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  React.useEffect(() => setMounted(true), [])

  async function handleLogout() {
    try {
      await adminApi.logout()
    } catch { /* ignore */ }
    toast.success("Signed out")
    onLogout()
  }

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark")
  }, [theme, setTheme])

  // Global keyboard shortcuts: Cmd/Ctrl+K opens command palette, ? opens help
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
      // "?" opens help (shift+/) — only when not typing in an input
      if (e.key === "?" && !["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) {
        e.preventDefault()
        setHelpOpen((o) => !o)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  // Listen for "open user" events from the command palette
  useEffect(() => {
    function onOpenUser(e: Event) {
      const id = (e as CustomEvent<string>).detail
      if (id) {
        setView("users")
        setOpenUserId(id)
      }
    }
    window.addEventListener("admin:open-user", onOpenUser as EventListener)
    return () => window.removeEventListener("admin:open-user", onOpenUser as EventListener)
  }, [])

  const currentNav = useMemo(() => {
    for (const g of navGroups) {
      const found = g.items.find((i) => i.key === view)
      if (found) return found
    }
    return navGroups[0].items[0]
  }, [view])

  return (
    <div className="min-h-screen flex bg-background" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      {/* Desktop sidebar — sticky, full viewport height */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar sticky top-0 h-screen">
        <SidebarContent view={view} setView={setView} admin={admin} onLogout={handleLogout} />
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-[280px] sm:w-72 p-0 bg-sidebar">
          <SidebarContent
            view={view}
            setView={(v) => { setView(v); setMobileNavOpen(false) }}
            admin={admin}
            onLogout={handleLogout}
          />
        </SheetContent>
      </Sheet>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar — fixed/sticky, mobile-optimized */}
        <header className="sticky top-0 z-30 flex h-14 sm:h-16 items-center gap-2 sm:gap-3 border-b border-border bg-background/95 backdrop-blur-md px-3 sm:px-4 lg:px-6 shadow-sm">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden shrink-0"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-5" />
          </Button>

          <div className="hidden md:flex items-center gap-1.5 text-sm shrink-0">
            <span className="text-muted-foreground">Console</span>
            <ChevronRight className="size-3.5 text-muted-foreground" />
            <span className="font-medium truncate max-w-32">{currentNav.label}</span>
          </div>

          <div className="flex-1" />

          {/* Global search (users, subscriptions, announcements) */}
          <GlobalSearch
            onNavigate={setView}
            onOpenUser={(id) => { setView("users"); setOpenUserId(id) }}
            onOpenSubscription={() => setView("subscriptions")}
          />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setPaletteOpen(true)}
            className="md:hidden"
            title="Search"
          >
            <Search className="size-4.5" />
          </Button>

          {/* Notifications */}
          <NotificationCenter onOpenAudit={() => setView("audit-logs")} />

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            title="Toggle theme (⌘J)"
          >
            {mounted && theme === "dark" ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
          </Button>

          {/* Keyboard shortcuts help */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setHelpOpen(true)}
            title="Keyboard shortcuts (?)"
            className="hidden sm:flex"
          >
            <KeyboardIcon className="size-4.5" />
          </Button>

          {/* Admin profile dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2.5 rounded-full border border-border bg-card pl-1 pr-2.5 py-1 hover:bg-muted/50 transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Avatar className="size-7">
                  <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">
                    {admin.avatar || initials(admin.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="hidden sm:flex flex-col leading-tight text-left">
                  <span className="text-xs font-medium">{admin.name}</span>
                  <span className="text-[10px] text-muted-foreground capitalize">{admin.role.replace("_", " ")}</span>
                </div>
                <ChevronRight className="hidden sm:block size-3 text-muted-foreground rotate-90" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 p-0">
              {/* Header */}
              <div className="flex items-center gap-3 px-3 py-3 border-b border-border">
                <Avatar className="size-10">
                  <AvatarFallback className="bg-primary/15 text-primary text-sm font-semibold">
                    {admin.avatar || initials(admin.name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold truncate">{admin.name}</p>
                  <p className="text-xs text-muted-foreground truncate">{admin.email}</p>
                </div>
                <Badge variant="outline" className="capitalize text-[10px] bg-primary/10 text-primary border-primary/30">
                  {admin.role === "super_admin" ? "★ Super" : admin.role}
                </Badge>
              </div>
              <DropdownMenuLabel className="text-[10px] uppercase tracking-wider text-muted-foreground px-3 py-1.5">Quick navigation</DropdownMenuLabel>
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={() => setView("admins")}>
                  <UserCog className="size-4" /> Admin Team
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setView("system")}>
                  <Server className="size-4" /> System Health
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setView("audit-logs")}>
                  <ScrollText className="size-4" /> Audit Logs
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuItem onClick={toggleTheme}>
                  {mounted && theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
                  <span>Toggle {mounted && theme === "dark" ? "light" : "dark"} mode</span>
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setPwdOpen(true)}>
                  <KeyRound className="size-4" /> Change password
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setSessionsOpen(true)}>
                  <MonitorSmartphone className="size-4" /> My sessions
                </DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleLogout} className="text-rose-500 focus:text-rose-500 focus:bg-rose-500/10">
                <LogOut className="size-4" /> Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </header>

        {/* Content — smooth scroll enabled, max-width for large screens */}
        <main className="flex-1 min-w-0 p-3 sm:p-4 lg:p-5 scroll-smooth">
          <div className="mx-auto max-w-7xl">
            <div className="mb-4 flex items-end justify-between gap-3">
              <div className="min-w-0">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate">{currentNav.label}</h1>
                <p className="text-xs sm:text-sm text-muted-foreground truncate">{currentNav.description}</p>
              </div>
            </div>

          {view === "dashboard" && <DashboardView onNavigate={setView} onOpenUser={(id) => { setView("users"); setOpenUserId(id) }} />}
          {view === "analytics" && <AnalyticsView />}
          {view === "users" && <UsersView openUserId={openUserId} onOpenUserConsumed={() => setOpenUserId(null)} />}
          {view === "subscriptions" && <SubscriptionsView />}
          {view === "sessions" && <SessionsView />}
          {view === "announcements" && <AnnouncementsView />}
          {view === "marketing" && <MarketingView />}
          {view === "settings" && <SettingsView />}
          {view === "admins" && <AdminsView currentAdmin={admin} />}
          {view === "audit-logs" && <AuditLogsView />}
          {view === "system" && <SystemView onNavigate={setView} />}
          {view === "backup" && <BackupView />}
          {view === "payment" && <PaymentView isSuperAdmin={admin.role === "super_admin"} />}
          </div>
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-border bg-card/50 px-3 sm:px-4 lg:px-6 py-2.5 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2" style={{ paddingBottom: "max(0.625rem, env(safe-area-inset-bottom))" }}>
          <span>© {new Date().getFullYear()} ChandraCycle · Operations Console</span>
          <span className="flex items-center gap-3">
            <kbd className="hidden sm:inline-flex h-5 items-center gap-0.5 rounded border border-border bg-muted px-1.5 font-mono text-[10px]">⌘K</kbd>
            <span>Session: {admin.email} · Last sync {timeAgo(new Date().toISOString())}</span>
          </span>
        </footer>
      </div>

      {/* Command palette */}
      <CommandPalette
        open={paletteOpen}
        onOpenChange={setPaletteOpen}
        onNavigate={setView}
        onToggleTheme={toggleTheme}
        onLogout={handleLogout}
      />

      {/* Change password dialog */}
      <ChangePasswordDialog open={pwdOpen} onOpenChange={setPwdOpen} />

      {/* Keyboard shortcuts help */}
      <KeyboardHelp open={helpOpen} onOpenChange={setHelpOpen} onNavigate={setView} />

      {/* My sessions dialog */}
      <MySessionsDialog open={sessionsOpen} onOpenChange={setSessionsOpen} />
    </div>
  )
}

function SidebarContent({
  view, setView, admin, onLogout,
}: {
  view: ViewKey
  setView: (v: ViewKey) => void
  admin: AdminUser
  onLogout: () => void
}) {
  return (
    <div className="flex h-full flex-col flex-1 min-h-0">
      {/* Brand */}
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5 shrink-0">
        <div className="relative flex size-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-chart-4 text-primary-foreground shadow-sm shadow-primary/30">
          <HeartPulse className="size-5" />
          <span className="absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-sidebar" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-bold">ChandraCycle</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Admin Console</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6 min-h-0">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <p className="px-3 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
              {group.label}
            </p>
            {group.items.map((item) => {
              const active = view === item.key
              const Icon = item.icon
              return (
                <button
                  key={item.key}
                  onClick={() => setView(item.key)}
                  className={cn(
                    "group w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all",
                    active
                      ? "bg-primary text-primary-foreground shadow-sm shadow-primary/20"
                      : "text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon className={cn("size-4.5 shrink-0", active ? "text-primary-foreground" : "text-muted-foreground group-hover:text-sidebar-accent-foreground")} />
                  <span className="truncate">{item.label}</span>
                </button>
              )
            })}
          </div>
        ))}
      </nav>

      {/* Admin footer — pinned at bottom */}
      <div className="border-t border-sidebar-border p-3 shrink-0 bg-sidebar">
        <div className="flex items-center gap-2.5 rounded-lg bg-sidebar-accent/50 p-2.5">
          <Avatar className="size-9">
            <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">
              {admin.avatar || initials(admin.name)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate">{admin.name}</p>
            <p className="text-xs text-muted-foreground truncate">{admin.email}</p>
          </div>
          <Button variant="ghost" size="icon" className="size-8 shrink-0" onClick={onLogout}>
            <LogOut className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}
