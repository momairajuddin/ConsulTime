# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM (server), Supabase (mobile app, optional)
- **Authentication**: Email/password with bcrypt + JWT (30-day tokens)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Mobile**: Expo (React Native) with Expo Router

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   ├── dashboard/          # React + Vite web dashboard (Time Tracker Dashboard)
│   └── mobile/             # Expo React Native mobile app (Time Tracker)
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── supabase/               # Supabase SQL schema for mobile app
│   └── schema.sql          # Database tables: clients, time_entries, services, predefined_notes
├── scripts/                # Utility scripts (single workspace package)
│   └── src/                # Individual .ts scripts
├── pnpm-workspace.yaml     # pnpm workspace
├── tsconfig.base.json      # Shared TS options
├── tsconfig.json           # Root TS project references
└── package.json            # Root package with hoisted devDeps
```

## Mobile App (`artifacts/mobile`)

Time tracking and billing app built with Expo (React Native).

### App Structure
- **Navigation**: Tab bar (Home, Clients, Summary, Settings) + Stack (Timer screen as fullscreen modal)
- **State management**: React Context (TimerContext, ClientsContext, LocationContext, AuthContext, ServicesContext) with AsyncStorage persistence. All data contexts (Timer, Clients, Services) are auth-reactive — they clear state on logout and reload fresh data on login/signup via `isAuthenticated` dependency.
- **Authentication**: Email/password registration + login via API server (bcrypt + JWT). AuthContext provides `useAuth()` hook. Protected routing via `useSegments`/`router.replace` pattern in `_layout.tsx`. Token stored in AsyncStorage, validated via `/auth/me` on app start. Auto-logout on 401.
- **Backend**: API server for auth + email. Supabase (configured via `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY`), lazy-init to avoid crashes when not configured
- **Geolocation**: expo-location foreground monitoring with proximity alerts (~150ft / 45.72m). Auto-stop geofence: optional setting to prompt timer stop when user is >500ft (152.4m) from client address.
- **Timer Limits**: Progressive limit system (8h initial → +4h extension → +2h extension, max 14h). Midnight auto-stop when timer crosses midnight.
- **Theme**: Dark/Light mode with ThemeContext (`useTheme()` hook), toggle in Settings. Light: teal (#0D9488) primary. Dark: navy (#0F172A) bg, teal (#2DD4BF) primary. All screens use `createStyles(colors)` + `useMemo` pattern for dynamic theming. Preference persisted via AsyncStorage (`@theme_mode`)

### Screens
- `app/login.tsx` — Login/Sign Up: email + password form, toggle between sign in / create account, client-side validation, password show/hide, themed
- `app/(tabs)/index.tsx` — Home: date/time display, client selector, Start Timer / Specify Time / Cancel buttons, manual time with billing rules + mandatory notes
- `app/timer.tsx` — Timer: live elapsed time, pause/resume with optional reason, stop with session details (notes, expenses, travel, client switch), billing rules applied
- `app/(tabs)/clients.tsx` — Clients: list view with add/delete, FAB for new client, GPS coordinate input with "Use current location" button
- `app/(tabs)/summary.tsx` — Summary: All/Monthly filter, month picker, stats cards (billable, earned, entries, expenses), entry cards with avatar/rate/extras, export FAB, long-press delete
- `app/(tabs)/settings.tsx` — Settings: Manage Clients (add/edit/delete with GPS), Onsite Services CRUD, Predefined Notes CRUD, Send Monthly Report (xlsx email), Subscription management (plan picker modal with Free/Monthly/Yearly tiers), Location Monitoring, Share App, Email Developer, Clear Data

### Key Files
- `constants/colors.ts` — Light and dark color palettes (ThemeColors type)
- `contexts/AuthContext.tsx` — AuthProvider, useAuth hook (user, token, isAuthenticated, login, register, logout, subscription, refreshSubscription, upgradeTier, cancelSubscription). Validates stored token on startup via /auth/me. Auto-clears on 401. Subscription tiers: free (10 entries/month), monthly ($19.99), yearly ($199).
- `contexts/ThemeContext.tsx` — ThemeProvider, useTheme hook (colors, mode, isDark, toggleTheme)
- `contexts/TimerContext.tsx` — Timer state with pause/resume, time entries persistence, predefined notes CRUD, Supabase sync
- `contexts/ClientsContext.tsx` — Client CRUD with AsyncStorage
- `contexts/LocationContext.tsx` — Foreground location monitoring, proximity detection, cooldown after dismissal, geofence auto-stop (500ft / 152.4m threshold, persisted via `@auto_stop_geofence` AsyncStorage key)
- `contexts/ServicesContext.tsx` — Onsite services CRUD with AsyncStorage
- `components/ClientSelector.tsx` — Searchable client picker modal
- `components/ManualTimeModal.tsx` — Manual start/end time entry
- `components/NotesModal.tsx` — Session details: mandatory notes, expenses, travel time, client switcher with grand total
- `components/ProximityAlert.tsx` — "You are near [Client]. Start timer?" popup
- `lib/api.ts` — API client with auto-auth header injection, 401 handling, configurable base URL
- `lib/supabase.ts` — Lazy-init Supabase client (graceful fallback when not configured)
- `lib/billing.ts` — Rounding rules (start down 15min, end up 15min), 30min increments, 2h minimum billable
- `lib/exportReport.ts` — xlsx generation, file save/share, email via expo-mail-composer
- `lib/types.ts` — TypeScript interfaces (Client, TimeEntry, PauseEntry, PredefinedNote, Service)

### Dependencies Added
- `xlsx` — Excel file generation (.xlsx format)
- `expo-file-system` — Write generated files to cache
- `expo-sharing` — Share files via system share sheet
- `expo-mail-composer` — Compose emails with file attachments

### Supabase Schema
SQL schema at `supabase/schema.sql` with tables:
- `clients` — client info with hourly rate, address, GPS coordinates
- `time_entries` — work sessions with duration, billing, notes
- `services` — service catalog with default rates
- `predefined_notes` — quick-select note templates

## Web Dashboard (`artifacts/dashboard`)

React + Vite web dashboard for the Time Tracker app. Shares the same backend API and database as the mobile app.

### Stack
- **Frontend**: React 19, Vite 7, TypeScript
- **UI**: shadcn/ui components, Tailwind CSS, Lucide icons
- **State**: TanStack React Query for server state
- **Routing**: Wouter (lightweight React router)
- **Charts**: Recharts
- **Auth**: JWT stored in localStorage, validated via `/api/auth/me`

### Pages
- `/login` — Email/password login form
- `/register` — Account registration
- `/` — Dashboard with stats cards (clients, hours, revenue, invoices) and activity chart
- `/clients` — Client CRUD with table view and dialog forms
- `/services` — Service CRUD with table view
- `/time-entries` — Time entries list with filters (client, date range)
- `/invoices` — Invoice list with status badges
- `/invoices/new` — Create invoice with line items, auto-populate from time entries
- `/invoices/:id` — Invoice preview with print and email send

### Key Files
- `src/App.tsx` — Route definitions, QueryClient setup, auth expired handler
- `src/lib/api-client.ts` — Fetch wrapper with JWT auth, 401 handling, type definitions
- `src/hooks/use-auth.ts` — Auth hook (login, register, logout, user query)
- `src/hooks/use-clients.ts` — Client CRUD hooks
- `src/hooks/use-services.ts` — Service CRUD hooks
- `src/hooks/use-time-entries.ts` — Time entries query hooks
- `src/hooks/use-invoices.ts` — Invoice CRUD + email send hooks
- `src/components/layout/AppLayout.tsx` — Sidebar navigation + auth guard

### API Routes (user-scoped, require JWT)
- `GET/POST /api/clients` — List/create clients
- `PUT/DELETE /api/clients/:id` — Update/delete client
- `GET/POST /api/services` — List/create services
- `PUT/DELETE /api/services/:id` — Update/delete service
- `GET/POST /api/time-entries` — List/create time entries (supports ?client_id, ?start_date, ?end_date filters)
- `DELETE /api/time-entries/:id` — Delete time entry
- `GET/POST /api/invoices` — List/create invoices
- `GET/PUT/DELETE /api/invoices/:id` — Get/update/delete invoice
- `GET /api/invoices/next-number` — Next sequential invoice number
- `GET/POST /api/predefined-notes` — List/create notes
- `DELETE /api/predefined-notes/:id` — Delete note

### Database Tables (all have user_id FK)
- `clients` — name, address, phone, hourly_rate, latitude, longitude
- `services` — name, default_rate
- `time_entries` — id (uuid, DB-generated), client_id, service_id, start_time, end_time, duration_minutes, billable_minutes, total_amount, notes, pauses, travel_time_minutes, expenses. **Important**: IDs are DB-generated UUIDs — never send client-generated IDs.
- `predefined_notes` — text
- `invoices` — client_id, invoice_number, date, due_date, subtotal, tax_rate, tax_amount, discount, total, notes, status, line_items, sent_at

## TypeScript & Composite Projects

Every package extends `tsconfig.base.json` which sets `composite: true`. The root `tsconfig.json` lists all packages as project references. This means:

- **Always typecheck from the root** — run `pnpm run typecheck`
- **`emitDeclarationOnly`** — we only emit `.d.ts` files during typecheck
- **Project references** — when package A depends on package B, A's `tsconfig.json` must list B in its `references` array

## Root Scripts

- `pnpm run build` — runs `typecheck` first, then recursively runs `build` in all packages that define it
- `pnpm run typecheck` — runs `tsc --build --emitDeclarationOnly` using project references

## Packages

### `artifacts/api-server` (`@workspace/api-server`)

Express 5 API server. Routes live in `src/routes/` and use `@workspace/api-zod` for request and response validation and `@workspace/db` for persistence.

**Routes:**
- `GET /api/healthz` — Health check
- `POST /api/auth/register` — Create account. Body: `{ email, password }`. Returns `{ user, token }`. Requires SESSION_SECRET env var.
- `POST /api/auth/login` — Sign in. Body: `{ email, password }`. Returns `{ user, token }`.
- `GET /api/auth/me` — Validate token. Header: `Authorization: Bearer <token>`. Returns `{ user }`.
- `POST /api/send-email` — Send email via SMTP with optional base64 attachment. Body: `{ to, subject, text, html?, attachment?: { filename, content (base64), contentType? } }`. Uses nodemailer with SMTP_HOST/PORT/USER/PASS/FROM env vars.

**Database tables (PostgreSQL):**
- `users` — id, email (unique), password_hash (bcrypt), created_at

### `lib/db` (`@workspace/db`)

Database layer using Drizzle ORM with PostgreSQL. Exports a Drizzle client instance and schema models.

### `lib/api-spec` (`@workspace/api-spec`)

Owns the OpenAPI 3.1 spec (`openapi.yaml`) and the Orval config (`orval.config.ts`).

Run codegen: `pnpm --filter @workspace/api-spec run codegen`

### `lib/api-zod` (`@workspace/api-zod`)

Generated Zod schemas from the OpenAPI spec.

### `lib/api-client-react` (`@workspace/api-client-react`)

Generated React Query hooks and fetch client from the OpenAPI spec.

### `scripts` (`@workspace/scripts`)

Utility scripts package. Run scripts via `pnpm --filter @workspace/scripts run <script>`.
