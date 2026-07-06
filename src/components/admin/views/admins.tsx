"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import {
  UserCog, Plus, ShieldCheck, Clock, Loader2, Crown, CheckCircle2, XCircle,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { toast } from "sonner"
import { adminApi, type AdminUser } from "@/lib/admin-api"
import { formatDateTime, timeAgo, initials } from "@/lib/utils"
import { cn } from "@/lib/utils"

export function AdminsView({ currentAdmin }: { currentAdmin: AdminUser }) {
  const [admins, setAdmins] = useState<Array<AdminUser & { active: boolean; lastLoginAt: string | null; createdAt: string }>>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)

  function load() {
    adminApi.admins().then((d) => {
      setAdmins((d as { admins: Array<AdminUser & { active: boolean; lastLoginAt: string | null; createdAt: string }> }).admins)
    }).catch(() => toast.error("Failed to load"))
      .finally(() => setLoading(false))
  }

  useEffect(() => { load() }, [])

  const isSuper = currentAdmin.role === "super_admin"

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {isSuper ? "Manage admin accounts that can access this console." : "View admin team. Only super admins can add new admins."}
        </p>
        {isSuper && (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="size-4" /> Add admin
          </Button>
        )}
      </div>

      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <Card key={i}>
              <CardContent className="p-5">
                <div className="flex items-start gap-3">
                  <div className="size-12 rounded-full bg-muted animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                    <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
                    <div className="h-5 w-20 animate-pulse rounded bg-muted mt-2" />
                  </div>
                </div>
                <div className="mt-4 pt-3 border-t border-border space-y-2">
                  <div className="h-3 w-full animate-pulse rounded bg-muted" />
                  <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {admins.map((a) => {
            const isCurrent = a.id === currentAdmin.id
            return (
              <Card key={a.id} className={cn(isCurrent && "border-primary/40 ring-1 ring-primary/20")}>
                <CardContent className="p-5">
                  <div className="flex items-start gap-3">
                    <Avatar className="size-12">
                      <AvatarFallback className={cn("font-semibold", a.role === "super_admin" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-primary/10 text-primary")}>
                        {a.avatar || initials(a.name)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="font-semibold truncate">{a.name}</p>
                        {isCurrent && <Badge variant="outline" className="text-xs text-primary border-primary/30">You</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground truncate">{a.email}</p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {a.role === "super_admin" ? (
                          <Badge variant="outline" className="text-xs bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30">
                            <Crown className="size-3 mr-1" /> Super Admin
                          </Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs"><ShieldCheck className="size-3 mr-1" /> Admin</Badge>
                        )}
                        {a.active ? (
                          <Badge variant="outline" className="text-xs text-emerald-500 border-emerald-500/30"><CheckCircle2 className="size-3 mr-1" /> Active</Badge>
                        ) : (
                          <Badge variant="outline" className="text-xs text-rose-500 border-rose-500/30"><XCircle className="size-3 mr-1" /> Disabled</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 space-y-1 text-xs text-muted-foreground border-t border-border pt-3">
                    <p className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><Clock className="size-3.5" /> Last login</span>
                      <span>{timeAgo(a.lastLoginAt)}</span>
                    </p>
                    <p className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5"><UserCog className="size-3.5" /> Created</span>
                      <span>{formatDateTime(a.createdAt)}</span>
                    </p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      )}

      <CreateAdminDialog open={showForm} onOpenChange={setShowForm} onSaved={load} />
    </div>
  )
}

function CreateAdminDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [role, setRole] = useState("admin")
  const [loading, setLoading] = useState(false)

  async function submit() {
    if (!name || !email || !password) { toast.error("All fields required"); return }
    setLoading(true)
    try {
      await adminApi.createAdmin({ name, email, password, role })
      toast.success("Admin created")
      onSaved()
      onOpenChange(false)
      setName(""); setEmail(""); setPassword(""); setRole("admin")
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
          <DialogTitle className="flex items-center gap-2"><UserCog className="size-5 text-primary" /> Add admin</DialogTitle>
          <DialogDescription>Create a new admin account with console access.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-2">
          <div className="space-y-1.5">
            <Label>Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Admin" />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="jane@healthapp.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Password</Label>
            <Input type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Set initial password" />
          </div>
          <div className="space-y-1.5">
            <Label>Role</Label>
            <Select value={role} onValueChange={setRole}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="moderator">Moderator</SelectItem>
                <SelectItem value="super_admin">Super Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={submit} disabled={loading}>
            {loading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Create admin
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
