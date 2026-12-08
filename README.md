# JoPOS — RM Pempek "Dapur'e Mamiku" Information System

JoPOS is a multi-branch web information system for procurement, central-to-branch distribution, raw material and menu inventory, recipe-driven kitchen production, bulk catering orders, retail point of sale (POS), and executive reporting for RM Pempek "Dapur'e Mamiku".

The application runs on **Next.js 16 (App Router + Turbopack)** with **TypeScript (strict mode)** as the default framework, while **Vite + Vitest** is used exclusively as the unit and integration test runner.

---

## Table of Contents

1. [Business Context & Core Problems Solved](#business-context--core-problems-solved)
2. [Tech Stack](#tech-stack)
3. [Modules & Application Routes (M1–M7)](#modules--application-routes-m1m7)
4. [User Roles & RBAC Matrix](#user-roles--rbac-matrix)
5. [Deterministic Business Rules & Invariants](#deterministic-business-rules--invariants)
6. [Architecture & API Adapter Layer](#architecture--api-adapter-layer)
7. [Directory Structure](#directory-structure)
8. [Getting Started](#getting-started)
9. [Demo Accounts (Mock Mode)](#demo-accounts-mock-mode)
10. [Testing & Verification](#testing--verification)
11. [Scope Guardrails (Out-of-Scope)](#scope-guardrails-out-of-scope)
12. [Project Stakeholders & Team](#project-stakeholders--team)

---

## Business Context & Core Problems Solved

RM Pempek "Dapur'e Mamiku" operates one central kitchen (`CENTRAL`) and multiple remote outlets (`BRANCH`). JoPOS replaces a legacy PHP/MySQL prototype to address four operational issues:

1. **Raw Material Leakage & Discrepancies**: Tracks central shipments (`IN_TRANSIT`), requires branch confirmation (`qtyReceived`), computes `discrepancyQty = qtySent - qtyReceived` in real time, enforces mandatory discrepancy notes when quantities differ, and surfaces every mismatch in the Owner's discrepancy report.
2. **Multi-Branch Visibility**: Gives the Owner and Central Admin consolidated visibility into raw material stocks, finished menu stocks, kitchen production, and sales across all branches, while locking Cashiers to their assigned branch.
3. **Authentication & Role Isolation**: Replaces passwordless employee name login with role-based access control (`OWNER`, `ADMIN`, `CASHIER`), inactive-account blocking, generic credential errors, and strict server/adapter-level branch isolation.
4. **Reporting & Automated Verification**: Provides period- and branch-filtered reports (Sales, Procurement, Stock, Material Discrepancy) with CSV export, thermal receipt printing (`58mm`/`80mm`), and automated Vitest unit and integration suites.

---

## Tech Stack

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| **Application Framework** | Next.js (App Router, Turbopack) | `16.5.1` (`cacheComponents`, `partialPrefetching`, `reactCompiler`) |
| **UI Library** | React + React DOM | `19.3.1` |
| **Language** | TypeScript | `5.8.x` (`strict: true`, `noImplicitAny: true`) |
| **Styling & Typography** | Tailwind CSS v4 (`@tailwindcss/turbopack`) | `4.3.3` + `next/font/google` (Fraunces, Plus Jakarta Sans, JetBrains Mono) |
| **Icons & Charts** | Lucide React, Recharts | `lucide-react` `0.511+`, `recharts` `2.15+` |
| **Server & Client State** | TanStack Query v5, Zustand v5 | Server cache/invalidation + auth session & POS cart state |
| **Forms & Validation** | React Hook Form + Zod | Client-side schema validation + adapter/server re-validation |
| **Testing (Test-Only Vite)** | Vitest + Vite + React Testing Library + jsdom | `vitest` `3.1+`, `vite` `6.3+`, `@testing-library/user-event`, `@testing-library/jest-dom` |
| **Linting** | ESLint (`eslint-config-next`) | `10.x` / `16.5.1` |
| **Localization** | Indonesian UI, IDR (`Rp15.000`), WIB (`UTC+7`) | `DD/MM/YYYY` in UI, ISO 8601 (`+07:00`) in API/data |

---

## Modules & Application Routes (M1–M7)

| Module | Routes | Capabilities |
| --- | --- | --- |
| **M1 — Authentication & RBAC** | `/login`, `/unauthorized` | Credential validation, inactive account rejection, role-based landing redirect (`OWNER`/`ADMIN` -> `/dashboard`, `CASHIER` -> `/pos`), route & resource guards. |
| **M2 — Master Data** | `/master/branches`, `/master/users`, `/master/units`, `/master/raw-materials`, `/master/menus`, `/master/suppliers`, `/master/customers` | Full CRUD for 7 entities, recipe composition per menu (`menu_recipes`), real-time search, active/inactive filter, duplicate code/SKU rejection, and soft delete (`isActive = false`). |
| **M3 — Procurement, Shipments & Receiving** | `/procurement/purchases`, `/procurement/shipments`, `/procurement/receiving` | Multi-item supplier purchases (adds to `CENTRAL` stock), central-to-branch shipments (validates & deducts `CENTRAL` stock), and immutable branch confirmation with automatic discrepancy calculation. |
| **M4 — Inventory & Production** | `/inventory/stocks`, `/inventory/production`, `/inventory/mutations` | Raw & menu stock tabs per branch, low-stock badges (`qtyOnHand <= minStockThreshold`), recipe auto-filled production batches with atomic stock deduction/addition, and paginated immutable `stock_mutations` audit log. |
| **M5 — Bulk Orders** | `/orders`, `/orders/new`, `/orders/[id]` | Catering/bulk order intake with quick customer creation, DP/partial/full payment tracking, strict 4-stage state machine, and idempotent stock deduction (`BULK_ORDER_OUT`) on completion. |
| **M6 — Retail POS & Receipts** | `/pos`, `/sales/history` | Two-column cashier UI, real-time stock checks (out-of-stock items disabled), instant change math, `58mm`/`80mm` `@media print` receipt preview, and receipt reprint history. |
| **M7 — Dashboard & Reports** | `/dashboard`, `/reports/sales`, `/reports/procurement`, `/reports/stock`, `/reports/discrepancy` | KPI summary cards, sales trend chart by branch, low-stock alert table, branch shipment accuracy cards, CSV export, and print-clean report views. |

---

## User Roles & RBAC Matrix

The system defines 3 authenticated roles and 2 passive master entities (`Supplier` and `Customer`, no login access):

| Module / Feature | OWNER | ADMIN | CASHIER | Data Scope |
| --- | --- | --- | --- | --- |
| **Dashboard & KPIs** | Read (All Branches) | Read (Central & Distribution) | Read (Own Branch) | Cashier locked to assigned `branchId` |
| **Master Data (Branches, Users, Units, Materials, Menus, Suppliers)** | Read | Full CRUD | Read (Menus only) | Admin must be assigned to `CENTRAL` |
| **Master Customers** | Read | Full CRUD | Create & Read | Used for bulk order recording |
| **Procurement (Purchases)** | Read | Create, Read | No Access | Increases `CENTRAL` raw stock |
| **Shipments (Central -> Branch)** | Read | Create, Read | No Access | Deducts `CENTRAL` raw stock |
| **Receiving Confirmation** | Read | Read | Update (`qtyReceived`) | Cashier can confirm own branch only |
| **Inventory & Production** | Read | Full CRUD (Central/All) | Create & Read (Own Branch) | Atomic raw out + menu in |
| **Bulk Orders** | Read | Full CRUD | Create, Read, Update | Strict sequential state transitions |
| **Retail POS** | Read | Read | Create, Read, Print | Deducts active branch menu stock |
| **Reports & CSV Export** | Full Read + Export | Read + Export | Read (Own Branch) | Date range & branch filters |

---

## Deterministic Business Rules & Invariants

All core formulas and state transitions live as pure functions in `src/lib/calculations.ts` and `src/lib/orderStateMachine.ts`:

- **Procurement**:
  - `procurement_item.subtotal = qty * unitCost`
  - `procurement.totalCost = SUM(items.subtotal)`
  - Atomically increases `branch_raw_stocks[CENTRAL, material] += qty` and logs `PROCUREMENT_IN`.
- **Shipment & Discrepancy**:
  - Dispatching (`IN_TRANSIT`) validates sufficient central stock and deducts `branch_raw_stocks[CENTRAL, material] -= qtySent` (`SHIPMENT_OUT`).
  - Confirming receipt adds `branch_raw_stocks[TO_BRANCH, material] += qtyReceived` (`SHIPMENT_IN`) and calculates `discrepancyQty = qtySent - qtyReceived`.
  - All items with `discrepancyQty === 0` -> `RECEIVED`. Any item with `discrepancyQty !== 0` -> `DISCREPANCY` and requires a non-empty `discrepancyNote`. Confirmed shipments are immutable.
- **Low-Stock Flag**:
  - `isLowStock = qtyOnHand <= minStockThreshold`.
- **Production**:
  - Pre-fills material usage via `qtyPerUnit * qtyProduced` (editable for actual usage).
  - Rejects atomically if any required material has `qtyOnHand < qtyUsed`; otherwise logs `PRODUCTION_OUT` for raw materials and `PRODUCTION_IN` for the menu item.
- **Retail POS**:
  - `item.subtotal = item.qty * item.unitPrice`, `totalAmount = SUM(items.subtotal)`.
  - If `paymentStatus === 'PAID'`, requires `amountPaid >= totalAmount` and computes `changeAmount = amountPaid - totalAmount`.
  - Atomically deducts `branch_menu_stocks[branch, menu] -= item.qty` and logs `SALE_OUT`.
- **Bulk Order State Machine**:
  - Strictly sequential: `RECEIVED -> PROCESSING -> READY -> COMPLETED` (no backward or skipped transitions).
  - Transitioning to `COMPLETED` requires `paymentStatus === 'PAID'` and records `BULK_ORDER_OUT` idempotently.

---

## Architecture & API Adapter Layer

All API access is strictly isolated inside `src/api/`. UI features, components, and utility libraries never call `fetch` directly.

- `src/api/dataAdapter.ts` exposes a unified `DataAdapter` interface with two implementations:
  - `MockDataAdapter` (default when `NEXT_PUBLIC_API_MODE=mock`): stateful in-memory seeded database (`src/api/mockSeed.ts`) enforcing RBAC, branch isolation, atomic validations, and mutation logs.
  - `HttpDataAdapter` (when `NEXT_PUBLIC_API_MODE=api`): delegates to `src/api/client.ts` against `NEXT_PUBLIC_API_BASE_URL` using the centralized endpoints in `src/api/endpoints.ts`.

---

## Directory Structure

```text
jopos/
├── next.config.ts                # Next.js 16 config (Turbopack, React Compiler, Cache Components)
├── vitest.config.ts              # Vite/Vitest config (test runner only)
├── tsconfig.json                 # TypeScript strict configuration
├── eslint.config.mjs             # ESLint Next.js configuration
├── .env.example                  # NEXT_PUBLIC_API_MODE & NEXT_PUBLIC_API_BASE_URL
└── src/
    ├── api/                      # Centralized API layer (client, endpoints, mockSeed, dataAdapter, *.api.ts)
    ├── app/                      # Next.js App Router pages, layouts, globals.css, providers
    │   ├── login/page.tsx
    │   ├── unauthorized/page.tsx
    │   └── (protected)/          # Auth-guarded route segments (dashboard, master/*, procurement/*, inventory/*, orders/*, pos, sales/history, reports/*)
    ├── components/
    │   ├── layout/               # AppLayout, BranchBadge, role-filtered navigation
    │   └── ui/                   # Reusable UI primitives, modal, pagination, toast notifications
    ├── features/                 # Feature modules (auth, dashboard, master-data, procurement, inventory, bulk-orders, pos, reports)
    ├── lib/                      # Pure functions (calculations.ts, orderStateMachine.ts, permissions.ts, formatters.ts)
    ├── types/                    # Domain interfaces & enums (domain.ts)
    └── tests/
        ├── setup.ts              # jsdom, jest-dom, and next/navigation + next/link test mocks
        ├── testAppHarness.tsx    # Test router harness for Next.js App Router integration specs
        ├── unit/                 # Pure logic unit tests (calculations, state machine, RBAC)
        └── integration/          # End-to-end feature flow tests (auth, shipment discrepancy, production & POS)
```

---

## Getting Started

### Prerequisites

- Node.js `20+` (tested on `v22.23.2`)
- npm `10+`

### Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional; defaults to mock mode)
cp .env.example .env.local

# 3. Start Next.js development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Unauthenticated requests redirect to `/login`.

### Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js development server (`next dev`) |
| `npm run build` | Create production Next.js build (`next build`) |
| `npm run start` | Serve production Next.js build (`next start`) |
| `npm run typecheck` | Run TypeScript strict compiler check (`tsc --noEmit`) |
| `npm run lint` | Run ESLint (`eslint`) |
| `npm test` | Run Vitest unit & integration test suites (`vitest run`) |
| `npm run test:watch` | Run Vitest in watch mode (`vitest`) |

---

## Demo Accounts (Mock Mode)

When `NEXT_PUBLIC_API_MODE` is unset or set to `mock`, `/login` includes one-click demo credential buttons backed by `src/api/mockSeed.ts`:

| Role | Username | Password | Assigned Branch |
| --- | --- | --- | --- |
| `OWNER` | `pemilik` | `pemilik123` | All Branches (Central `PST-01`) |
| `ADMIN` | `admin` | `admin123` | `Dapur'e Mamiku Pusat (Darmo)` (`PST-01`) |
| `CASHIER` | `kasir.ketintang` | `kasir123` | `Cabang Ketintang (UNESA)` (`CBG-01`) |
| `CASHIER` | `kasir.rungkut` | `kasir123` | `Cabang Rungkut Industri` (`CBG-02`) |
| `CASHIER` (Inactive) | `kasir.nonaktif` | `kasir123` | Blocked at login (`isActive: false`) |

---

## Testing & Verification

Tests run on **Vitest + jsdom + React Testing Library** (`vitest.config.ts`) without requiring a running Next.js server:

```bash
npm test
npm run typecheck
npm run build
```

### Automated Test Suites (6 Files, 20 Tests)

- **Unit Tests (`src/tests/unit/`)**:
  - `calculations.test.ts` (7 tests): POS subtotals/totals, `PAID`/`UNPAID` change validation, procurement total, shipment discrepancy (exact, shortage, surplus, mandatory note), low-stock threshold, recipe math.
  - `orderStateMachine.test.ts` (3 tests): sequential bulk order transitions, rejection of skipped/backward transitions, and `PAID` enforcement before `COMPLETED`.
  - `permissions.test.ts` (4 tests): `OWNER`, `ADMIN`, and `CASHIER` RBAC permissions, branch isolation, shipment confirmation ownership, and default landing routes.
- **Integration Tests (`src/tests/integration/`)**:
  - `authFlow.test.tsx` (3 tests): Cashier login redirect to `/pos`, forbidden route redirect (`/procurement` -> `/unauthorized`), generic error on SQLi/bad password, inactive user block.
  - `shipmentDiscrepancy.test.tsx` (1 test): Admin dispatches `20 kg` from Central (`-20 kg`), cross-branch Cashier blocked, target Cashier blocked without discrepancy note, confirms `18 kg` with note (`+18 kg`), and Owner Discrepancy Report records `2 kg` discrepancy.
  - `productionAndPos.test.tsx` (2 tests): Recipe-based production raw deduction & atomic insufficient-stock rejection, plus POS 5-item checkout with disabled guard when underpaid, stock deduction, and receipt rendering.

---

## Scope Guardrails (Out-of-Scope)

Per the project specification, the following are intentionally excluded:

- Third-party OAuth, SSO, 2FA, or customer/supplier logins
- Automated payment gateways (Midtrans, Xendit, QRIS API) — payment methods are recorded manually
- Native hardware/thermal printer drivers (uses browser `window.print()` with `@media print` CSS)
- General ledger accounting, tax calculation, payroll, AI/ML forecasting, and WhatsApp/email notifications
- Third-party logistics couriers, marketplaces, multi-currency, and native mobile apps

---

## Project Stakeholders & Team

- **Client / Business Owner**: Jonathan Immanuel — RM Pempek "Dapur'e Mamiku"
- **Project Manager**: Argo Kusuma
- **Engineering Team**: Kelompok 3 — Teknik Informatika, Universitas Negeri Surabaya (UNESA)
