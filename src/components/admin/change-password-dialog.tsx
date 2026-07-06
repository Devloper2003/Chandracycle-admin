"use client"

import * as React from "react"
import { useState } from "react"
import { KeyRound, Loader2, Eye, EyeOff, Check, Lock } from "lucide-react"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { toast } from "sonner"
import { adminApi } from "@/lib/admin-api"
import { cn } from "@/lib/utils"

export function ChangePasswordDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [current, setCurrent] = useState("")
  const [next, setNext] = useState("")
  const [confirm, setConfirm] = useState("")
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [loading, setLoading] = useState(false)

  function reset() {
    setCurrent(""); setNext(""); setConfirm(""); setShowCurrent(false); setShowNew(false)
  }

  const strength = passwordStrength(next)
  const matches = next === confirm && next.length > 0
  const canSubmit = current.length > 0 && next.length >= 8 && matches && !loading

  async function submit() {
    if (!canSubmit) return
    setLoading(true)
    try {
      await adminApi.changePassword(current, next)
      toast.success("Password changed successfully")
      reset()
      onOpenChange(false)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to change password")
    } finally {
      setLoading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o) }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="size-5 text-primary" /> Change Password</DialogTitle>
          <DialogDescription>Update your admin account password. You'll need to enter your current password.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          {/* Current password */}
          <div className="space-y-1.5">
            <Label>Current password</Label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                type={showCurrent ? "text" : "password"}
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                className="pl-9 pr-9"
                placeholder="••••••••"
                autoFocus
              />
              <button type="button" onClick={() => setShowCurrent((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showCurrent ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
          </div>

          {/* New password */}
          <div className="space-y-1.5">
            <Label>New password</Label>
            <div className="relative">
              <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
              <Input
                type={showNew ? "text" : "password"}
                value={next}
                onChange={(e) => setNext(e.target.value)}
                className="pl-9 pr-9"
                placeholder="At least 8 characters"
              />
              <button type="button" onClick={() => setShowNew((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                {showNew ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            {/* Strength meter */}
            {next.length > 0 && (
              <div className="space-y-1">
                <div className="flex gap-1">
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={cn(
                        "h-1 flex-1 rounded-full transition-colors",
                        i < strength.score
                          ? strength.score <= 1 ? "bg-rose-500"
                            : strength.score <= 2 ? "bg-amber-500"
                            : strength.score <= 3 ? "bg-yellow-500"
                            : "bg-emerald-500"
                          : "bg-muted"
                      )}
                    />
                  ))}
                </div>
                <p className={cn("text-[11px]", strength.score <= 1 ? "text-rose-500" : strength.score <= 3 ? "text-amber-500" : "text-emerald-500")}>
                  {strength.label}
                </p>
              </div>
            )}
          </div>

          {/* Confirm password */}
          <div className="space-y-1.5">
            <Label>Confirm new password</Label>
            <div className="relative">
              <Check className={cn("absolute left-3 top-1/2 -translate-y-1/2 size-4", matches ? "text-emerald-500" : "text-muted-foreground")} />
              <Input
                type={showNew ? "text" : "password"}
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="pl-9"
                placeholder="Re-enter new password"
              />
            </div>
            {confirm.length > 0 && !matches && (
              <p className="text-[11px] text-rose-500">Passwords do not match</p>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => { reset(); onOpenChange(false) }}>Cancel</Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            Change password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function passwordStrength(pwd: string): { score: number; label: string } {
  let score = 0
  if (pwd.length >= 8) score++
  if (pwd.length >= 12) score++
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++
  if (/[0-9]/.test(pwd)) score++
  if (/[^A-Za-z0-9]/.test(pwd)) score++
  const labels = ["Very weak", "Weak", "Fair", "Good", "Strong", "Very strong"]
  return { score: Math.min(score, 4), label: labels[Math.min(score, 4)] }
}
