# ChandraCycle Admin Console

A comprehensive admin control panel for managing a women's health app — built with Next.js 16, TypeScript, Prisma, and shadcn/ui.

## Features

### Management Sections (12)
- **Dashboard** — Key metrics, growth charts, recent activity, recently active users, system health
- **Analytics** — ARPU, MRR, ARR, churn rate, cohort retention heatmap, revenue forecast
- **Users** — Full CRUD, bulk actions with progress, flag/star system, saved filters, CSV export
- **Subscriptions** — Plans, payments, activate/deactivate/refund, mini-stats
- **Sessions** — Active login sessions, revoke/delete, CSV export
- **Marketing** — Campaign management (banners, popups, notifications, emails), live preview, budget tracking
- **Announcements** — Broadcast messages with live preview
- **Site Settings** — Feature flags, pricing, maintenance mode, Danger Zone
- **Admin Team** — Admin accounts management
- **Audit Logs** — Action history with admin leaderboard and action breakdown
- **System** — DB stats, health status, feature flags overview
- **Backup & Restore** — Manual + automatic hourly backups, restore with safety backup, activity logs

### Power-User Features
- **Command Palette** (⌘K) — Quick navigation + user search
- **Global Search** — Search across users, subscriptions, and announcements
- **Notification Center** — Live activity feed in topbar
- **Bulk Actions** — Select all matching, activate/suspend/ban with progress dialog
- **CSV Export** — Full server-side export for all data entities
- **Password Change** — Self-service with strength meter
- **User Impersonation** — Generate tokens for support debugging
- **Saved Filters** — Persist filter combinations to localStorage
- **Keyboard Shortcuts** — Full overlay with `?` key
- **Admin Session Management** — View and revoke own sessions

## Tech Stack
- **Framework**: Next.js 16 with App Router
- **Language**: TypeScript 5
- **Database**: Prisma ORM (SQLite)
- **UI**: shadcn/ui + Tailwind CSS 4
- **Charts**: Recharts
- **Icons**: Lucide React

## Getting Started

### Prerequisites
- Node.js 18+ or Bun
- SQLite

### Installation

```bash
# Install dependencies
bun install

# Set up the database
cp .env.example .env
bun run db:push

# Seed demo data (optional)
bun run scripts/seed.ts

# Start the dev server
bun run dev
```

### Default Admin Login
```
Email:    admin@healthapp.com
Password: admin123
```

### Auto-Backup Scheduler

To start the automatic hourly backup scheduler:

```bash
bun run scripts/auto-backup.ts &
```

## Project Structure

```
src/
├── app/
│   ├── api/admin/          # API routes (auth, users, subscriptions, etc.)
│   └── layout.tsx          # Root layout
├── components/
│   ├── admin/
│   │   ├── views/          # 12 management views
│   │   ├── admin-app.tsx   # Main shell (sidebar + topbar)
│   │   ├── command-palette.tsx
│   │   ├── global-search.tsx
│   │   └── ...
│   └── ui/                 # shadcn/ui components
├── lib/
│   ├── admin-auth.ts       # Auth + session management
│   ├── admin-api.ts        # Client API helpers
│   └── db.ts               # Prisma client
└── hooks/
    └── use-saved-filters.ts

prisma/
└── schema.prisma           # Database schema

scripts/
├── seed.ts                 # Demo data seeder
└── auto-backup.ts          # Hourly backup scheduler
```

## License

Private project.
