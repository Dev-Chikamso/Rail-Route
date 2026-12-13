# Rail-Route-Finder — Setup Guide

## 1. Neon PostgreSQL (Database)

1. Go to https://console.neon.tech and create a free project
2. Copy the **Connection string** (looks like `postgresql://user:pass@ep-xxx.region.aws.neon.tech/dbname?sslmode=require`)
3. Paste it into `.env`:
   ```
   DATABASE_URL=postgresql://user:pass@ep-xxx.region.aws.neon.tech/dbname?sslmode=require
   ```

## 2. Push the Database Schema

```powershell
# From the project root
pnpm --filter @workspace/db push
```

This creates the `journeys` table on Neon via Drizzle Kit.

## 3. Run Locally

Open **two terminals**:

**Terminal 1 — API server:**
```powershell
cd artifacts/api-server
pnpm dev
# Runs on http://localhost:3001
```

**Terminal 2 — Frontend:**
```powershell
cd artifacts/rail-planner
pnpm dev
# Runs on http://localhost:5173
# /api/* calls are proxied to :3001 automatically
```

## 4. Deploy to Vercel

1. Push the repo to GitHub
2. Import into Vercel (https://vercel.com/new)
3. Add environment variable in Vercel dashboard:
   - `DATABASE_URL` = your Neon connection string
4. Vercel will run the build command from `vercel.json` automatically

## 5. What Was Implemented

### Railway_Tracker Logic (ported to TypeScript/PostgreSQL)

| Python (Railway_Tracker)              | TypeScript (Rail-Route-Finder)                          |
|---------------------------------------|---------------------------------------------------------|
| `train_planner_server8.py`            | `artifacts/api-server/src/routes/journeys.ts`           |
| `data/Blue_line.csv` + coordinates    | `artifacts/api-server/src/data/blue-line.ts`            |
| CSV file store (`journeys_latest.csv`)| Neon PostgreSQL via Drizzle ORM (`lib/db/src/schema/`)  |
| `POST /journeys`                      | `POST /api/blue-line/journeys`                          |
| `POST /journeys/:id/location`         | `POST /api/blue-line/journeys/:id/location`             |
| `POST /journeys/:id/end`              | `POST /api/blue-line/journeys/:id/end`                  |
| `GET /journeys/:id`                   | `GET /api/blue-line/journeys/:id`                       |
| `GET /matching-journeys`              | `GET /api/blue-line/matching-journeys`                  |
| `GET /stations`                       | `GET /api/blue-line/stations`                           |

### Frontend Changes

- **TripPage** (User A) — now calls the real API instead of localStorage
- **LiveStatusPage** (User B) — polls `/api/blue-line/matching-journeys` every 30s
- **journeyApi.ts** — typed API client for all journey endpoints
- **BLUE_LINE_STATIONS_FRONTEND** — Blue Line station list added to `data.ts`

## 6. API Endpoints Summary

```
GET  /api/healthz
GET  /api/stations                          (NRC stations)
GET  /api/routes/search?from=X&to=Y&date=Z
GET  /api/routes/alternatives?from=X&to=Y
GET  /api/status

GET  /api/blue-line/stations                (Blue Line stations with GPS coords)
POST /api/blue-line/journeys                (start a journey)
POST /api/blue-line/journeys/:id/location   (update GPS location)
POST /api/blue-line/journeys/:id/end        (end sharing)
GET  /api/blue-line/journeys/:id            (get journey state)
GET  /api/blue-line/matching-journeys?origin_station_id=X&destination_station_id=Y
```
