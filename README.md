# Fasting Health Dashboard and Reminder Service

![CI](https://github.com/rrzaman/fasting-tracker/actions/workflows/test.yaml/badge.svg)
![Deploy](https://img.shields.io/badge/Deploy-Live-brightgreen?style=flat)
![License](https://img.shields.io/badge/License-MIT-green?style=flat)
![Tests](https://img.shields.io/badge/tests-266_backend_%2B_31_frontend-brightgreen?style=flat&logo=pytest)

![Python](https://img.shields.io/badge/Python-3.13-3776AB?style=flat&logo=python&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)

![AWS Serverless](https://img.shields.io/badge/AWS_Serverless-Lambda_|_SNS-FF9900?style=flat&logo=amazonaws&logoColor=white)
![AWS Storage](https://img.shields.io/badge/AWS_Storage-DynamoDB_|_S3-4053D6?style=flat&logo=amazondynamodb&logoColor=white)
![CloudFront](https://img.shields.io/badge/AWS-CloudFront_|_Cognito_|_API_Gateway-232F3E?style=flat&logo=amazonaws&logoColor=white)
![Terraform](https://img.shields.io/badge/Terraform-IaC-7B42BC?style=flat&logo=terraform&logoColor=white)

Personal fasting tracking dashboard and automated reminder service built around Islamic fasting practices.

It integrates with Apple Health data (sleep, heart rate, steps, calories) obtained from Apple Watch to analyze health trends under both fasting and non-fasting conditions. Also sends SMS reminders to subscribed users of key obligatory and supererogatory fasting dates in the Islamic (Hijri) calendar.

This project was designed after my mother got mad at me for forgetting to remind her to fast with me, after I suddenly remembered at midnight the night before.

This problem cannot be addressed by a typical calendar app due to the dynamic nature of the Hijri lunar calendar, which changes based on the sighting of the new crescent moon. The project combines personal health analytics, full-stack development, cloud infrastructure, and serverless automation into a single cohesive system.

**Live:** https://d225kyvnm52aug.cloudfront.net _(requires authentication — or click **Try Demo** on the login screen!)_

## Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Scaling Considerations](#scaling-considerations)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Setup & Installation](#setup--installation)
- [Usage](#usage)
- [Design Decisions](#design-decisions)
- [Testing](#testing)
- [Security and Privacy](#security-and-privacy)
- [Roadmap](#roadmap)
- [License](#license)

## Features

- **Islamic Fasting Calendar** — Dynamically computes fasting schedule via the AlAdhan API, classifying Ramadan, Ayyam al-Bid, Arafah, Ashura, Dhul Hijjah, and weekly Sunnah fasts with full Hijri date mapping and a self-extending 90-day horizon.
- **Apple Health Integration** — Parses native XML exports from Apple Watch, extracting sleep, resting heart rate, active calories, and step count for correlation analysis.
- **Health Trend Dashboard** — React SPA with interactive charts, each fast compared with its neighbouring non-fasting days (paired t-test, effect size, month-by-month chart), a separate Ramadan comparison, linear regression trend detection, and fasting type colour coding across configurable date ranges. Results are exploratory and based on personal Apple Health data — not intended for medical diagnosis or clinical generalization.
- **Automated SMS Reminders** — Daily Lambda sends multilingual reminders (English + Bengali) via SNS with idempotent deduplication, Eid greetings, and recipients managed live from DynamoDB.
- **Fasting Overrides** — Mark extra or skipped fasts via the dashboard, persisted to DynamoDB and immediately reflected in both the calendar and health trends.
- **Infrastructure as Code** — All AWS resources defined in Terraform across seven reusable modules, reproducible with a single `terraform apply`. Protected by Cognito JWT authorization and least-privilege IAM policies.
- **Operational Observability** — CloudWatch metric alarms on all five Lambda functions and DynamoDB throttling, system status panel with live log integration, and email alerting via SNS.

## Architecture

The project is structured in six layers:

**Layer 1 — Data Ingestion** _(local Python scripts)_

Parses Apple Health XML exports to extract key health metrics. Fetches Gregorian-to-Hijri date mappings from the AlAdhan API and classifies each day against Islamic fasting types.

**Layer 2 — Cloud Storage** _(AWS DynamoDB + S3)_

Processed health snapshots and fasting records are uploaded to DynamoDB for fast key-based querying. DynamoDB uses a composite key of `date` + `metric` for health data and `date` alone for fasting records. S3 stores Lambda deployment packages and CSV backups.

**Layer 3 — Automation** _(AWS Lambda + EventBridge)_

A scheduled Lambda function runs daily to send SMS reminders via SNS for upcoming fasting dates, deliver Eid greetings, and self-extend the fasting calendar horizon to maintain 60 days of future records.

**Layer 4 — API Layer** _(AWS API Gateway + Lambda)_

Four Lambda functions expose a REST API protected by Cognito JWT authorization (the fifth Lambda, the daily reminder, is triggered by EventBridge and does not serve HTTP). The browser never touches DynamoDB directly — all credentials stay server-side.

The seven endpoints:

| Method | Path       | Auth | Description                                    |
| ------ | ---------- | ---- | ---------------------------------------------- |
| GET    | /health    | JWT  | Health snapshots with date range filtering     |
| GET    | /fasting   | JWT  | Fasting calendar with override merging         |
| GET    | /overrides | JWT  | All user fasting overrides                     |
| POST   | /overrides | JWT  | Create extra or skipped fast override          |
| PUT    | /overrides | JWT  | Update existing override                       |
| DELETE | /overrides | JWT  | Remove override by date                        |
| GET    | /status    | JWT  | System health, CloudWatch logs, recipient list |

**Layer 5 — Dashboard** _(React, hosted on CloudFront)_

A React single-page application (SPA) served over HTTPS via AWS CloudFront, protected by Cognito authentication. Features an interactive fasting calendar with Hijri dates, health trend analysis with statistical significance testing, fasting override management, and a live system status panel

**Layer 6 — Infrastructure as Code** _(Terraform)_

All AWS resources defined across seven Terraform modules (storage, lambda, api, notifications, auth, frontend, monitoring). Reproducible with `terraform apply`. Deploy scripts handle code packaging and S3/CloudFront updates separately from infrastructure changes.

See [`adr/`](./adr) for the architectural decisions behind each major design choice.

Diagram included below.

```mermaid
flowchart LR
    subgraph Local["Layer 1 — Data Ingestion (local)"]
        A[Apple Health Parser<br/>parse_health_export.py]
        B[Hijri Calendar Fetcher<br/>fetch_hijri_calendar.py]
    end

    subgraph Storage["Layer 2 — Cloud Storage (AWS)"]
        C[(DynamoDB Tables<br/>health · fasting · overrides<br/>reminder-log · recipients)]
        F[S3<br/>Lambda zips + CSV backups]
    end

    subgraph Backend["Layers 3–4 — Serverless Backend (AWS)"]
        G[EventBridge<br/>Daily schedule]
        H[Reminder Lambda<br/>reminder_function.py]
        J[API Gateway<br/>JWT authorized]
        X[API Lambdas<br/>health · fasting · overrides · status]
        I[SNS<br/>SMS delivery]
    end

    subgraph Frontend["Layer 5 — Dashboard (AWS)"]
        N[Cognito<br/>Authentication]
        O[React SPA<br/>CloudFront + HTTPS]
    end

    T[Terraform<br/>Layer 6 — Infrastructure as Code]

    T -.->|provisions| Storage
    T -.->|provisions| Backend
    T -.->|provisions| Frontend

    A -->|health snapshots| C
    A -->|CSV backups| F
    B -->|fasting calendar| C
    B -->|CSV backups| F

    G -->|triggers daily| H
    H -->|reads + extends| C
    H -->|sends| I

    N -->|protects| O
    O -->|authenticated requests| J
    J -->|routes to| X
    X -->|reads/writes| C
```

## Scaling Considerations

The current architecture is designed for personal use at minimal, almost negligible, cost.
Here is how each layer would evolve when scaled up.

**Data Ingestion**

Currently processed manually — one user exports Apple Health XML locally and runs Python scripts. Scaling to multiple users would require a web-based upload pipeline with individual S3 prefixes and a queued processing system via SQS to handle uploads.

**DynamoDB**

Pay-per-request billing scales automatically with read/write volume. The current key design (date + metric for health-snapshots) supports efficient range queries per user but would require a user_id partition key addition. For complex analytical queries across users, migration to Aurora Serverless is planned (see ADR-012).

**S3**

Currently stores Lambda deployment zips and CSV backups at negligible cost. Multi-user support would require per-user prefixes (`exports/{user_id}/`) for Apple Health uploads and lifecycle policies to expire raw exports after processing. At 100 users uploading bi-weekly exports (~50MB each), monthly storage cost remains under $1.

**Lambda**

All five Lambda functions scale automatically. The reminder function is intentionally kept as a single daily execution with idempotent guards rather than a distributed job to avoid over-engineering at personal scale.

**API Gateway**

Default quotas are far beyond current scale. Rate limiting would be added before opening the platform to external users.

**Cognito**

Supports up to 10,000 monthly active users on the free tier. For multi-user support, self-service registration with email verification would be enabled.

**Cost Profile at Scale**

At 100 users with daily active use: estimated $15-25/month (DynamoDB reads, Lambda invocations, CloudFront data transfer). The serverless architecture means near-zero cost at idle usage, making it appropriate for personal and small-team deployments.

**Privacy at Scale**

Multi-user support would require PIPEDA compliance review for Canadian users, per-user data isolation at the DynamoDB and S3 layers, and a formal data retention and deletion policy. See [`SECURITY.md`](./SECURITY.md).

## Tech Stack

| Category            | Technology                              | Purpose                                                           |
| ------------------- | --------------------------------------- | ----------------------------------------------------------------- |
| **Languages**       | Python 3.13, JavaScript                 | Backend ingestion and Lambda functions, React frontend            |
| **Cloud Compute**   | AWS Lambda + EventBridge                | Five serverless API endpoints + daily reminder automation         |
| **Cloud Storage**   | AWS DynamoDB + S3                       | Health records, fasting calendar, overrides; deployment artifacts |
| **Notifications**   | AWS SNS                                 | Multilingual SMS reminders                                        |
| **Auth & Security** | AWS Cognito + API Gateway               | JWT authorization, HTTPS, least-privilege IAM                     |
| **CDN**             | AWS CloudFront                          | HTTPS delivery, global edge caching                               |
| **Infrastructure**  | Terraform                               | All AWS resources as code, seven modules                          |
| **Frontend**        | React 19 + Recharts                     | SPA dashboard with interactive health charts                      |
| **Testing**         | pytest + moto, Vitest + Testing Library | Backend unit + AWS integration; frontend component smoke tests    |
| **CI/CD**           | GitHub Actions                          | pytest, mypy, and frontend tests on every push                    |
| **Data Processing** | pandas, boto3                           | Health XML parsing, AWS SDK                                       |
| **External API**    | AlAdhan                                 | Gregorian-to-Hijri calendar conversion                            |
| **Data Source**     | Apple Health XML export                 | Health metrics via manual export from iPhone                      |

## Project Structure

```
fasting-tracker/
├── ingestion/                  # Local data pipeline — Apple Health XML parsing and Hijri calendar fetching
├── lambda_function/            # Five AWS Lambda functions (reminder, health API, fasting API, overrides, status)
├── frontend/
│   ├── src/                    # React dashboard (components, hooks, API client, demo data)
│   │   ├── __tests__/          # Vitest + Testing Library frontend tests
│   │   └── setupTests.js       # Shared test setup (jest-dom matchers, fetch stub, cleanup)
│   └── vitest.config.js        # Vitest configuration (jsdom env, JSX transform)
├── tests/                      # 266 backend pytest tests — unit and moto AWS integration
├── terraform/
│   ├── environments/prod/      # Production Terraform entry point
│   └── modules/                # Seven modules: storage, lambda, api, auth, frontend, notifications, monitoring
├── adr/                        # 30 Architecture Decision Records
├── deploy.sh                   # Full deployment (Lambda + frontend)
├── deploy-lambda.sh            # Single Lambda function deployment
├── deploy-frontend.sh          # Frontend build and S3/CloudFront deploy
├── update-health.sh            # Update Apple Health data + upload
└── SECURITY.md                 # Security policy and data handling
```

## Setup & Installation

### Prerequisites

- Python 3.13
- Node.js 18+
- Git
- Terraform 1.16+
- AWS CLI v2, configured with appropriate IAM permissions
- An Apple Health XML export from the Health app on iPhone (Apple Watch data recommended for richer metrics)

### Infrastructure Setup

This project uses Terraform to manage all AWS resources and deploy scripts to package and upload Lambda functions and the React frontend. They serve different purposes:

- **Terraform** — creates and manages AWS resources (DynamoDB tables, Lambda functions, API Gateway, Cognito, CloudFront). Run once to provision infrastructure, then again when infrastructure changes.
- **Deploy scripts** — package Python code into Lambda zips, upload to S3, and deploy the React frontend to CloudFront. Run after every code change.

### Steps

1. **Clone the repository**

```bash
git clone https://github.com/rrzaman/fasting-tracker.git
cd fasting-tracker
```

2. **Create and activate a virtual environment**

```bash
python -m venv venv
source venv/Scripts/activate  # Windows (Git Bash)
source venv/bin/activate      # macOS / Linux
```

3. **Install dependencies**

```bash
pip install -r requirements.txt
```

4. **Configure AWS credentials**

Run `aws configure` and enter your access key, secret access key, and default region (`ca-west-1`). This writes to `~/.aws/credentials` and `~/.aws/config`, which boto3 and Terraform pick up automatically via the default credential provider chain.

```bash
aws configure
```

5. **Provision AWS infrastructure**

Terraform state is stored in a versioned S3 bucket rather than a local file (see [ADR-026](./adr/0026-store-terraform-state-in-versioned-s3-backend.md)). The bucket is created once with the AWS CLI, outside Terraform, so it must exist before `terraform init`.

For an existing deployment on a new machine, skip straight to `terraform init`. For a fresh deployment, choose your own bucket name (S3 names are global), set it in the `backend "s3"` block in `terraform/environments/prod/main.tf`, and create it:

```bash
aws s3api create-bucket --bucket <your-state-bucket> --region ca-west-1 --create-bucket-configuration LocationConstraint=ca-west-1
aws s3api put-bucket-versioning --bucket <your-state-bucket> --versioning-configuration Status=Enabled
```

Then:

```bash
cd terraform/environments/prod
terraform init
terraform plan
terraform apply
```

6. **Deploy Lambda functions and frontend**

```bash
./deploy.sh
```

7. **Add your Apple Health export**

Export from the Health app on iPhone → **Export All Health Data**, unzip, and place `export.xml` inside the `data/` folder (`mkdir -p data` first — the folder is gitignored, so a fresh clone does not have it).

8. **Run the ingestion pipeline**

```bash
python ingestion/parse_health_export.py
python ingestion/fetch_hijri_calendar.py
python ingestion/upload_to_aws.py
```

### Local files not in version control

These are gitignored and must be recreated on every new machine. Nothing in the
repo generates them for you, so check this list first if a deploy or ingestion
run fails on a fresh clone:

| Path                                            | How to recreate                                          |
| ----------------------------------------------- | -------------------------------------------------------- |
| `data/`                                         | `mkdir -p data`, add `export.xml`, then run the pipeline  |
| `venv/`                                         | `python -m venv venv && pip install -r requirements.txt`  |
| `frontend/node_modules/`                        | `npm install` inside `frontend/`                          |
| `frontend/.env`                                 | `VITE_API_URL=<your API Gateway stage URL>`               |
| `terraform/environments/prod/terraform.tfvars`  | `alarm_email = "<your email>"`                            |
| `~/.aws/credentials`                            | `aws configure` (region `ca-west-1`)                      |

> **Terraform state is not a local file.** It lives in a versioned S3 bucket
> (see ADR-026), so `terraform init` on a new machine connects to it and nothing
> needs copying. On a machine that still has an old local `terraform.tfstate`,
> run `terraform init -reconfigure`, not `-migrate-state`: migrating would offer
> to overwrite the shared state with the stale local copy.

## Usage

### Day-to-day

After deployment, the system runs automatically. AWS Lambda runs every evening, sending SMS reminders to all subscribed recipients one day ahead of upcoming fasting dates with no manual interaction required.

### Updating health data

Apple Health does not provide a public API, so data must be exported manually every 1–2 weeks. Currently searching for alternatives to automate this process.

1. Open the **Health** app on iPhone → tap your profile picture → **Export All Health Data**
2. Unzip the export and place `export.xml` into the `data/` folder
3. Run the ingestion pipeline:
   ```bash
   ./update-health.sh
   ```
   This parses the export, builds `data/fasting_calendar.csv` if it is missing,
   and uploads both CSVs. To run the steps by hand instead:
   ```bash
   python ingestion/parse_health_export.py
   python ingestion/fetch_hijri_calendar.py  # only if data/fasting_calendar.csv is absent
   python ingestion/upload_to_aws.py
   ```

### Adding or removing notification recipients

Add recipients directly to the `notification-recipients` DynamoDB table with `phone`, `name`, and `lang` fields. New recipients must first be verified in the AWS SNS sandbox before they can receive messages.

### Extending the fasting calendar manually

The Lambda function self-extends the calendar automatically. To regenerate from scratch or backfill historical dates:

```bash
python ingestion/fetch_hijri_calendar.py
python ingestion/upload_to_aws.py
```

## Design Decisions

See [`adr/`](./adr) for detailed design decisions.

## Testing

The project includes 266 backend tests and 31 frontend tests, all running on every push via GitHub Actions.

**Backend (Python)**

- **Unit tests** — pure Python functions covering message building, fasting day classification, and date formatting
- **Integration tests** — moto-based AWS mocking covering all five Lambda functions, including DynamoDB reads/writes, override merging, idempotency guards, and HTTP API v2 event shapes
- **Coverage** — 97% across all Python Lambda functions and ingestion scripts

```bash
pytest -v
mypy lambda_function/ ingestion/ --ignore-missing-imports --explicit-package-bases
```

**Frontend (React)**

- **Pure-function unit tests** — Vitest tests covering the statistical helpers in `frontend/src/lib/stats.js` (Welch's and paired t-tests, Cohen's d) and the insight logic in `frontend/src/lib/healthInsights.js`. Numeric results are cross-checked against independently computed reference values.
- **Component smoke tests** — Vitest + `@testing-library/react` covering the unauthenticated render path, demo banner interaction, and loading-state behaviour for `FastingCalendar` and `HealthTrends`
- **Mocking** — `vi.mock` for `react-oidc-context` (auth provider) and a `setupTests.js` global `fetch` stub so components that fetch on mount don't hit real APIs during tests
- **Environment** — JSDOM, configured in [`frontend/vitest.config.js`](./frontend/vitest.config.js)

```bash
cd frontend
npm run test:run             # single pass (CI mode)
npm run test                 # watch mode
npm run test:run -- --coverage   # with coverage report
```

## Security and Privacy

Health data (heart rate, sleep, steps, calories) is stored privately in AWS DynamoDB and never committed to version control. The dashboard requires Cognito authentication — only authorized users can access personal data. AWS credentials are stored in environment variables, never in source code.
See [`SECURITY.md`](./SECURITY.md) for full details.

## Roadmap

- ✅ **April 2026:** Lambda deployment, automated SMS reminders, initial AWS infrastructure
- ✅ **April 2026:** React dashboard, API Gateway, CloudFront, Cognito authentication, Terraform IaC
- ✅ **April 2026:** Demo mode, idempotent reminders, CloudWatch system status, deployment tooling
- ✅ **May 2026:** JWT authorization, IAM least-privilege, moto integration tests, statistical health analysis, recipients from DynamoDB, visual enhancements
- ✅ **May 2026:** React error boundary, basic frontend tests with Vitest + Testing Library
- ✅ **September 2026:** Terraform state moved to a versioned S3 backend with state locking; fixes for setting up on a fresh machine
- **Planned:** Mobile responsive design, deeper health analytics (HRV, sleep stages), automated Apple Health ingestion
- **Long-Term:** Multi-user support, custom domain, Aurora Serverless for health analytics

## License

Licensed under the MIT License. See [`LICENSE`](./LICENSE) for details.
