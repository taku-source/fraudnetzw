# FraudNetZW — Fraud Operations Console (Frontend)

React dashboard for fraud analysts and administrators, built against the
FraudNetZW backend API. Covers:

- **Module 1 — Authentication**: login, JWT session, RBAC-aware navigation
  (only administrators see "Fraud rules" in the sidebar)
- **Module 2 — Dashboard**: KPI cards, transaction volume trend, risk score
  distribution, recent flagged transactions
- **Module 3 — Transaction Management**: searchable/filterable table,
  detail panel with layer scores and decision reasoning
- **Module 10 — Fraud Rule Management**: view rules grouped by category,
  create new rules, enable/disable existing ones

## Design approach

This is an operations console, not a marketing site — the design optimizes
for fast risk-scanning under time pressure, not persuasion.

- **Palette**: deep charcoal-blue background (`#0F1419`), not pure black,
  with a restrained signal system for risk (muted teal → amber → burnt
  orange → rose) rather than one loud accent color.
- **Type**: Space Grotesk for headers (technical character), Inter for UI
  text, JetBrains Mono for anything that's *data* — transaction IDs,
  amounts, scores, timestamps — so the eye can tell "identifier" from
  "label" at a glance.
- **Signature element**: the **risk ring** (`src/components/RiskRing.jsx`) —
  a circular gauge used identically across dashboard cards, table rows, and
  the transaction detail panel, so an analyst trains on one consistent
  shape for "risk" everywhere in the product.

## Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Point at your backend:**
   ```bash
   cp .env.example .env
   # edit VITE_API_BASE_URL if your backend isn't on localhost:8000
   ```

3. **Run the dev server:**
   ```bash
   npm run dev
   ```
   Opens at http://localhost:5173. Requires the FraudNetZW backend
   (see the `fraudnetzw-backend` project) to be running and seeded
   (`python seed.py` in the backend) so you have an admin account to log
   in with.

4. **Build for production:**
   ```bash
   npm run build
   ```
   Output goes to `dist/` — serve it with any static host (Nginx, Vercel,
   Netlify, etc.), pointed at your deployed backend via
   `VITE_API_BASE_URL`.

## Project structure

```
src/
├── main.jsx / App.jsx        # entrypoint + routing
├── lib/
│   ├── api.js                # axios client + every backend call
│   └── auth.jsx               # AuthContext (login/logout/session)
├── components/
│   ├── RiskRing.jsx           # signature risk gauge
│   ├── StatusPill.jsx         # approved/under review/blocked badge
│   ├── StatCard.jsx           # dashboard KPI card
│   ├── Sidebar.jsx / Layout.jsx
│   └── ProtectedRoute.jsx     # auth + RBAC route guard
└── pages/
    ├── Login.jsx
    ├── Dashboard.jsx          # Module 2
    ├── Transactions.jsx       # Module 3
    └── Rules.jsx              # Module 10 (admin-only)
```

## What's intentionally out of scope for this slice

- **Alerts workspace** (Module 9 — assign/investigate/escalate) isn't built
  yet; flagged transactions currently surface through the Dashboard and
  Transactions pages only.
- **Customer/device/blacklist management UIs** aren't built — those tables
  exist in the backend but have no dedicated frontend screens yet.
- **Charts use client-side aggregation** of whatever transactions the
  browser has fetched (up to 200 most recent), not server-side analytics
  endpoints — fine for a working console, but a real analytics module
  (Module 12) would want dedicated aggregation endpoints for accuracy at
  scale.
- No dark/light theme toggle — this console is dark-only by design,
  matching a SOC-style monitoring tool.

## What's next

- Alert management workspace (Module 9)
- Reports & analytics page (Module 12) backed by real aggregation endpoints
- Blacklist management UI (Module 11)
- System administration screens — user/analyst management, audit logs
  (Module 13)
