# Nigerian Railway Route Planner — Team Report

## Overview

A full-stack web application for planning train journeys across Nigeria. It covers NRC (Nigerian Railway Corporation) intercity routes and LAMATA urban rail lines (Blue & Red Lines in Lagos). It also includes a real-time GPS trip tracker where passengers can share their live train position with other users.

**Live URLs**
- Frontend: https://railroute-server.vercel.app
- Backend API: https://rail-route.onrender.com
- GitHub Repo: https://github.com/Dev-Chikamso/Rail-Route

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite 7, Tailwind CSS, shadcn/ui |
| Routing | Wouter (client-side SPA routing) |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL via Neon (serverless) |
| ORM | Drizzle ORM |
| Bundler (API) | esbuild (custom build.mjs) |
| Package Manager | pnpm (workspace monorepo) |
| Frontend Deploy | Vercel |
| Backend Deploy | Render |

---

## Project Structure

```
Rail-Route-Finder/
├── artifacts/
│   ├── rail-planner/        ← Frontend React app
│   │   └── src/
│   │       ├── pages/       ← All page components
│   │       ├── components/  ← Shared UI components
│   │       ├── hooks/       ← Custom React hooks
│   │       └── lib/         ← Data, API client, utilities
│   └── api-server/          ← Express backend
│       └── src/
│           ├── routes/      ← API route handlers
│           └── data/        ← Blue Line station data
├── lib/
│   └── db/                  ← Drizzle schema + DB connection
├── api/
│   └── index.ts             ← Vercel serverless entry (legacy, not used)
├── vercel.json              ← Vercel deployment config
└── pnpm-workspace.yaml      ← Monorepo workspace config
```

---

## Pages & Navigation

The navbar has 4 links: **Plan Route**, **Live Map**, **Live Status**, **My Tickets**.

### 1. Plan Route — `/`
The homepage. Contains:
- Hero section with the search form
- Route search (pick From station, To station, Date)
- Trip Tracker section (GPS sharing — see below)
- LAMATA Blue & Red Line quick-access cards
- Favorites & search history panel

### 2. Results — `/results?from=X&to=Y&date=Z`
Navigated to automatically after searching. Shows:
- Fastest route highlighted at the top
- All alternative routes
- Each card shows: train number, line name, departure/arrival times, duration, status (on-time/delayed/disrupted), stops
- Three action buttons per route:
  - **Book Ticket** → goes to `/book`
  - **Track** → goes to `/trip` (starts GPS tracker)
  - **Live Status** (icon) → goes to `/live-status`

### 3. Live Map — `/map`
Interactive Leaflet map showing:
- All trains currently running (position calculated from timetable + current time)
- Sidebar with active trains list and progress bars
- Updates every 30 seconds
- Can be opened from Results page with a specific route pre-highlighted

### 4. Trip Tracker — `/trip`
Redirects to the homepage trip tracker section. The tracker is embedded on the homepage (`/`) because it integrates with the search form. To use it:
1. Tick the consent checkbox
2. Optionally tick auto-stop
3. Search a Blue Line route — the tracker starts automatically
4. It pings GPS every 2 minutes and sends to the Render API
5. Shows live speed, ETA, distance to destination, GPS accuracy, and on-time status

### 5. Live Status — `/live-status`
Shows all passengers currently sharing their location on the Blue Line. No input needed — it auto-loads and refreshes every 30 seconds. Each card shows:
- Origin → Destination of the sharing passenger
- Their latest GPS coordinates
- Measured speed
- Whether the report is fresh or stale (>5 min old)

### 6. Book Ticket — `/book`
Booking form for a selected route. Collects passenger details, seat class (Economy / Business / First Class), and confirms booking. Booking is stored in localStorage.

### 7. My Tickets — `/tickets`
Shows all booked tickets from localStorage, split into Upcoming and Past. Each ticket shows full passenger details, route, platform, and booking reference.

---

## Features In Detail

### Route Search
- Searches against a static timetable in `artifacts/rail-planner/src/lib/data.ts`
- Supports partial station name matching, city name, station code, or exact ID
- Covers: LAMATA Blue Line, LAMATA Red Line, Lagos–Ibadan, Abuja–Kaduna SGR, Western Line (Lagos–Kano), Eastern Line (PH–Enugu), Apapa Port Shuttle, Warri–Lagos
- Status (on-time/delayed/disrupted) is simulated deterministically from the date seed — same date always gives same status

### GPS Trip Tracker (Blue Line only)
This is the real-time feature backed by the live database.

**How it works (User A — the person on the train):**
1. User searches a Blue Line route and ticks consent
2. Frontend calls `POST /api/blue-line/journeys` on Render → creates a journey record in Neon DB
3. Every 2 minutes, frontend gets GPS from browser and calls `POST /api/blue-line/journeys/:id/location`
4. Backend calculates speed (distance ÷ time between pings), ETA to destination, delay vs schedule
5. If auto-stop is enabled and GPS is within 150m of destination for 2 consecutive pings, journey ends automatically
6. Journey ID is persisted in localStorage so it survives page refresh

**How it works (User B — waiting at a station):**
1. Goes to `/live-status`
2. Frontend calls `GET /api/blue-line/matching-journeys?origin_station_id=BL-MAR&destination_station_id=BL-OKO`
3. Backend returns all active journeys whose route passes through the Blue Line
4. Page polls every 30 seconds

### Live Map
- Uses `useLiveTrains` hook which interpolates train position from the static timetable
- Position = (current time - departure time) / total duration × route length
- Not GPS-based — purely schedule-derived
- Renders on a Leaflet map with custom train emoji markers

---

## API Endpoints (Render Backend)

Base URL: `https://rail-route.onrender.com`

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/blue-line/stations` | List all Blue Line stations |
| POST | `/api/blue-line/journeys` | Start a new journey |
| POST | `/api/blue-line/journeys/:id/location` | Ping GPS location |
| GET | `/api/blue-line/journeys/:id` | Get a single journey |
| POST | `/api/blue-line/journeys/:id/end` | End a journey |
| GET | `/api/blue-line/matching-journeys` | Get active journeys matching a route |
| GET | `/api/routes/search` | Search train routes (static) |
| GET | `/api/status` | API health check |

**Note:** Render free tier spins down after inactivity. The first request after idle takes up to 50 seconds. Subsequent requests are fast.

---

## Database

**Provider:** Neon PostgreSQL (serverless)
**Connection:** `DATABASE_URL` environment variable on Render

The `journeys` table stores:
- Journey ID, origin/destination station IDs and names
- Route station IDs array
- Current GPS location (JSONB)
- Measured speed, ETA, delay minutes
- Trip status code and label
- Active flag, timestamps (created, started, last updated, ended)
- Auto-stop settings and arrival fix count

---

## Environment Variables

### Render (backend)
```
DATABASE_URL = <Neon connection string>
PORT = 10000  (set automatically by Render)
```

### Vercel (frontend)
```
VITE_API_URL = https://rail-route.onrender.com
```

---

## Local Development

### Prerequisites
- Node.js 18+
- pnpm (`npm install -g pnpm`)

### Setup
```bash
# Clone the repo
git clone https://github.com/Dev-Chikamso/Rail-Route.git
cd Rail-Route

# Install all dependencies
pnpm install --no-frozen-lockfile

# Copy env file and fill in DATABASE_URL
cp .env.example .env
```

### Run the frontend
```bash
pnpm --filter nrc-route-planner dev
# Opens at http://localhost:5173
```

### Run the backend
```bash
pnpm --filter @workspace/api-server build
node artifacts/api-server/dist/index.mjs
# Runs at http://localhost:3001
```

The Vite dev server proxies `/api/*` to `localhost:3001` automatically — no CORS issues locally.

### Build for production
```bash
pnpm --filter @workspace/api-server build   # builds to artifacts/api-server/dist/
pnpm --filter nrc-route-planner build       # builds to artifacts/rail-planner/dist/
```

---

## Deployment

### Frontend (Vercel)
- Root directory: repo root
- Build command: `pnpm --filter @workspace/api-server build && pnpm --filter nrc-route-planner build`
- Output directory: `artifacts/rail-planner/dist`
- Install command: `pnpm install --no-frozen-lockfile`
- The `vercel.json` at repo root handles SPA routing (all non-API paths serve `index.html`)

### Backend (Render)
- Root directory: `artifacts/api-server`
- Build command: `pnpm install --no-frozen-lockfile && pnpm run build`
- Start command: `node dist/index.mjs`
- Environment variable: `DATABASE_URL`

### Pushing changes
```bash
# Must use the correct GitHub account
git remote set-url origin https://Dev-Chikamso@github.com/Dev-Chikamso/Rail-Route.git
git add .
git commit -m "your message"
git push
```
Vercel auto-deploys on every push to `main`. Render also auto-deploys on push.

---

## Key Files Reference

| File | Purpose |
|---|---|
| `artifacts/rail-planner/src/lib/data.ts` | All static timetable data and station list |
| `artifacts/rail-planner/src/lib/journeyApi.ts` | API client for all Render backend calls |
| `artifacts/rail-planner/src/pages/SearchPage.tsx` | Homepage + embedded trip tracker |
| `artifacts/rail-planner/src/pages/LiveStatusPage.tsx` | Live train status from other passengers |
| `artifacts/rail-planner/src/pages/ResultsPage.tsx` | Search results with booking/tracking buttons |
| `artifacts/rail-planner/src/components/MapTracker.tsx` | Leaflet map component |
| `artifacts/rail-planner/src/components/Navbar.tsx` | Top navigation bar |
| `artifacts/rail-planner/src/App.tsx` | Route definitions |
| `artifacts/api-server/src/routes/journeys.ts` | All journey API logic (speed, ETA, delay calc) |
| `artifacts/api-server/src/data/blue-line.ts` | Blue Line station coordinates and route helpers |
| `lib/db/src/schema/index.ts` | Drizzle database schema |
| `vercel.json` | Vercel build + SPA routing config |

---

## What to Test

Follow these steps in order to verify the full app is working end-to-end.

### ✅ Test 1 — Route Search
1. Go to https://railroute-server.vercel.app
2. In the search form, set **From** = `Marina (Blue Line)`, **To** = `Okokomaiko`, pick any date
3. Click **Search**
4. You should land on `/results` with at least one train card showing departure time, duration, and status
5. Click **View Route Stops** on any card — the stop list should expand

### ✅ Test 2 — Intermediate Station Search
1. From the homepage, set **From** = `Surulere`, **To** = `Oshodi`
2. Search — results should show Blue Line trains covering that segment
3. Try **From** = `Iddo`, **To** = `Ibadan` — should show Lagos–Ibadan NRC trains
4. Try **From** = `Idu Station (Abuja)`, **To** = `Kaduna` — should show Abuja–Kaduna SGR

### ✅ Test 3 — Book a Ticket
1. From any results card, click **Book Ticket**
2. Fill in passenger name, age, gender
3. Select a seat class (Economy / Business / First Class)
4. Confirm booking
5. Navigate to **My Tickets** in the navbar — your ticket should appear with a booking reference

### ✅ Test 4 — Live Map
1. Click **Live Map** in the navbar
2. The map should load with train markers on it
3. The right sidebar should list active trains with progress bars
4. Wait 30 seconds — positions should update
5. Hover a train marker on the map — a popup should appear with train details

### ✅ Test 5 — API Health Check
1. Open https://rail-route.onrender.com/api/status in your browser
2. Should return a JSON response like `{ "status": "ok" }` or similar
3. If it takes ~50 seconds the first time, that is the Render free tier cold start — normal behaviour

### ✅ Test 6 — Live Status Page
1. Click **Live Status** in the navbar
2. Page should load and show either active train cards or "No active trains being tracked right now"
3. Wait 30 seconds — it should silently re-poll
4. If another device is running the trip tracker (Test 7), their journey should appear here

### ✅ Test 7 — GPS Trip Tracker (requires location permission)
1. Go to the homepage (`/`)
2. Scroll below the search form to the Trip Tracker card
3. Tick **"I consent to automatically sharing my location..."**
4. Optionally tick **auto-stop**
5. In the search form set **From** = `Marina (Blue Line)`, **To** = `Okokomaiko` and click Search
6. The tracker should start — browser will ask for location permission, allow it
7. You should see a **Live** badge appear and GPS accuracy reading
8. After ~2 minutes the first speed and ETA readings will appear
9. On a second device or browser tab, open `/live-status` — your journey should appear as an active train
10. To stop, click **Stop tracking**

### ✅ Test 8 — Favorites & History
1. Search any route from the homepage
2. Go back to the homepage — your search should appear in the **Recent Searches** panel
3. Click the star icon on a search to favorite it
4. Favorited searches should persist after page refresh

### ✅ Test 9 — Direct URL Navigation
Verify these URLs all load correctly (not 404):
- https://railroute-server.vercel.app/map
- https://railroute-server.vercel.app/live-status
- https://railroute-server.vercel.app/tickets
- https://railroute-server.vercel.app/results?from=marina-blue&to=okokomaiko

### ✅ Test 10 — Mobile Responsiveness
1. Open the app on a mobile device or use browser DevTools device emulation
2. The navbar should collapse into a hamburger menu
3. Search form, results cards, and map should all be usable on small screens

---

## Overall Project Report

### What Was Built
A production-deployed full-stack railway journey planner for Nigeria with the following capabilities:
- Static schedule search across 8 NRC and LAMATA rail lines covering 40+ stations
- Real-time GPS trip sharing backed by a live PostgreSQL database
- Live train map with schedule-interpolated positions
- Ticket booking and management (client-side)
- Crowd-sourced live train status visible to all users

### Architecture Summary
The project is a pnpm monorepo with two deployable artifacts. The frontend is a React SPA deployed on Vercel. The backend is an Express API deployed on Render connected to a Neon serverless PostgreSQL database. They communicate over HTTPS — the frontend reads `VITE_API_URL` at build time to know where the backend lives.

### What Works in Production
- All route search and results pages
- Ticket booking and My Tickets
- Live Map (schedule-based)
- GPS Trip Tracker → writes to live Neon DB via Render API
- Live Status page → reads from live Neon DB, polls every 30s
- All page routes work on direct URL and browser refresh

### What Is Simulated / Not Real
- Train delay/disruption status is randomly seeded from the date — not a live NRC data feed (no public API exists)
- Live Map train positions are calculated from schedule + current time, not actual GPS transponders
- Ticket booking has no payment gateway — bookings are stored in browser localStorage only
- Trip tracker only supports LAMATA Blue Line (the only line with mapped station coordinates in the DB)

### Potential Next Steps
- Add Red Line support to the GPS tracker (add station coordinates to the backend)
- Replace simulated delays with a real data source if NRC publishes one
- Add a payment integration (Paystack or Flutterwave) to make bookings real
- Upgrade Render to a paid plan to eliminate cold start delays
- Add user accounts so tickets and trip history persist across devices

---

## Known Limitations

1. **Timetable is static** — route schedules are hardcoded in `data.ts`, not pulled from a live NRC API (none exists publicly). Delays are simulated.
2. **Trip tracker is Blue Line only** — the GPS journey API only supports LAMATA Blue Line stations. NRC intercity routes show the tracker UI but the backend only validates Blue Line station IDs.
3. **Bookings are localStorage only** — no real payment or ticketing backend. Tickets are stored in the browser and lost if localStorage is cleared.
4. **Render cold starts** — free tier backend sleeps after 15 minutes of inactivity. First request after sleep takes ~50 seconds.
5. **Map positions are estimated** — the Live Map calculates train positions from schedule + time, not real GPS. Only the Trip Tracker uses actual GPS.
