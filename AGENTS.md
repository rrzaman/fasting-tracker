# AGENTS.md — Fasting Health Dashboard

This file gives AI coding agents (Claude Code, Codex, Antigravity) instant context
on the project architecture, conventions, and current state. Read this before
making any changes. `CLAUDE.md` only imports this file, so edit this one.

## Hard Rules

- Never run `deploy.sh`, `deploy-lambda.sh` or `deploy-frontend.sh`. They ship to production; the user runs them.
- Never invoke the reminder Lambda or publish to SNS. Even a test event texts every recipient.
- Never commit or push unless asked, and never add AI co-author trailers.
- The reminder Lambda must not read `fasting-overrides`. Overrides are dashboard-only (ADR-029).

## Project Summary

Personal Islamic fasting health dashboard built by Rayyan Zaman (Calgary, AB).
Integrates Apple Health data with Islamic fasting schedule. Sends automated
SMS reminders daily and displays health correlations on a React dashboard.

Live URL, account ID, and resource identifiers live in `@private/infrastructure.md`
(gitignored). The README documents the public demo link.

## Tech Stack

- **Backend:** Python 3.13, AWS Lambda, DynamoDB, S3, SNS, EventBridge
- **Frontend:** React 19, Vite, Recharts, react-oidc-context
- **Infrastructure:** Terraform (modules pattern, state in versioned S3 backend), API Gateway HTTP API
- **Auth:** AWS Cognito
- **CI:** GitHub Actions running pytest on every push to main
- **Deployment:** deploy.sh (full), deploy-lambda.sh, deploy-frontend.sh

## Repository Structure

```
fasting-tracker/
├── ingestion/                   # Local data pipeline (run manually)
│   ├── parse_health_export.py   # Parses Apple Health XML export
│   ├── fetch_hijri_calendar.py  # Builds fasting calendar via Aladhan API
│   └── upload_to_aws.py         # Uploads to DynamoDB + S3
├── lambda_function/             # All AWS Lambda functions
│   ├── reminder_function.py     # Daily SMS reminders (EventBridge trigger)
│   ├── get_health_data.py       # GET /health API endpoint
│   ├── get_fasting_data.py      # GET /fasting API endpoint
│   ├── manage_overrides.py      # GET/POST/PUT/DELETE /overrides
│   └── get_system_status.py     # GET /status (CloudWatch + DynamoDB)
├── frontend/                    # React dashboard
│   └── src/
│       ├── App.jsx              # Root — auth gate + tab routing
│       ├── api.js               # All API calls (single source of truth)
│       ├── cognitoConfig.js     # Cognito OIDC config
│       ├── demoData.js          # Synthetic data for demo mode
│       ├── constants.js         # Shared fast type colours/labels
│       ├── hooks/
│       │   └── useDashboardData.js  # Fetches health + fasting on mount
│       ├── lib/
│       │   ├── stats.js             # Welch's + paired t-tests, Cohen's d
│       │   └── healthInsights.js    # Neighbour-day comparison, monthly + Ramadan stats (ADR-030)
│       ├── __tests__/               # vitest suites (run via npm run test:run)
│       └── components/
│           ├── FastingCalendar.jsx  # Calendar with Hijri dates + legend
│           ├── HealthTrends.jsx     # Recharts health correlation charts
│           ├── Settings.jsx         # System status + overrides + recipients
│           ├── StarCanvas.jsx       # Shooting stars background animation
│           ├── CrescentMoon.jsx     # SVG crescent in header
|           ├── AuroraBackground.jsx # Aurora gradient background
│           ├── ErrorBoundary.jsx    # Catches render errors
│           ├── LoadingSkeleton.jsx  # Loading placeholders
│           └── DemoBanner.jsx       # Demo mode indicator banner
├── tests/                       # pytest unit + moto integration tests
│   ├── conftest.py                    # Shared fixtures
│   ├── test_fetch_hijri_calendar.py
│   ├── test_parse_health_export.py
│   ├── test_upload_to_aws.py
│   ├── test_reminder_function.py
│   ├── test_get_health_data.py
│   ├── test_get_fasting_data.py
│   ├── test_manage_overrides.py
│   └── test_get_system_status.py
├── terraform/
│   ├── environments/prod/       # Entry point — calls all modules
│   └── modules/
│       ├── storage/             # DynamoDB tables + S3 buckets
│       ├── lambda/              # Lambda functions + IAM role
│       ├── api/                 # API Gateway routes + integrations
│       ├── notifications/       # EventBridge schedule
│       ├── auth/                # Cognito user pool
|       ├── monitoring/          # CloudWatch alarms + SNS alerts
│       └── frontend/            # CloudFront + S3 frontend bucket
├── adr/                         # Architecture Decision Records
├── .claude/                     # Claude Code permission rules, plugins and skills
├── AGENTS.md                    # Agent instructions (CLAUDE.md imports it)
├── docs/RUNBOOK.md              # Deploy, refresh and troubleshooting steps
├── deploy.sh                    # Full deployment (Lambda + frontend)
├── deploy-lambda.sh             # Lambda only: ./deploy-lambda.sh [function]
├── deploy-frontend.sh           # Frontend only
├── update-health.sh             # Guided Apple Health re-ingest + upload
├── check.sh                     # Runs every CI check locally
├── requirements.txt
├── SECURITY.md
└── ROADMAP.md
```

## AWS Resources

See `@private/infrastructure.md` for the AWS account ID, API Gateway / CloudFront /
Cognito IDs, IAM role name, and S3 bucket names.

Note: despite that convention, several IDs are still hardcoded in tracked files —
`deploy-frontend.sh` (CloudFront distribution + bucket), `deploy-lambda.sh` and
`ingestion/upload_to_aws.py` (`fasting-tracker-rayyan`), and
`frontend/src/cognitoConfig.js` (user pool + client ID).

## Local Files Not In Version Control

Gitignored and not generated by anything in the repo — recreate on a new machine.
`private/infrastructure.md` has the values; README has the recreate commands.

`data/`, `venv/`, `frontend/node_modules/`, `frontend/.env` (`VITE_API_URL`),
`terraform/environments/prod/terraform.tfvars` (`alarm_email`), `~/.aws/credentials`.

**Terraform state is in S3**, not a local file: bucket `fasting-tracker-tfstate-rayyan`,
key `prod/terraform.tfstate`, versioned, native locking (ADR-026). The bucket was
created with the AWS CLI and is deliberately not managed by Terraform. Requires
Terraform >= 1.16. On a machine holding an old local `terraform.tfstate`, use
`terraform init -reconfigure`, never `-migrate-state`, which would offer to
overwrite the shared state.

## API Endpoints

Base URL is in `@private/infrastructure.md`. The endpoint contract:

| Method | Path       | Lambda            | Description                                       |
| ------ | ---------- | ----------------- | ------------------------------------------------- |
| GET    | /health    | get_health_data   | Health snapshots (?days=90)                       |
| GET    | /fasting   | get_fasting_data  | Fasting calendar (?days_back=365&days_forward=90) |
| GET    | /overrides | manage_overrides  | All fasting overrides                             |
| POST   | /overrides | manage_overrides  | Create override                                   |
| PUT    | /overrides | manage_overrides  | Update override                                   |
| DELETE | /overrides | manage_overrides  | Delete override (?date=YYYY-MM-DD)                |
| GET    | /status    | get_system_status | CloudWatch + system health                        |

## DynamoDB Tables

| Table                   | Partition Key | Sort Key      | Notes                             |
| ----------------------- | ------------- | ------------- | --------------------------------- |
| fasting-records         | date (S)      | —             | Fasting calendar                  |
| health-snapshots        | date (S)      | metric (S)    | Apple Health data                 |
| fasting-overrides       | date (S)      | —             | User overrides                    |
| reminder-log            | date (S)      | fast_type (S) | Idempotent send tracking, 30d TTL |
| notification-recipients | phone (S)     | —             | SMS recipients                    |

## Key Conventions

**Python:**

- All dates as `YYYY-MM-DD` strings in DynamoDB
- Timezone-aware dates via `get_local_today()` using `America/Edmonton`
- `Decimal` used for DynamoDB numerics (not float)
- `build_message(item, lang="en")` returns None if no message needed
- `MESSAGES` dict uses lambda functions for all message strings

**React:**

- `useDashboardData` hook fetches all data once on app mount
- Data passed as props to components (no individual fetching)
- `isDemoMode` prop gates API calls — demo uses `demoData.js` instead
- `fastTypeToClass` and `fastTypeToLabel` live in `constants.js`
- CSS variables for all colours — defined in `:root` in `App.css`
- Nabawi colour palette: deep emerald greens + warm gold accents

**Deployment:**

- `./deploy-lambda.sh get-status` to deploy a single function
- `./deploy-lambda.sh reminder` for the full package (requests + ingestion modules)
- `./deploy-frontend.sh` after any React changes
- `./deploy.sh` for full releases
- Always run `terraform plan` before `terraform apply`
- `terraform.tfvars` is gitignored — contains alarm email

**Testing:**

- Run `./check.sh` before committing — it runs every check below plus lint, build and terraform validate
- Run `pytest -v` from project root
- Run `mypy lambda_function/ ingestion/ --ignore-missing-imports --explicit-package-bases`
- Run `npm run test:run` from `frontend/` for the vitest suites
- GitHub Actions runs pytest, mypy, vitest, eslint, the frontend build, and terraform fmt/validate on every push to main
- `requirements.txt` is pinned; `deploy-lambda.sh` bundles only `requests` (from those pins) into the reminder; the Lambda code path must stay pandas-free
- CI pins Python 3.13 and Node 26; verify locally if your versions differ
- moto integration tests cover all five Lambda functions

## Fasting Logic

Types: `ramadan`, `weekly_sunnah`, `ayyam_al_bid`, `dhul_hijjah_early`,
`arafah`, `ashura`, `prohibited` (with `celebration_type`)

Special cases:

- Dhul Hijjah 13th is Ayyam al-Tashreeq (prohibited) — fast 14th/15th/16th instead
- Ashura preference: 9th + 10th of Muharram (ASHURA_PREFERENCE = "early")
- Ramadan notification fires on hijri_day == 1 (correct — Lambda runs day before)
- Ayyam al-Bid notification fires on hijri_day == 13 (day before white days begin)

## Known Limitations

- Apple Health requires manual XML export every ~2 weeks
- Aladhan API uses astronomical calculation — may differ from moon-sighting by 1 day
- Weekly aggregation in HealthTrends flags any fasting-day week as fasting week

## What's In Progress / Planned

See ROADMAP.md for full list. Near-term:

- Visual redesign
- Deeper health analytics
