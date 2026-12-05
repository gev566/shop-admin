# Shop Admin

[Русская версия](README.ru.md) · **Live demo:** https://gev566.github.io/shop-admin/

An admin panel for an online store: dashboard, products, orders, customers, roles and settings.

**Stack:** Nuxt 4, Vue 3 (Composition API), TypeScript (strict), Pinia, Vitest, Playwright, ESLint, GitHub Actions.

![Dashboard](docs/dashboard.png)

| Products | Order | Mobile |
|---|---|---|
| ![Products](docs/products.png) | ![Order](docs/order.png) | ![Mobile](docs/mobile.png) |

## Features

- **Dashboard** — revenue, orders, average order value and customers for the last 30 days compared with the previous 30; a revenue-by-day chart drawn in plain SVG; latest orders, low stock and best sellers.
- **Products** — sorting by any column, search, filters and pagination; all table state lives in the URL, so a filtered list can be shared and the Back button works. Create, edit and delete with validation (required fields, SKU format and uniqueness, integer price, no "on sale" with zero stock).
- **Orders** — status tabs with counters, search, order details with items, customer and status history. Status changes follow allowed transitions only (new → paid → shipped → delivered, cancel before shipping).
- **Customers** — search, sorting by total spent, number of orders and last order date; customer profile with all orders.
- **Roles** — admin and manager. A manager cannot delete products, cancel orders or open settings: buttons are hidden and a global route middleware blocks direct URLs.
- **REST API layer** — stores talk to the data only through HTTP-style requests (`GET /api/products`, `POST`, `PUT`, `DELETE`, `PATCH /api/orders/:id/status`). The project is hosted on GitHub Pages, so requests are answered by a small mock server running in the browser with network-like latency. It validates input (400/422), rejects forbidden status transitions (409) and unknown records (404). The UI shows loading and error states with a Retry button and disables buttons while saving.
- Light and dark theme, responsive layout, accessible forms and dialogs.

## Getting started

Requires Node.js 20+.

```bash
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | unit tests (Vitest), including every API route |
| `npm run test:e2e` | builds the app and runs browser tests (Playwright, desktop and mobile) |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript check |
| `npm run generate` | static build to `.output/public` |

## How it works

- Data flows **page → Pinia store → `api` client → server**. A store updates only after a successful response, so the UI never shows something the server rejected. The server re-validates products with the same `validateProduct()` function the form uses — it does not trust the client. Switching to a real backend means replacing `send()` in `app/api/client.ts` with `fetch()`.
- Table logic (filter → sort → paginate) is a chain of `computed` values backed by pure functions in `utils/table.ts`, tested separately from Vue.
- Order transitions are described by a single `TRANSITIONS` table; the UI shows only allowed actions and the server checks them again.
- Permissions live in one `RULES` table; components just ask `session.can('orders.cancel')`. Pages declare a required permission with `definePageMeta`, and a global middleware enforces it.
- Order items copy the product name and price at purchase time, so editing the catalog does not change old orders.
- Demo data is generated deterministically (seeded PRNG), so it is the same on every load and in tests.

## CI/CD

Every push and pull request runs lint, unit tests, type check and Playwright E2E tests in GitHub Actions. The site is deployed to GitHub Pages only when all checks pass.
