"use client"

import * as React from "react"
import { useState, useEffect, useCallback } from "react"

export type SavedFilter = {
  id: string
  name: string
  filters: {
    search: string
    status: string
    subStatus: string
    tier: string
    provider: string
  }
  createdAt: string
}

const STORAGE_KEY = "chandracycle_saved_filters"

function load(): SavedFilter[] {
  if (typeof window === "undefined") return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as SavedFilter[]) : []
  } catch {
    return []
  }
}

function save(filters: SavedFilter[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(filters))
  } catch { /* ignore */ }
}

export function useSavedFilters() {
  const [filters, setFilters] = useState<SavedFilter[]>([])

  useEffect(() => {
    setFilters(load())
  }, [])

  const add = useCallback((name: string, f: SavedFilter["filters"]) => {
    const item: SavedFilter = {
      id: `sf_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name,
      filters: f,
      createdAt: new Date().toISOString(),
    }
    setFilters((prev) => {
      const next = [...prev, item]
      save(next)
      return next
    })
    return item
  }, [])

  const remove = useCallback((id: string) => {
    setFilters((prev) => {
      const next = prev.filter((f) => f.id !== id)
      save(next)
      return next
    })
  }, [])

  return { filters, add, remove }
}
