<div align="center">

# 🛡️ DeliveryBima

### *AI-Powered Parametric Insurance for Gig Economy Delivery Workers*

[![React](https://img.shields.io/badge/Frontend-React%2018%20%2B%20Vite-61DAFB?style=for-the-badge&logo=react)](https://reactjs.org/)
[![Node.js](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-339933?style=for-the-badge&logo=nodedotjs)](https://nodejs.org/)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB%20Atlas-47A248?style=for-the-badge&logo=mongodb)](https://www.mongodb.com/)
[![TailwindCSS](https://img.shields.io/badge/Styling-Tailwind%20CSS%20v4-38BDF8?style=for-the-badge&logo=tailwindcss)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-yellow?style=for-the-badge)](./LICENSE)
[![Hackathon](https://img.shields.io/badge/Hackathon%202026-Phase%204%20Complete-blueviolet?style=for-the-badge)](./PROJECT_DETAILS.md)

> **Hackathon Project 2026 — Phase 4: Production-Ready, Demo-Perfect & Professional Polish** 🚀  
> Protecting gig delivery workers from income loss with automated parametric insurance — featuring advanced fraud detection, instant multi-channel payouts, live database metrics, a worker profile page, UPI payout integration, an India zone bubble map, CSV exports, a season scenario simulator, and a highly polished Light/Dark mode UI.

</div>

---

## 🔗 Quick Links

| Resource | Description | Link |
|---|---|---|
| 📋 **Project Details** | Full feature breakdown, architecture & business model | [📄 PROJECT_DETAILS.md](./PROJECT_DETAILS.md) |
| ✍️ **Dev Blog** | Engineering story — all 4 phases | [📝 DEV_BLOG.md](./DEV_BLOG.md) |
| 🌐 **Live Frontend** | React app running locally | `http://localhost:5173` |
| 🔧 **Backend API** | Express server + actuarial engine + all routes | `http://localhost:5000/api/health` |
| 🔑 **Admin Dashboard** | Insurer-facing intelligence hub | `http://localhost:5173/admin` |
| 👤 **Worker Profile** | UPI management, payout history, risk score | `http://localhost:5173/profile` |
| 📋 **API Docs** | Full endpoint reference | [See below](#-api-reference) |
| 📁 **Project Assets** | Screenshots, designs & supporting files | [📂 Google Drive](https://drive.google.com/drive/folders/1b6Y4EcyNmq3mmfMpQrjnpgwdK4bUxdOx) |
| 📝 **Changelog** | Version history and release notes | [CHANGELOG.md](./CHANGELOG.md) |
| 🤝 **Contributing** | How to contribute to this project | [CONTRIBUTING.md](./CONTRIBUTING.md) |
| ⭐ **GitHub Repo** | Star and fork the project | [Puspaldas17/Grocery-Q-Commerce-Delivery](https://github.com/Puspaldas17/Grocery-Q-Commerce-Delivery) |

> 💡 **New here?** Start with [📋 Project Details](./PROJECT_DETAILS.md) — user journeys, feature descriptions, data flow architecture, and full API reference.

---

## 📋 Table of Contents

1. [Project Overview](#-project-overview)
2. [Phase 4 Features](#-phase-4-features-production-ready--demo-perfect)
3. [Bug Fixes](#-bug-fixes-applied)
4. [Settlement Engine](#️-settlement-engine--devtrails-spec)
5. [Fraud Detection](#️-advanced-fraud-detection)
6. [Admin Intelligence Hub](#-admin-intelligence-hub)
7. [Problem Statement](#️-problem-statement)
8. [How It Works](#️-how-it-works)
9. [5 Automated Triggers](#️-5-automated-triggers)
10. [AI Dynamic Pricing](#-ai-dynamic-pricing)
11. [Technology Stack](#-technology-stack)
12. [Project Structure](#-project-structure)
13. [Quick Start](#-quick-start)
14. [API Reference](#-api-reference)
15. [Demo Flow](#-demo-flow-for-video)
16. [Roadmap](#-roadmap)

---

## 🌟 Project Overview

**DeliveryBima** is an **AI-powered parametric insurance platform** built for Q-Commerce delivery partners on Zepto, Blinkit, and Instamart.

Unlike traditional insurance requiring manual claim filing and weeks of investigation, DeliveryBima uses **real-time environmental data + ML models** to automatically detect disruptions, run pre-payment fraud checks, and trigger **instant multi-channel payouts** — no paperwork, no delays, no friction.

| Metric | Value |
|---|---|
| 🏃 Max Weekly Payout | ₹2,000 |
| 💰 Weekly Premium Range | ₹39 – ₹79 |
| ⚡ Avg Settlement Time | < 800ms (UPI) |
| 🔔 Automated Triggers | 5 event types |
| 📊 Risk Zones | 14 Indian city zone profiles |
| 🛡️ Fraud Checks | 4-signal engine (pre-payment) |
| 💳 Payout Channels | UPI → IMPS → Razorpay sandbox |
| 📍 Zone Activity Map | SVG India bubble map (Admin) |
| 🎭 Scenario Simulator | 4 seasons: Current / Monsoon / Winter / Heatwave |

---

## 🚀 Phase 4 Features: Production-Ready, Demo-Perfect & Professional Polish

Phase 4 adds live data, worker identity, admin visuals, an advanced UI/UX overhaul, and demo tooling on top of the Phase 3 foundation:

### ✅ Deliverables Completed

| Feature | Description | Status |
|---|---|---|
| **Live DB Metrics on Landing** | Hero stats (workers, claims, disbursed) now fetch from `GET /api/stats/public` — animated count-up with emerald live pulse dot | ✅ Live |
| **UPI ID on Registration** | Optional UPI ID field on `/register` — saved to DB and localStorage for instant payout routing | ✅ Live |
| **Worker Profile Page** | `/profile` — avatar, risk score bar, UPI account manager (inline edit), active policy summary, full payout history | ✅ Live |
| **Navbar Profile Link** | "My Profile" in desktop nav; clicking worker avatar routes to `/profile` instead of `/dashboard` | ✅ Live |
| **India Zone Bubble Map** | SVG bubble map in Admin Overview — 14 cities, circles sized by claim count, colour-coded (rose = hot, amber = medium, indigo = quiet) | ✅ Live |
| **Fraud Feed CSV Export** | "⬇ Export CSV" button in Admin Fraud Feed header — downloads flagged claims with Date, Event, Zone, Amount, Fraud Score, Status, Flags | ✅ Live |
| **Season Scenario Simulator** | 4 scenario buttons on `/triggers` (Current / Peak Monsoon / Winter / Heatwave) override trigger cards for demo storytelling without needing real events | ✅ Live |
| **Professional UI/UX Polish** | Dynamic Light/Dark Mode synced to system preferences, animated mesh gradients, glassmorphic layout updates, and perfect mobile responsiveness | ✅ Live |

---

## 🔧 Bug Fixes Applied

Phase 4 also included a full codebase audit. **9 bugs were identified and fixed:**

| # | Severity | File | Bug | Fix |
|---|---|---|---|---|
| 1 | 🔴 Critical | `Claim.js` | `payoutGateway` enum missing `'imps'` — every IMPS payout silently failed with a Mongoose validation error | Added `'imps'` to enum |
| 2 | 🔴 Critical | `Register.jsx` | `id: data.worker?._id` — backend returns `id` (not `_id`), so every user's localStorage `id` was `undefined`, breaking all worker-specific API calls | Changed to `data.worker?.id \|\| data.worker?._id` |
| 3 | 🟠 High | `workers.js` | `upiId` extracted from `req.body` but never passed to `Worker.create()` — silently discarded on every registration | Added `upiId` to `Worker.create()` |
| 4 | 🟠 High | `ClaimsPage.jsx` | Fetched all claims from all workers, then filtered client-side — privacy leak + O(N) inefficiency | Now uses `/api/claims/worker/:id` directly |
| 5 | 🟠 High | `PolicyPage.jsx` | Read `worker?.zone` but stored object uses `primaryZone` — zone was always `'Bangalore South'` fallback | Fixed to `worker?.primaryZone \|\| worker?.zone` |
| 6 | 🟠 High | `Register.jsx` | localStorage object missing `primaryZone` key — PolicyPage & WorkerProfile always got `undefined` | Added `primaryZone: form.zone` alongside `zone` |
| 7 | 🟡 Medium | `payouts.js` | `claim.payoutStatus = 'success'` set twice in a row (lines 282–283) | Removed duplicate |
| 8 | 🟡 Medium | `admin.js` | Analytics returned `predictions` key but `AdminDashboard.jsx` reads `probabilities` — probability bars never rendered | Renamed key to `probabilities` |
| 9 | 🟡 Medium | `admin.js` | System forecast used `totalExpectedPayout` but dashboard expects `totalPayoutLow`/`totalPayoutHigh` — banner showed dashes | Added both low/high range fields |

---

## ⚙️ Settlement Engine — DEVTrails Spec

DeliveryBima's payout system implements the DEVTrails "Payout Strategies and Channels" architecture exactly:

```
 1. Trigger Confirmed        Oracle confirms event threshold crossed
         │
 2. Worker Eligibility       Active policy? Correct zone? No duplicate claim?
         │                   → BLOCK if any check fails
 3. Fraud Check (PRE-PAY)    4-signal fraud engine runs HERE — before transfer
         │                   → BLOCK if score ≥ 70/100
 4. Payout Calculated        ₹daily_rate × trigger_days
         │                   (Flood = ₹500/day, Rainfall = ₹350/day, etc.)
 5. Transfer Initiated       UPI → IMPS fallback → Razorpay sandbox
         │                   Rollback triggered if UPI times out
 6. Record Updated           PolicyCenter logs payout · BillingCenter reconciles
```

**Channel Priority:**
| Channel | Role | Speed |
|---|---|---|
| 📱 **UPI Transfer** | Instant, preferred — routed to worker's UPI ID | ~420ms |
| 🏦 **IMPS to Bank** | Fallback if UPI not linked or times out | < 2 min |
| 💳 **Razorpay Sandbox** | Demo / hackathon simulation | ~800ms |

**Key Points (per spec):**
- ✋ **Zero-touch** — worker does nothing to receive payout
- ⏱️ **Defined settlement time** — minutes, not hours
- 🔄 **Rollback logic** — UPI failure triggers IMPS fallback, wallet unchanged
- 🛡️ **Fraud check before payment** — not after

---

## 🛡️ Advanced Fraud Detection

Four independent signals compose the fraud score (0–100):

| Signal | Trigger | Score |
|---|---|---|
| 🗺️ GPS Zone Spoofing | Claim zone ≠ registered zone | +40 pts |
| 🌦️ Fake Weather Claim | Trigger value outside 3-year historical norms | +35 pts |
| ⚡ Velocity Abuse | >3 claims within 7 days | +25 pts |
| 🔁 Duplicate Claim | Same event type in same zone within 6 hours | +20 pts |

**Threshold:** Score ≥ 70 → claim flagged for manual review, payout blocked.  
**Threshold:** Score ≥ 40 → claim appears in Fraud Feed for monitoring.

All fraud checks run **before payment is initiated** — not after disbursement.

---

## 🧠 Admin Intelligence Hub

The insurer-facing dashboard (`/admin`) provides a complete operational view across 3 tabs:

### 📊 Overview Tab
- **KPI Row** — Total claims, fraud rate, total disbursed, active policies
- **Loss Ratio Gauge** — semicircle gauge (0–150%), colour-coded profitable/caution/loss-making
- **Risk Distribution** — High/Medium/Low worker count bars
- **Claims by Event Type** — breakdown table
- **7-Day Claim Volume** — bar chart of daily claim count
- **📍 India Zone Bubble Map** *(Phase 4)* — SVG India map with 14 cities, bubbles sized by claim volume
- **🔥 Hotspot Ranking** *(Phase 4)* — ranked list alongside map

### 🔮 Predictive Analytics Tab
- **System Forecast** — expected total claims and payout range for next 7 days
- **Zone-by-Zone Table** — per zone: top threat, probability, expected claims, payout low/high range, risk level, and probability mini-bars for all 5 event types

### 🛡️ Fraud Feed Tab
- **Fraud KPIs** — total checked, flagged, clean, average fraud score
- **Top Flag Reasons** — frequency bar chart of fraud signal types
- **Flagged Claims Feed** — live table with fraud score, fraud flags, and claim status
- **⬇ Export CSV** *(Phase 4)* — one-click download of flagged claims

---

## ⚠️ Problem Statement

Gig delivery workers are classified as **independent contractors** — they bear 100% of income risk with zero safety net when external disruptions stop them from working.

| Disruption | Real-World Impact |
|---|---|
| 🌧️ Heavy Rainfall (>40mm/hr) | Roads flood, deliveries halted, zero earnings |
| 🌫️ Extreme AQI (>300) | Health risk forces workers off the road |
| 🌊 Flood Alerts (IMD) | Entire zones become unnavigable |
| 🚦 Zone Lockdowns | Administrative road closures stop all deliveries |
| 🌡️ Extreme Heat (>42°C) | Dangerous conditions force workers indoors |

---

## ⚙️ How It Works

```
  Worker Registers  →  AI Scans Zone Risk  →  Purchase Weekly Cover (₹39–₹79)
  (enters UPI ID)                                       │
                          ┌───────────── 30s Poll ──────┘
                          ▼
               5 Trigger APIs Monitored
               (Rainfall / AQI / Flood / Lockdown / Heat)
                          │
                  Threshold Crossed?
                    YES ──────────────────────────┐
                          │                       ▼
                          │         Eligibility Check (policy + zone + duplicate)
                          │                       │
                          │         Fraud Check (4 signals, pre-payment)
                          │                       │
                          │         Payout Calculated (₹/day × trigger days)
                          │                       │
                          │         Transfer via UPI / IMPS / Razorpay
                          │                       │
                          │         Record Updated (PolicyCenter + BillingCenter)
                          ▼
             Continue Monitoring (every 30s)
```

---

## 🌩️ 5 Automated Triggers

Payouts are based on **objective, measurable thresholds** — no ambiguity, no disputes:

| # | Trigger | Threshold | Daily Rate | API Endpoint |
|---|---|---|---|---|
| 1 | 🌧️ Heavy Rainfall | > 40 mm/hr | ₹350 | `GET /api/triggers/rainfall` |
| 2 | 🌫️ Extreme AQI | AQI > 300 | ₹200 | `GET /api/triggers/aqi` |
| 3 | 🌊 Flood Alert | IMD Red Advisory | ₹500 | `GET /api/triggers/flood` |
| 4 | 🚦 Zone Lockdown | Active Closure | ₹300 | `GET /api/triggers/lockdown` |
| 5 | 🌡️ Extreme Heat | > 42°C | ₹250 | `GET /api/triggers/heat` |

**Simulation:** `POST /api/triggers/simulate` — fires all 5 triggers, auto-creates claims, initiates payout animation.

**Season Scenarios (Phase 4):** The `/triggers` UI includes 4 preset scenarios — Current / Peak Monsoon / Winter / Heatwave — that override trigger card states for compelling demo storytelling.

---

## 🤖 Actuarial & Dynamic Pricing

The Node.js backend (`backend/routes/workers.js` and `backend/routes/admin.js`) implements a native actuarial dynamic premium model:

### Premium Formula

```
base_premium = 35
rainfall_score  = (rainfall_days / 7) × 15      # up to 15pts
aqi_score       = (avg_aqi / 500) × 10           # up to 10pts
heat_score      = max(0, avg_temp - 35) × 0.5    # up to 5pts
season_boost    = 8  (Jun–Sep) | 3 (Oct–Nov) | 0 (rest)
platform_mult   = 1.0 (Zepto) | 1.05 (Blinkit) | 0.95 (Other)

weekly_premium = (base + rainfall + aqi + heat + season) × platform_mult
               - waterlogging_discount           # ₹2 if zone is historically safe
```

---

## 💻 Technology Stack

| Layer | Technology | Version | Role |
|---|---|---|---|
| **Frontend** | React + Vite | 18 / 7.x | Worker dashboard, admin hub, profile page, payout receipt, triggers |
| **Styling** | Tailwind CSS | v4 | Utility-first dark theme design system |
| **Backend** | Node.js + Express | 20 / 4.x | REST API — workers, policies, claims, triggers, fraud, payouts, admin, public stats, native actuarial logic |
| **Database** | MongoDB + Mongoose | Atlas | Worker profiles (with UPI ID), policies, claims with fraud & payout fields |
| **State** | React Context + localStorage | — | Auth session management |

---

## 📂 Project Structure

```text
📦 DeliveryBima/
├── 📁 frontend/                    # React + Vite application
│   ├── 📄 index.html
│   ├── 📄 vite.config.js
│   └── 📁 src/
│       ├── 📄 main.jsx             # App entry point
│       ├── 📄 App.jsx              # Router + all routes (incl. /admin, /payout/:id, /profile)
│       ├── 📄 config.js            # API base URL config
│       ├── 📄 index.css            # Global styles (Tailwind v4)
│       ├── 📁 hooks/
│       │   └── 📄 useScrollReveal.js  # Scroll-reveal + count-up animation hooks
│       ├── 📁 pages/
│       │   ├── 📄 Landing.jsx      # Hero (live DB stats), features, pricing, claim structure
│       │   ├── 📄 Register.jsx     # Worker registration form (incl. UPI ID field)
│       │   ├── 📄 Dashboard.jsx    # Live risk monitor + payout animation
│       │   ├── 📄 TriggersPage.jsx # 5 live trigger cards + scenario simulator [Phase 4]
│       │   ├── 📄 ClaimsPage.jsx   # Worker-specific claims + fraud badges + payout btn
│       │   ├── 📄 PolicyPage.jsx   # Active policy + AI premium + coverage hrs
│       │   ├── 📄 WorkerProfile.jsx# Profile page: UPI mgmt, payout history, risk bar [Phase 4]
│       │   ├── 📄 AdminDashboard.jsx  # Insurer hub: KPIs, loss ratio, zone map, fraud feed, CSV export [Phase 4]
│       │   ├── 📄 PayoutPage.jsx   # Animated 5-step settlement receipt
│       │   └── 📄 NotFound.jsx     # 404 page
│       └── 📁 components/
│           └── 📄 Navbar.jsx       # Sticky nav: auth-aware links, My Profile, Admin
│
├── 📁 backend/                     # Node.js + Express API server
│   ├── 📄 server.js                # Entry point + route mounting (27 routes) + public stats endpoint
│   ├── 📁 models/
│   │   ├── 📄 Worker.js            # Worker schema (incl. upiId field)
│   │   ├── 📄 Policy.js            # Policy schema (coverageHours, aiPremium)
│   │   └── 📄 Claim.js             # Claim schema + fraud & payout fields (incl. imps gateway)
│   └── 📁 routes/
│       ├── 📄 workers.js           # POST /register (saves upiId), GET /workers, GET /:id
│       ├── 📄 policies.js          # CRUD + cancel + worker policies
│       ├── 📄 claims.js            # CRUD + stats + worker-specific + auto-approve
│       ├── 📄 triggers.js          # 5 trigger checks + simulate endpoint
│       ├── 📄 fraud.js             # 4-signal fraud engine + batch check
│       ├── 📄 payouts.js           # 5-step settlement engine + history + summary
│       ├── 📄 admin.js             # Overview, analytics (probabilities key fixed), worker list
│       └── 📄 risk.js              # Zone risk monitor + premium calculation
│
├── 📄 README.md
├── 📄 DEV_BLOG.md                  # Engineering story — all 4 phases
├── 📄 PROJECT_DETAILS.md           # Full business & technical documentation
├── 📄 CHANGELOG.md
└── 📄 CONTRIBUTING.md
```

---

## ⚡ Quick Start

### Prerequisites
- Node.js 18+
- MongoDB Atlas account (or local MongoDB)
- Python 3.10+ with pip

### 1. Clone & Setup

```bash
git clone https://github.com/Puspaldas17/Grocery-Q-Commerce-Delivery.git
cd Grocery-Q-Commerce-Delivery
```

### 2. Backend

```bash
cd backend
npm install

# Create .env file
echo "MONGO_URI=your_mongodb_atlas_uri" > .env
echo "PORT=5000" >> .env

node server.js
# ✅ API live at http://localhost:5000 — 27 routes across 8 route modules
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# ✅ UI live at http://localhost:5173
```

---

## 📡 API Reference

### Workers
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Server status |
| `POST` | `/api/workers/register` | Register new delivery worker (saves name, phone, platform, zone, upiId) |
| `GET` | `/api/workers` | List all workers |
| `GET` | `/api/workers/:id` | Get single worker |
| `GET` | `/api/stats/public` | Live platform stats (workers, claims, disbursed) — no auth |

### Policies
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/policies` | Purchase weekly policy |
| `GET` | `/api/policies/worker/:id` | Get worker's policies |
| `GET` | `/api/policies/:id` | Get single policy |
| `PATCH` | `/api/policies/:id/cancel` | Cancel active policy |

### Claims
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/claims` | All claims (admin) |
| `GET` | `/api/claims/worker/:workerId` | Worker-specific claims (used by ClaimsPage & Profile) |
| `POST` | `/api/claims` | File manual claim |
| `GET` | `/api/claims/stats` | Aggregate stats (total paid, auto-triggered) |
| `PATCH` | `/api/claims/:id/status` | Update claim status |

### Triggers
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/triggers/rainfall?zone=` | Rainfall trigger check |
| `GET` | `/api/triggers/aqi?zone=` | AQI trigger check |
| `GET` | `/api/triggers/flood?zone=` | Flood alert check |
| `GET` | `/api/triggers/lockdown?zone=` | Zone lockdown check |
| `GET` | `/api/triggers/heat?zone=` | Extreme heat check |
| `POST` | `/api/triggers/simulate` | Simulate all 5 triggers + create claims |

### Fraud Detection
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/fraud/stats` | Fraud detection statistics |
| `GET` | `/api/fraud/flagged` | All flagged claims (score ≥ 40) |
| `POST` | `/api/fraud/check` | Run fraud check on a single claim |
| `POST` | `/api/fraud/check-batch` | Run fraud sweep on all unchecked claims |

### Payouts (Settlement Engine)
| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/payouts/process` | Full 5-step settlement: eligibility → fraud → calculate → transfer → record |
| `GET` | `/api/payouts/history/:workerId` | Payout history for a worker |
| `GET` | `/api/payouts/summary` | Platform-wide payout summary by gateway/zone/event |

### Admin Intelligence
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/admin/overview` | KPIs, loss ratio, risk distribution, claim volume, hotspot zones |
| `GET` | `/api/admin/analytics` | Zone-by-zone predictive forecast (`probabilities`, `expectedPayoutLow/High`) |
| `GET` | `/api/admin/workers` | Worker list with risk tiers and claim counts |

---

## 🎯 Demo Flow (for Video)

1. **Landing** `/` → Live animated stats (workers, claims, ₹ disbursed) fetched from DB in real time
2. **Register** `/register` → Enter name, platform, zone, optional UPI ID → AI assigns risk tier instantly
3. **Dashboard** → See 5 live trigger cards → Click ⚡ **Simulate Disruption**
4. **Triggers** `/triggers` → Switch to **Peak Monsoon** scenario → watch 3 cards flip to TRIGGERED
5. **Claims** `/claims` → Auto-triggered claims with fraud score badge + 💸 Payout button
6. **Payout Receipt** `/payout/:id` → 5-step animated settlement timeline, channel pill, daily rate calc
7. **Profile** `/profile` → Risk score bar, UPI account editor, full payout history
8. **Admin Hub** `/admin` → Loss ratio gauge, **India zone bubble map**, risk distribution, 7-day volume
9. **Predictive** → Zone-by-zone forecast table with probability bars
10. **Fraud Feed** → Flagged claims → click **⬇ Export CSV** to download report
11. **Light/Dark Theme** → Toggle the ☀️ / 🌙 switch in the Navbar to see seamless global glassmorphism adaptation

---

## 📅 Roadmap

| Phase | Features | Timeline | Status |
|---|---|---|---|
| **Phase 1** | Registration, policies, mock claims, landing page | Week 1–2 | ✅ Complete |
| **Phase 2** | 5 triggers, AI pricing, zero-touch claims, full UI | Week 3–4 | ✅ Complete |
| **Phase 3** | Fraud detection, instant payouts, admin dashboard, predictive analytics | Week 5–6 | ✅ Complete |
| **Phase 4** | Live DB metrics, UPI integration, worker profile, zone map, CSV export, scenario simulator, 9 bug fixes | Week 6+ | ✅ Complete |
| **Phase 5** | Real OpenWeatherMap + AQICN APIs, live UPI Autopay, policy expiry reminders, PWA | Planned | 📋 Planned |

---

## 🔭 Future Features

- 🌐 **Live Weather APIs** — Expanded coverage utilizing real OpenWeatherMap + AQICN API integrations
- 💳 **Live UPI Autopay** — Razorpay UPI Autopay mandate for zero-friction premium collection
- 🔔 **Policy Expiry Reminders** — Push/in-app banner when policy expires in ≤ 2 days
- 📊 **Earnings Heatmap** — Zone-level risk visualisation on a real map (Leaflet.js)
- 🔔 **Predictive Alerts** — Notify workers *before* a trigger event hits their zone
- 🤝 **Platform API** — Direct integration with Zepto/Blinkit partner APIs
- 📱 **PWA Offline Mode** — Basic functionality without internet
- 🏥 **ONDC Integration** — Open Network for Digital Commerce compliance

---

<div align="center">

**DeliveryBima** — *Protecting the Gig Economy, Rain or Shine.* 🛡️

*Built with ❤️ for Hackathon 2026 — Phase 4: Production-Ready, Demo-Perfect & Professional Polish*

</div>
