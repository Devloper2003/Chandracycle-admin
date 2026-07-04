"use client"

import * as React from "react"
import { useEffect, useState } from "react"
import { Loader2 } from "lucide-react"
import { LoginScreen } from "@/components/admin/login-screen"
import { AdminApp } from "@/components/admin/admin-app"
import { adminApi, type AdminUser } from "@/lib/admin-api"

export default function Home() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    adminApi
      .me()
      .then((d) => setAdmin((d as { admin: AdminUser | null }).admin))
      .catch(() => setAdmin(null))
      .finally(() => setChecking(false))
  }, [])

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3 text-muted-foreground">
          <Loader2 className="size-7 animate-spin text-primary" />
          <p className="text-sm">Loading console...</p>
        </div>
      </div>
    )
  }

  if (!admin) {
    return <LoginScreen onSuccess={setAdmin} />
  }

  return <AdminApp admin={admin} onLogout={() => setAdmin(null)} />
}
