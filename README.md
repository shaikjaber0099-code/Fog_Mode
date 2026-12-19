# Fog Mode — Train Connection Guardian

> AWS Winter Hacks · React + TypeScript + Leaflet + AWS Serverless (API Gateway HTTP API, Lambda, DynamoDB single-table, EventBridge Scheduler, SNS)

Fog Mode watches a passenger’s first train, computes uncertainty-aware transfer feasibility for the second train, alerts at the right moment (without alert fatigue), and keeps the next feasible train ready. The UI itself mirrors uncertainty: **fog density = 1 − confidence**.

> **Honesty notice:** This demo runs with `SimulationProvider` by default and labels all simulated telemetry, timetables, and alerts with `SIMULATED` and `Availability not verified`. It never sells tickets or claims official live railway data.

---

## Architecture

```mermaid
flowchart LR
  UI["React + Vite + Leaflet UI<br/>(Platform at Dawn / Night Platform)"]
  API["API Gateway HTTP API"]
  APILambda["API Lambda<br/>(apps/backend/src/handlers/api.ts)"]
  EB["EventBridge Scheduler<br/>(rate 1 minute)"]
  MonLambda["Monitor Lambda<br/>(apps/backend/src/handlers/monitor.ts)"]
  Shared["@fog-mode/shared<br/>(Risk Engine · Alert Engine · Alternatives · Provider)"]
  DDB["DynamoDB Single Table<br/>(GSI1=ACTIVE, TTL 48h, Conditional Dedup)"]
  SNS["Amazon SNS<br/>(Info / Warning / Urgent topics → Email)"]
  CW["CloudWatch Alarm<br/>(Monitor Errors)"]

  UI --> API --> APILambda
  EB --> MonLambda
  APILambda --> Shared
  MonLambda --> Shared
  APILambda --> DDB
  MonLambda --> DDB
  MonLambda --> SNS
  MonLambda -.-> CW
```

In **local mock mode**, `apps/backend/src/localServer.ts` runs the exact same `apiRouter.ts`, `FogModeService`, and `@fog-mode/shared` engines backed by `MemoryStore` (which enforces the exact same fingerprint conditional-write dedup semantics as `DynamoStore`) plus a background tick loop scaled by the simulator speed (`1x`, `5x`, `20x`).

---

## Quick Start (Zero AWS Credentials Required)

```bash
# Install dependencies (from repo root)
npm install

# Build shared engines, backend, and frontend
npm run build

# Run unit tests (risk engine, alert engine, alternatives, ingestion/sim)
npm test

# Start both the local mock API (port 4000) and Vite web app (port 5173)
npm run dev
```

On Windows PowerShell where script execution may block `npm.ps1`, use `npm.cmd` instead.

---

## Worked Example (PRD Section 8.6)

Scenario: **Secunderabad (SC) → Vijayawada (BZA) → Chennai Central (MAS)**

- Train B departs `18:45` IST.
- Train A scheduled `18:00` IST, delay `35m` → estimated `18:35` IST.
- Vijayawada base transfer `12m`, platform unknown adds up to `8m` → `[12, 20]` min.
- `σ = 2 + 0.1 × 35 = 5.5` (≈ 6 min).
- Best-case arrival: `18:35 − 5.5 = 18:29.5` → **Best buffer** = `18:45 − (18:29.5 + 12) = +3.5m` (rounds `+4m`).
- Conservative arrival: `18:35 + 1.5 × 5.5 = 18:43.25` → **Conservative buffer** = `18:45 − (18:43.25 + 20) = −18.25m` (rounds `−18/−19m`).
- Result: **`AT_RISK`** (possible only if everything goes well). Warning alert sent once with top alternative.
- Next update: delay grows to `45m`, estimated `18:45` → Best buffer drops below `0m` → **`CRITICAL`**, immediate urgent alert (bypasses cooldown) and alternatives bottom sheet slides up.

All formulas and unit tests live in [`packages/shared/src/riskEngine.ts`](packages/shared/src/riskEngine.ts) and [`packages/shared/src/__tests__/riskEngine.test.ts`](packages/shared/src/__tests__/riskEngine.test.ts).

---

## 3-Minute Demo Script for Judges

1. **Splash** — Show drifting fog + passing train silhouette. Click **Watch live hero demo**.
2. **Hero scenario (`creeping_delay` at `20x`)** — Watch the split-flap countdown, buffer meter (3 markers), and confidence ring as Train A creeps from `+4m` (`SAFE`, clear dawn) → `+35m` (`AT_RISK`, rising haze, platform unknown) → `+45m+` (`CRITICAL`, warm red-amber vignette, alternatives sheet slides up).
3. **Explainability** — Expand **Inspect math breakdown (for judges)** under *Why this status* to show `σ`, transfer range, update age, and confidence penalties.
4. **Alerts & anti-fatigue** — Open the **Alerts** tab to inspect the escalation messages, delivery records (`in_app` + simulated `email`), deterministic 5-minute bucket fingerprints (`fp:`), and the **“minor updates not sent”** suppressed counter.
5. **Stale feed honesty** — In the **Demo** tab, trigger **Stale feed** or **Provider outage**. Confirm status immediately turns **`INSUFFICIENT DATA`** with dense fog, *“Can’t see the train”*, and zero false reassurance.
6. **Leaflet map** — Open the **Map** tab (zero API keys: CARTO Positron / Dark Matter + OpenRailwayMap rail overlay toggle, walking-time circle at Vijayawada, and `pointer-events: none` uncertainty fog overlay).
7. **Dark mode** — Toggle **Night Platform** in **Settings**.

---

## AWS Serverless Deploy (SAM)

```bash
npm run build
cp infra/samconfig.toml.example infra/samconfig.toml
# Edit AlertEmail and AllowedOrigin in infra/samconfig.toml
sam deploy --template-file infra/template.yaml --config-file infra/samconfig.toml
```

Resources provisioned by `infra/template.yaml`:
- DynamoDB single table (`PAY_PER_REQUEST`, `GSI1` active-journey index, `ttl` enabled)
- API Gateway HTTP API + `ApiFunction` (Node.js 22 arm64)
- EventBridge Scheduler (`rate(1 minute)`) + `MonitorFunction`
- 3 SNS topics (`Info`, `Warning`, `Urgent`) + optional email subscriptions
- CloudWatch alarm on `MonitorFunction` errors

---

## Project Layout

```
packages/shared/   # Pure TypeScript risk, alert, alternatives, ingestion, and simulation engines + Vitest tests
apps/backend/      # MemoryStore, DynamoStore (single-table + conditional writes), Notifier (Mock/SNS), HTTP router, Lambdas
apps/web/          # React 18 + Vite + Tailwind + Framer Motion + react-leaflet + Recharts (all 8 PRD screens)
infra/             # AWS SAM template and config example
```

---

## Assumptions & Trade-offs

- **No official live railway API credentials**: `SimulationProvider` is active by default; `AuthorizedRailwayApiProvider` is a clean placeholder behind the same `TrainDataProvider` interface.
- **Email + In-app instead of India SMS**: SMS in India requires DLT sender registration and SNS sandbox exit, so the MVP delivers via SNS email + in-app inbox.
- **Cognito login**: Skipped per PRD cut order (P1) so judges can test immediately without sign-up friction; `userId` is already partitioned in DynamoDB keys.
- **Local persistence**: Local mock mode uses `MemoryStore` with identical conditional-write dedup semantics; restarting the local server resets to a fresh hero journey anchored 70 minutes before Train B departure.
