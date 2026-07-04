"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  Settings as SettingsIcon, Save, Loader2, ToggleLeft, Tag, Wrench,
  HeartPulse, Bell, Mail, DollarSign, ShieldCheck, AlertTriangle,
  Trash2, RotateCcw, Megaphone, Database, Download,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn } from "@/lib/utils"

export function SettingsView() {
  const [settings, setSettings] = useState<Record<string, string>>({})
  const [original, setOriginal] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    adminApi.settings().then((d) => {
      const s = (d as { settings: Record<string, string> }).settings
      setSettings(s)
      setOriginal(s)
    }).catch(() => toast.error("Failed to load settings"))
      .finally(() => setLoading(false))
  }, [])

  const dirty = JSON.stringify(settings) !== JSON.stringify(original)

  function update(key: string, value: string) {
    setSettings((s) => ({ ...s, [key]: value }))
  }

  async function save() {
    setSaving(true)
    try {
      await adminApi.updateSettings(settings)
      setOriginal(settings)
      toast.success("Settings saved")
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed")
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="size-6 animate-spin text-muted-foreground" /></div>

  const bool = (k: string) => settings[k] === "true"

  return (
    <div className="space-y-5">
      {/* Sticky save bar */}
      <div className={cn("sticky top-16 z-20 flex items-center justify-between rounded-lg border border-border bg-card/80 backdrop-blur px-4 py-2.5 transition-all", dirty ? "opacity-100" : "opacity-70")}>
        <p className="text-sm text-muted-foreground">{dirty ? "You have unsaved changes" : "All changes saved"}</p>
        <Button onClick={save} disabled={saving || !dirty}>
          {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
          Save changes
        </Button>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* General */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><Tag className="size-4 text-primary" /> Branding & General</CardTitle>
            <CardDescription>Identity and core configuration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field label="Brand name" value={settings.brand_name || ""} onChange={(v) => update("brand_name", v)} />
            <Field label="Support email" value={settings.support_email || ""} onChange={(v) => update("support_email", v)} icon={Mail} />
            <Field label="Currency" value={settings.currency || ""} onChange={(v) => update("currency", v)} />
          </CardContent>
        </Card>

        {/* Pricing */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><DollarSign className="size-4 text-emerald-500" /> Pricing & GST</CardTitle>
            <CardDescription>Subscription pricing for the Indian market</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field label="Monthly price (INR)" type="number" value={settings.monthly_price_inr || ""} onChange={(v) => update("monthly_price_inr", v)} />
            <Field label="Yearly price (INR)" type="number" value={settings.yearly_price_inr || ""} onChange={(v) => update("yearly_price_inr", v)} />
            <Field label="GST (%)" type="number" value={settings.gst_percent || ""} onChange={(v) => update("gst_percent", v)} />
            <Field label="Trial duration (days)" type="number" value={settings.trial_duration_days || ""} onChange={(v) => update("trial_duration_days", v)} />
            <Field label="Max free insights/day" type="number" value={settings.max_free_insights_per_day || ""} onChange={(v) => update("max_free_insights_per_day", v)} />
          </CardContent>
        </Card>

        {/* Operations */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4 text-violet-500" /> Operations</CardTitle>
            <CardDescription>Signups & maintenance mode</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <ToggleRow
              icon={Wrench}
              label="Maintenance mode"
              description="Temporarily disable the app for end users"
              checked={bool("maintenance_mode")}
              onChange={(v) => update("maintenance_mode", String(v))}
              danger
            />
            <ToggleRow
              icon={Bell}
              label="Allow new signups"
              description="Enable user registration"
              checked={bool("new_signups")}
              onChange={(v) => update("new_signups", String(v))}
            />
          </CardContent>
        </Card>

        {/* Feature flags */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base"><ToggleLeft className="size-4 text-amber-500" /> Feature Flags</CardTitle>
            <CardDescription>Toggle product modules on/off</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1">
            <ToggleRow icon={HeartPulse} label="Period Tracker" description="Cycle & period tracking" checked={bool("feature_period_tracker")} onChange={(v) => update("feature_period_tracker", String(v))} />
            <ToggleRow icon={HeartPulse} label="PCOS Management" checked={bool("feature_pcos_management")} onChange={(v) => update("feature_pcos_management", String(v))} />
            <ToggleRow icon={HeartPulse} label="Fertility Planner" checked={bool("feature_fertility_planner")} onChange={(v) => update("feature_fertility_planner", String(v))} />
            <ToggleRow icon={HeartPulse} label="Pregnancy Companion" checked={bool("feature_pregnancy_companion")} onChange={(v) => update("feature_pregnancy_companion", String(v))} />
            <ToggleRow icon={HeartPulse} label="Menopause Assistant" checked={bool("feature_menopause_assistant")} onChange={(v) => update("feature_menopause_assistant", String(v))} />
            <ToggleRow icon={HeartPulse} label="Community" checked={bool("feature_community")} onChange={(v) => update("feature_community", String(v))} />
            <ToggleRow icon={HeartPulse} label="AI Coach" checked={bool("feature_ai_coach")} onChange={(v) => update("feature_ai_coach", String(v))} />
            <ToggleRow icon={HeartPulse} label="Doctor Finder" checked={bool("feature_doctor_finder")} onChange={(v) => update("feature_doctor_finder", String(v))} />
            <ToggleRow icon={HeartPulse} label="Marketplace (beta)" checked={bool("feature_marketplace")} onChange={(v) => update("feature_marketplace", String(v))} />
          </CardContent>
        </Card>
      </div>

      {/* Danger Zone */}
      <DangerZone />
    </div>
  )
}

function DangerZone() {
  const [busy, setBusy] = useState<string | null>(null)
  const [confirmAction, setConfirmAction] = useState<{ action: string; label: string; olderThanDays?: number } | null>(null)
  const [auditDays, setAuditDays] = useState("90")

  async function runDanger(action: string, olderThanDays?: number) {
    setBusy(action)
    try {
      const res = await adminApi.danger(action, olderThanDays) as { ok?: boolean; deleted?: number; cleared?: string[]; error?: string }
      if (res.error) throw new Error(res.error)
      if (action === "reset_demo") {
        toast.success("Demo data cleared. Run `bun run scripts/seed.ts` to re-seed.")
      } else if (action === "clear_audit_logs") {
        toast.success(`Cleared ${res.deleted ?? 0} audit log entries`)
      } else if (action === "purge_revoked_sessions") {
        toast.success(`Purged ${res.deleted ?? 0} revoked sessions`)
      } else if (action === "clear_announcements") {
        toast.success(`Deleted ${res.deleted ?? 0} inactive announcements`)
      }
      setConfirmAction(null)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Action failed")
    } finally {
      setBusy(null)
    }
  }

  function fullExport(type: "users" | "subscriptions") {
    const url = adminApi.exportUrl(type)
    const a = document.createElement("a")
    a.href = url
    a.download = ""
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    toast.success(`Exporting all ${type}…`)
  }

  const actions = [
    {
      action: "export_users",
      label: "Export all users (CSV)",
      description: "Download every user matching the current filters as a CSV file.",
      icon: Download,
      iconColor: "text-emerald-500",
      iconBg: "bg-emerald-500/10",
      destructive: false,
      onClick: () => fullExport("users"),
    },
    {
      action: "export_subs",
      label: "Export all subscriptions (CSV)",
      description: "Download every subscription record as a CSV file.",
      icon: Download,
      iconColor: "text-emerald-500",
      iconBg: "bg-emerald-500/10",
      destructive: false,
      onClick: () => fullExport("subscriptions"),
    },
    {
      action: "clear_announcements",
      label: "Delete inactive announcements",
      description: "Permanently remove all announcements that are currently disabled.",
      icon: Megaphone,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-500/10",
      destructive: true,
      onClick: () => setConfirmAction({ action: "clear_announcements", label: "delete all inactive announcements" }),
    },
    {
      action: "purge_revoked_sessions",
      label: "Purge revoked sessions",
      description: "Remove all sessions that have already been revoked from the database.",
      icon: RotateCcw,
      iconColor: "text-amber-500",
      iconBg: "bg-amber-500/10",
      destructive: true,
      onClick: () => setConfirmAction({ action: "purge_revoked_sessions", label: "purge all revoked sessions" }),
    },
    {
      action: "clear_audit_logs",
      label: "Clear old audit logs",
      description: "Delete audit log entries older than the specified number of days.",
      icon: Trash2,
      iconColor: "text-rose-500",
      iconBg: "bg-rose-500/10",
      destructive: true,
      onClick: () => setConfirmAction({ action: "clear_audit_logs", label: `delete audit logs older than ${auditDays} days`, olderThanDays: Number(auditDays) }),
      extra: (
        <div className="flex items-center gap-2">
          <Label className="text-xs whitespace-nowrap">Older than</Label>
          <Input type="number" value={auditDays} onChange={(e) => setAuditDays(e.target.value)} className="w-24 h-8" />
          <span className="text-xs text-muted-foreground">days</span>
        </div>
      ),
    },
    {
      action: "reset_demo",
      label: "Reset all demo data",
      description: "Wipe ALL users, subscriptions, sessions, announcements, settings and audit logs. Admin accounts are preserved. Re-seed with `bun run scripts/seed.ts`.",
      icon: Database,
      iconColor: "text-rose-500",
      iconBg: "bg-rose-500/10",
      destructive: true,
      onClick: () => setConfirmAction({ action: "reset_demo", label: "reset ALL demo data" }),
    },
  ]

  return (
    <Card className="border-rose-500/30">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base text-rose-600 dark:text-rose-400">
          <AlertTriangle className="size-4" /> Danger Zone
        </CardTitle>
        <CardDescription>Irreversible & destructive operations — super admin only</CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        {actions.map((a) => (
          <div key={a.action} className="flex flex-col sm:flex-row sm:items-center gap-3 rounded-lg border border-border p-3 hover:bg-muted/30 transition-colors">
            <div className={cn("flex size-9 items-center justify-center rounded-lg shrink-0", a.iconBg)}>
              <a.icon className={cn("size-4.5", a.iconColor)} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium">{a.label}</p>
              <p className="text-xs text-muted-foreground">{a.description}</p>
              {"extra" in a && a.extra && <div className="mt-2">{a.extra}</div>}
            </div>
            <Button
              variant={a.destructive ? "destructive" : "outline"}
              size="sm"
              className="shrink-0"
              onClick={a.onClick}
              disabled={busy !== null}
            >
              {busy === a.action ? <Loader2 className="size-4 animate-spin" /> : null}
              {a.destructive ? "Execute" : "Download"}
            </Button>
          </div>
        ))}
      </CardContent>

      {/* Confirm dialog */}
      <Dialog open={!!confirmAction} onOpenChange={(o) => !o && setConfirmAction(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="size-5" /> Confirm destructive action
            </DialogTitle>
            <DialogDescription>
              You are about to <span className="font-semibold text-foreground">{confirmAction?.label}</span>. This action cannot be undone. Type-confirm below to proceed.
            </DialogDescription>
          </DialogHeader>
          <ConfirmInput
            expected="DELETE"
            onConfirm={() => confirmAction && runDanger(confirmAction.action, confirmAction.olderThanDays)}
            disabled={busy !== null}
          />
        </DialogContent>
      </Dialog>
    </Card>
  )
}

function ConfirmInput({ expected, onConfirm, disabled }: { expected: string; onConfirm: () => void; disabled: boolean }) {
  const [value, setValue] = useState("")
  const matches = value === expected
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>Type <span className="font-mono font-bold text-rose-500">{expected}</span> to confirm</Label>
        <Input value={value} onChange={(e) => setValue(e.target.value.toUpperCase())} placeholder={expected} className="font-mono" autoFocus />
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={() => setValue("")} disabled={disabled}>Cancel</Button>
        <Button variant="destructive" onClick={onConfirm} disabled={!matches || disabled}>
          {disabled ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" />}
          Execute permanently
        </Button>
      </DialogFooter>
    </div>
  )
}

function Field({ label, value, onChange, type = "text", icon: Icon }: {
  label: string
  value: string
  onChange: (v: string) => void
  type?: string
  icon?: React.ElementType
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs">{label}</Label>
      <div className="relative">
        {Icon && <Icon className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />}
        <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} className={Icon ? "pl-9" : ""} />
      </div>
    </div>
  )
}

function ToggleRow({ icon: Icon, label, description, checked, onChange, danger }: {
  icon: React.ElementType
  label: string
  description?: string
  checked: boolean
  onChange: (v: boolean) => void
  danger?: boolean
}) {
  return (
    <div className={cn("flex items-center justify-between rounded-lg p-2.5 hover:bg-muted/40 transition-colors", danger && checked && "bg-rose-500/5")}>
      <div className="flex items-center gap-3">
        <div className={cn("flex size-8 items-center justify-center rounded-lg", danger ? "bg-rose-500/10 text-rose-500" : "bg-muted text-muted-foreground")}>
          <Icon className="size-4" />
        </div>
        <div>
          <p className="text-sm font-medium">{label}</p>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} />
    </div>
  )
}
