"use client"

import * as React from "react"
import { useState, useMemo } from "react"
import {
  LayoutDashboard, Users, CreditCard, MonitorSmartphone, Megaphone,
  Settings as SettingsIcon, ScrollText, UserCog, HeartPulse, LogOut,
  Menu, X, Moon, Sun, Search, ChevronRight, Bell,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Sheet, SheetContent } from "@/components/ui/sheet"
import { useTheme } from "next-themes"
import { cn, initials, timeAgo } from "@/lib/utils"
import { adminApi, type AdminUser } from "@/lib/admin-api"
import { toast } from "sonner"

import { DashboardView } from "@/components/admin/views/dashboard"
import { UsersView } from "@/components/admin/views/users"
import { SubscriptionsView } from "@/components/admin/views/subscriptions"
import { SessionsView } from "@/components/admin/views/sessions"
import { AnnouncementsView } from "@/components/admin/views/announcements"
import { SettingsView } from "@/components/admin/views/settings"
import { AuditLogsView } from "@/components/admin/views/audit-logs"
import { AdminsView } from "@/components/admin/views/admins"

export type ViewKey =
  | "dashboard" | "users" | "subscriptions" | "sessions"
  | "announcements" | "settings" | "audit-logs" | "admins"

const navGroups: Array<{
  label: string
  items: Array<{ key: ViewKey; label: string; icon: React.ElementType; description: string }>
}> = [
  {
    label: "Overview",
    items: [
      { key: "dashboard", label: "Dashboard", icon: LayoutDashboard, description: "Key metrics & growth charts" },
    ],
  },
  {
    label: "Manage",
    items: [
      { key: "users", label: "Users", icon: Users, description: "Accounts & profiles" },
      { key: "subscriptions", label: "Subscriptions", icon: CreditCard, description: "Plans & payments" },
      { key: "sessions", label: "Sessions", icon: MonitorSmartphone, description: "Active login sessions" },
    ],
  },
  {
    label: "Control",
    items: [
      { key: "announcements", label: "Announcements", icon: Megaphone, description: "Broadcast messages" },
      { key: "settings", label: "Site Settings", icon: SettingsIcon, description: "Features & pricing" },
      { key: "admins", label: "Admin Team", icon: UserCog, description: "Admin accounts" },
      { key: "audit-logs", label: "Audit Logs", icon: ScrollText, description: "Action history" },
    ],
  },
]

export function AdminApp({ admin, onLogout }: { admin: AdminUser; onLogout: () => void }) {
  const [view, setView] = useState<ViewKey>("dashboard")
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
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

  const currentNav = useMemo(() => {
    for (const g of navGroups) {
      const found = g.items.find((i) => i.key === view)
      if (found) return found
    }
    return navGroups[0].items[0]
  }, [view])

  return (
    <div className="min-h-screen flex bg-background">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
        <SidebarContent view={view} setView={setView} admin={admin} onLogout={handleLogout} />
      </aside>

      {/* Mobile sidebar */}
      <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
        <SheetContent side="left" className="w-72 p-0 bg-sidebar">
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
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border bg-background/80 backdrop-blur-md px-4 lg:px-6">
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setMobileNavOpen(true)}
          >
            <Menu className="size-5" />
          </Button>

          <div className="hidden sm:flex items-center gap-1.5 text-sm">
            <span className="text-muted-foreground">Console</span>
            <ChevronRight className="size-3.5 text-muted-foreground" />
            <span className="font-medium">{currentNav.label}</span>
          </div>

          <div className="flex-1" />

          {/* Theme toggle */}
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            title="Toggle theme"
          >
            {mounted && theme === "dark" ? <Sun className="size-4.5" /> : <Moon className="size-4.5" />}
          </Button>

          {/* Admin chip */}
          <div className="flex items-center gap-2.5 rounded-full border border-border bg-card pl-1 pr-3 py-1">
            <Avatar className="size-7">
              <AvatarFallback className="bg-primary/15 text-primary text-xs font-semibold">
                {admin.avatar || initials(admin.name)}
              </AvatarFallback>
            </Avatar>
            <div className="hidden sm:flex flex-col leading-tight">
              <span className="text-xs font-medium">{admin.name}</span>
              <span className="text-[10px] text-muted-foreground capitalize">{admin.role.replace("_", " ")}</span>
            </div>
          </div>

          <Button variant="ghost" size="icon" onClick={handleLogout} title="Sign out">
            <LogOut className="size-4.5" />
          </Button>
        </header>

        {/* Content */}
        <main className="flex-1 min-w-0 p-4 lg:p-6">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{currentNav.label}</h1>
              <p className="text-sm text-muted-foreground">{currentNav.description}</p>
            </div>
          </div>

          {view === "dashboard" && <DashboardView onNavigate={setView} />}
          {view === "users" && <UsersView />}
          {view === "subscriptions" && <SubscriptionsView />}
          {view === "sessions" && <SessionsView />}
          {view === "announcements" && <AnnouncementsView />}
          {view === "settings" && <SettingsView />}
          {view === "admins" && <AdminsView currentAdmin={admin} />}
          {view === "audit-logs" && <AuditLogsView />}
        </main>

        {/* Footer */}
        <footer className="mt-auto border-t border-border bg-card/50 px-4 lg:px-6 py-3 text-xs text-muted-foreground flex flex-wrap items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} FemWell · Operations Console</span>
          <span>Session: {admin.email} · Last sync {timeAgo(new Date().toISOString())}</span>
        </footer>
      </div>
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
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex h-16 items-center gap-2.5 border-b border-sidebar-border px-5">
        <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm shadow-primary/30">
          <HeartPulse className="size-5" />
        </div>
        <div className="flex flex-col leading-tight">
          <span className="text-sm font-bold">FemWell</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">Admin Console</span>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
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

      {/* Admin footer */}
      <div className="border-t border-sidebar-border p-3">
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
