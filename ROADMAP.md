# Roadmap

## Completed

- ✅ Apple Health XML ingestion pipeline
- ✅ Hijri calendar integration (Aladhan API)
- ✅ AWS DynamoDB storage (health-snapshots, fasting-records, fasting-overrides)
- ✅ Lambda daily reminder function with EventBridge
- ✅ SNS SMS notifications (English + Bengali)
- ✅ API Gateway REST API (health, fasting, overrides endpoints)
- ✅ React dashboard (calendar, health trends, settings)
- ✅ CloudFront HTTPS deployment
- ✅ AWS Cognito authentication
- ✅ pytest unit tests + GitHub Actions CI
- ✅ Architecture Decision Records
- ✅ Fasting day detail panel (click calendar day → see health metrics)
- ✅ Real last-upload date in Settings from DynamoDB
- ✅ Demo mode with synthetic data for public viewing
- ✅ Terraform infrastructure as code (modular, all AWS resources)
- ✅ Idempotent reminder tracking (reminder-log DynamoDB table)
- ✅ CloudWatch system status panel in Settings
- ✅ CloudWatch metric alarms for all Lambda functions and DynamoDB
- ✅ Modular deployment scripts (deploy-lambda.sh, deploy-frontend.sh)
- ✅ Security and privacy documentation
- ✅ Cognito JWT authorization on API Gateway routes
- ✅ IAM least-privilege custom policies
- ✅ Notification recipients stored in DynamoDB
- ✅ moto integration tests for all Lambda functions
- ✅ Statistical health insights (t-test, trend detection, consistency score)
- ✅ Operational runbook (`docs/RUNBOOK.md`)
- ✅ Neighbouring-day fasting comparison with monthly chart and Ramadan comparison (ADR-030)
- ✅ Visual enhancements (aurora, constellation lines, Islamic geometric tessellation, loading skeletons)
- ✅ Python type hints across all Lambda and ingestion files with mypy CI enforcement
- ✅ 30 Architecture Decision Records
- ✅ React error boundary wrapping each tab content area with fallback UI
- ✅ Frontend smoke tests with Vitest + `@testing-library/react` (DemoBanner, FastingCalendar, HealthTrends, App auth gate)
- ✅ Frontend tests wired into GitHub Actions CI alongside pytest and mypy
- ✅ Terraform state in a versioned S3 backend with native locking (ADR-026)

## Planned — Near Term

- Custom Cognito login page
- Rewrite the Apple Health export parser in Rust. Runs on the laptop only; its output must match the Python version's CSV
- Visual redesign (phone layout works; the look is due an overhaul)
- Deeper health analytics — HRV, sleep stage breakdown, fasting hours (Fajr to Maghrib)
- Expanded frontend test coverage (Settings tab, calendar interaction, override flows)

## Planned — Security Hardening

- **Split the `fasting-tracker-local` IAM user into two identities.** It currently
  carries ten AWS-managed `*FullAccess` policies (including `IAMFullAccess`, which
  permits self-escalation to admin) and is used for both Terraform and ingestion.
  - `fasting-tracker-ingest` — the routine laptop credential. Needs only
    `s3:PutObject` on `fasting-tracker-rayyan/*` and `dynamodb:BatchWriteItem` /
    `PutItem` on the `health-snapshots` and `fasting-records` table ARNs. Small,
    easy, high value — this is the key that sits on disk and runs monthly.
  - `fasting-tracker-deploy` — for Terraform. Genuinely needs broad create/destroy,
    but can be scoped by resource (e.g. `iam:*Role*` limited to `fasting-tracker-*`
    rather than `IAMFullAccess`). Derive the real action set from CloudTrail after
    a full `apply` rather than guessing.
- Split the shared Lambda role so the read-only API functions cannot send SMS or edit recipients
- Enable MFA on the root account; confirm root holds no access keys.
- Revisit whether `aws login` (console-session credentials) can replace the static
  access key once it supports plain IAM users — it failed with HTTP 400 for this
  user in Sept 2026, so a long-lived key is in use instead.

## Planned — Later

- Aurora Serverless migration for health-snapshots (complex analytical queries)
- Automated Apple Health ingestion via Mac script or iOS Shortcut
- Deeper health analytics — HRV, sleep stage breakdown, fasting hours (Fajr to Maghrib)
- Multi-user support with individual dashboards
- Custom domain
- Case study writeup

## Known Limitations

- Aladhan API uses astronomical calculation — may differ from moon-sighting announcements by one day
- Apple Health requires manual export every ~2 weeks
- DynamoDB not optimal for complex analytical queries (see ADR-012)
- Weekly aggregation in Health Trends flags weeks containing any fasting day as a fasting week — majority-threshold fix planned
- Sleep is the sum of REM + Core + Deep + unspecified sleep; InBed time excluded intentionally
