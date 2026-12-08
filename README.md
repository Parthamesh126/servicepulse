# ServicePulse — Operations Dashboard

ServicePulse is an operations dashboard designed to help an operations lead review 30 days of service usage data in under 10 minutes each morning.

It highlights service deterioration, request volume, error rates, operational costs, and data quality issues, helping the operations lead identify which services require investigation.

## Live Demo

**[Open ServicePulse — Operations Dashboard](https://servicepulse-67ow.onrender.com/)**

The application is deployed on Render as a single web service serving both the React frontend and Express REST API.

**Note:** The free hosting instance may experience a cold start after inactivity. Please allow about a minute or longer for the application to load.

## Getting Started

### Prerequisites

- Node.js 22.12+ (Node.js 24 recommended)
- npm

### Run Locally

Install dependencies:

```bash
npm install
```

Start the frontend and backend with a single command:

```bash
npm run dev
```

Open http://127.0.0.1:5173 in your browser.

- Frontend: http://127.0.0.1:5173
- Backend API: http://127.0.0.1:3001

Both processes are started automatically. No database, API keys, environment variables, or external services are required.

Press `Ctrl+C` to stop the application. Ports 5173 and 3001 must be available.

On Windows PowerShell systems that restrict npm scripts, use `npm.cmd` instead of `npm`.

## Features

### Core Requirements

- REST API serving the supplied service usage dataset.
- Operations dashboard covering eight services across 30 days.
- Three actionable KPIs: total requests, weighted error rate, and recorded nonnegative spend.
- Service-level filtering.
- Data quality detection and transparent handling of inconsistent records.

### Additional Features

- Custom date ranges and quick date presets.
- Automatic service deterioration detection.
- Error-rate and p95 latency trend charts.
- Service comparison charts.
- Searchable and sortable service table.
- Service-level drill-down.
- CSV export of the filtered service table.
- Data completeness and coverage indicators.
- Responsive layout, keyboard navigation, loading, empty, and error states.
- Automated tests for data handling, calculations, alert logic, and CSV export.

## Key Operational Finding

The dashboard automatically identifies the `search` service as requiring investigation.

Comparing October 24–30, 2026, with October 17–23, 2026:

| Metric | Previous 7 Days | Latest 7 Days | Change |
|---|---:|---:|---:|
| Weighted error rate | 0.841% | 2.695% | +220.65% |
| Median daily p95 latency | 264 ms | 1,102 ms | +317.42% |
| Requests | 1,605,568 | 1,564,182 | -2.58% |

The simultaneous increase in errors and latency despite slightly lower request volume makes this service a priority for investigation.

These findings indicate deterioration, not a confirmed root cause or SLO violation. The detection logic is generic and does not hardcode service names or measured alert values.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, JavaScript |
| Styling | Tailwind CSS v4 |
| Backend | Node.js, Express |
| Visualization | Recharts |
| Icons | Lucide React |
| Data source | Supplied JSON dataset |
| Testing | Node.js built-in test runner |

## Architecture

The application uses a lightweight client-server architecture.

```text
React Dashboard
       |
       | HTTP / REST API
       v
Express Backend
       |
       +-- Data validation and normalization
       +-- Filtering and metric aggregation
       +-- Deterioration detection
       |
       v
Original JSON Dataset
```

The dataset is loaded once at server startup. Data cleaning, metric aggregation, and deterioration detection are performed on the backend. The frontend consumes calculated results through the API.

This architecture keeps setup simple and avoids unnecessary database or infrastructure dependencies for a fixed historical dataset.

## Data Quality and Handling

The original `service-usage.json` file is preserved unchanged. All transformations operate on derived in-memory records.

| Data Issue | Handling |
|---|---|
| Exact duplicate record | Removed from calculations |
| Inconsistent service capitalization | Normalized with conflict detection |
| Conflicting normalized records | Canonical record retained; ambiguous alias quarantined |
| Missing latency values | Preserved as unavailable; excluded from latency calculations |
| Negative cost | Excluded from nonnegative spend and matching unit-cost calculations |
| Missing service-day | Reported through coverage indicators; not fabricated |
| Unsorted observations | Sorted before presentation |

### Explicit Assumption

On October 19, the dataset contains conflicting `payments-api` and `Payments-API` records.

The canonical `payments-api` record containing 95,398 requests is retained, while the ambiguous `Payments-API` record containing 588,035 requests is quarantined.

Although the ambiguous record resembles a missing `web-gateway` observation, there is insufficient evidence to reassign it. This assumption would require confirmation from the data owner in a production system.

Conflicts without a uniquely canonical record are quarantined entirely.

Negative cost may represent a legitimate credit or a source error. Its sign is not automatically corrected.

### Dataset Summary

| Metric | Value |
|---|---:|
| Raw records | 241 |
| Exact duplicates removed | 1 |
| Ambiguous records quarantined | 1 |
| Accepted records | 239 |
| Services | 8 |
| Expected service-days | 240 |
| Observed service-days | 239 |
| Coverage | 99.58% |
| Missing latency observations | 2 |
| Negative cost observations | 1 |

Malformed source records fail loading explicitly rather than silently producing unreliable calculations.

## Metric Calculations

### Total Requests and Errors

Sum accepted observations within the selected service and date range.

### Weighted Error Rate

```text
Weighted Error Rate (%) =
    (Total Errors / Total Requests) × 100
```

This avoids misleading averages of daily error percentages when request volumes differ.

### Recorded Nonnegative Spend

Sum accepted cost values greater than or equal to zero.

Spend is marked as partial when affected by negative-cost exclusions, missing service-days, or unresolved record attribution.

Costs are aggregated using integer cents to avoid floating-point summation drift.

### Cost per 1,000 Requests

```text
Cost per 1,000 Requests =
    (Eligible Costs / Requests from Eligible Records) × 1,000
```

Only requests from cost-eligible records are included in the denominator.

### Median Daily p95 Latency

The median of available daily p95 latency observations within an individual service.

This is not a pooled or monthly p95 latency measurement. Missing values are excluded rather than replaced with zero.

### Coverage

```text
Coverage (%) =
    (Observed Service-Days / Expected Service-Days) × 100
```

Expected days are calculated within the selected range's overlap with the dataset. Latency and cost coverage are tracked separately.

Zero denominators produce unavailable values rather than misleading zeros.

## Automatic Deterioration Detection

The application compares the latest seven calendar days within the selected dataset range against the preceding seven calendar days.

Each comparison window requires:

- At least five observed days.
- At least 10,000 requests.

### Error Rate Alert

An error deterioration signal is triggered when:

- The recent weighted error rate is at least 1.5 times the baseline.
- The absolute increase is at least 0.2 percentage points.
- The recent window contains at least 100 errors.

A zero baseline uses the absolute-increase and error-count conditions.

### Latency Alert

A latency deterioration signal is triggered when:

- Recent median daily p95 latency is at least 1.5 times the baseline.
- The absolute increase is at least 100 ms.
- Both windows contain at least five valid latency observations.

These thresholds are review heuristics rather than production SLO definitions.

Error and latency signals are evaluated separately. Insufficient comparison history is distinguished from an evaluated service with no detected deterioration.

The Last 7 Days preset cannot evaluate a seven-versus-seven-day comparison. Select at least 14 days to include the baseline.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/meta` | Services, date bounds, record counts, and source quality information |
| GET | `/api/dashboard` | Dashboard metrics, trends, service summaries, quality findings, and alerts |

### Live API Examples

- [Service metadata](https://servicepulse-67ow.onrender.com/api/meta)
- [Full dashboard data](https://servicepulse-67ow.onrender.com/api/dashboard)
- [Filtered search service data](https://servicepulse-67ow.onrender.com/api/dashboard?service=search&from=2026-10-17&to=2026-10-30)

### Filtered Request Example

```http
GET /api/dashboard?service=search&from=2026-10-17&to=2026-10-30
```

Supported optional query parameters:

- `service`: service identifier.
- `from`: inclusive start date in YYYY-MM-DD format.
- `to`: inclusive end date in YYYY-MM-DD format.

Invalid dates, reversed date ranges, and unknown services return HTTP 400. Valid ranges outside the dataset return an empty result. Unknown API endpoints return HTTP 404.

The API returns numeric metrics; display formatting is handled by the frontend.

## Project Structure

```text
servicepulse/
├── scripts/
│   └── dev.js
├── server/
│   ├── index.js
│   ├── data.js
│   ├── metrics.js
│   └── alerts.js
├── src/
│   ├── App.jsx
│   ├── DashboardPanels.jsx
│   ├── main.jsx
│   ├── styles.css
│   ├── format.js
│   ├── csv.js
│   └── ui.js
├── test/
│   ├── data.test.js
│   └── csv.test.js
├── service-usage.json
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
├── .gitattributes
├── .gitignore
└── README.md
```

## Testing and Verification

Run the automated tests:

```bash
npm test
```

Create a production build:

```bash
npm run build
```

To serve the production build locally, stop the development processes and run:

```bash
npm start
```

Open http://127.0.0.1:3001.

### Verification Results

- Automated tests: 21 passed, 0 failed.
- Production build: successful.
- API regression totals: verified.
- Automatic deterioration detection: verified against the supplied dataset.
- Original dataset integrity: verified using SHA-256.
- Render deployment: public application URL available; metadata and dashboard API endpoints manually checked.

Tests cover duplicate removal, conflicting records, missing latency, negative costs, weighted error rates, coverage, date filtering, invalid queries, alert thresholds, insufficient history, zero baselines, integer-cent aggregation, and CSV safety.

### Full Dataset Regression Totals

| Metric | Verified Result |
|---|---:|
| Total requests | 44,229,319 |
| Total errors | 167,518 |
| Weighted error rate | 0.379% |
| Recorded nonnegative spend | $16,713.25 (partial) |
| Service-day coverage | 239/240 |

These values are regression expectations, not hardcoded dashboard results.

## AI-Assisted Development

OpenAI Codex was the primary coding agent used for this assignment.

I used Codex to analyze the dataset, plan the architecture, implement the backend and frontend, develop automated tests, refine the dashboard, and integrate Tailwind CSS.

I reviewed the implementation iteratively and directed changes based on the dataset findings and dashboard behavior.

### Changes and Decisions

- Kept the architecture lightweight without introducing a database or unnecessary infrastructure.
- Retained the original dataset and used derived records for cleaning and calculations.
- Chose to quarantine the ambiguous service record instead of guessing its intended service.
- Preserved missing latency values instead of substituting zero.
- Directed the migration from plain CSS to Tailwind CSS for consistent styling.
- Refined the dashboard to prioritize operational alerts, service comparisons, and actionable information.

Claude was subsequently used for final code review, regression verification, and minor implementation and documentation fixes after the Codex usage limit was reached.

I manually resolved a local server port conflict, reran the automated tests and production build, verified API responses against expected dataset totals, and confirmed that the original dataset remained unchanged using SHA-256.

## Known Limitations

- The application uses a fixed historical snapshot rather than live monitoring.
- Deterioration thresholds are generic and are not service-specific SLOs.
- The dataset does not provide enough information to determine root causes.
- Daily p95 values cannot be combined into a true global percentile.
- Authentication, persistence, and scheduled data refresh are outside the assignment scope.
- The production build reports a non-blocking JavaScript bundle-size warning.
- Free Render hosting may introduce a cold-start delay after inactivity.
- A comprehensive cross-browser and screen-reader accessibility audit has not been performed.

## Future Improvement

With more time, I would introduce configurable, service-specific deterioration thresholds and historical baselines.

Different services have different traffic patterns and latency expectations. Service-specific thresholds would reduce false positives and make operational alerts more actionable.

## Dataset

The application uses the service usage dataset supplied as part of the SafeAI Full-Stack Engineer take-home assignment.

Source: https://hiring.safeai.global/datasets/service-usage.json

The original dataset is included unchanged to ensure reproducibility and allow the application to run without external network dependencies after installation.