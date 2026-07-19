"use client"

import * as React from "react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog"
import { Keyboard, Command, ArrowRight } from "lucide-react"
import type { ViewKey } from "@/components/admin/admin-app"

const SHORTCUT_GROUPS: Array<{
  label: string
  items: Array<{ keys: string[]; description: string; action?: ViewKey }>
}> = [
  {
    label: "Global",
    items: [
      { keys: ["⌘", "K"], description: "Open command palette (search pages & users)" },
      { keys: ["?"], description: "Show this keyboard shortcuts help" },
      { keys: ["⌘", "J"], description: "Toggle dark/light theme" },
      { keys: ["Esc"], description: "Close dialog / drawer / menu" },
    ],
  },
  {
    label: "Navigation (press G then the letter)",
    items: [
      { keys: ["G", "D"], description: "Go to Dashboard", action: "dashboard" },
      { keys: ["G", "N"], description: "Go to Analytics", action: "analytics" },
      { keys: ["G", "U"], description: "Go to Users", action: "users" },
      { keys: ["G", "S"], description: "Go to Subscriptions", action: "subscriptions" },
      { keys: ["G", "E"], description: "Go to Sessions", action: "sessions" },
      { keys: ["G", "K"], description: "Go to Marketing", action: "marketing" },
      { keys: ["G", "A"], description: "Go to Announcements", action: "announcements" },
      { keys: ["G", "T"], description: "Go to Site Settings", action: "settings" },
      { keys: ["G", "M"], description: "Go to Admin Team", action: "admins" },
      { keys: ["G", "L"], description: "Go to Audit Logs", action: "audit-logs" },
      { keys: ["G", "Y"], description: "Go to System", action: "system" },
      { keys: ["G", "B"], description: "Go to Backup & Restore", action: "backup" },
      { keys: ["G", "P"], description: "Go to Payment Management", action: "payment" },
    ],
  },
]

export function KeyboardHelp({
  open, onOpenChange, onNavigate,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  onNavigate: (v: ViewKey) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="size-5 text-primary" /> Keyboard Shortcuts
          </DialogTitle>
          <DialogDescription>Use these shortcuts to navigate the console faster.</DialogDescription>
        </DialogHeader>
        <div className="space-y-5 py-2 max-h-[60vh] overflow-y-auto scrollbar-thin">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground mb-2">
                {group.label}
              </p>
              <div className="space-y-1">
                {group.items.map((item, i) => (
                  <button
                    key={i}
                    onClick={() => {
                      if (item.action) {
                        onNavigate(item.action)
                        onOpenChange(false)
                      }
                    }}
                    disabled={!item.action}
                    className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-muted/40 transition-colors text-left disabled:cursor-default group"
                  >
                    <span className="text-sm text-muted-foreground group-hover:text-foreground transition-colors flex items-center gap-1.5">
                      {item.action && <ArrowRight className="size-3 text-muted-foreground/50" />}
                      {item.description}
                    </span>
                    <span className="flex items-center gap-1">
                      {item.keys.map((k, j) => (
                        <kbd
                          key={j}
                          className="inline-flex h-6 min-w-6 items-center justify-center rounded border border-border bg-muted px-1.5 font-mono text-[11px] font-medium text-foreground"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="pt-3 border-t border-border flex items-center gap-2 text-xs text-muted-foreground">
            <Command className="size-3.5" />
            <span>Tip: Press <kbd className="rounded border border-border bg-muted px-1 font-mono text-[10px]">⌘K</kbd> anywhere to open the command palette.</span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
