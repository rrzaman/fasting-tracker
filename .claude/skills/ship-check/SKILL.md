---
name: ship-check
description: Pre-ship check. Runs every CI check, flags docs the diff made outdated, and lists the deploy commands it needs without running them.
disable-model-invocation: true
---

# Ship check

Hard limits: never run a deploy script, `terraform apply`, or `update-health.sh`. Never invoke the reminder Lambda: any event texts real people. Never commit or push. Report only; don't fix anything unless asked.

## 1. Find the changes

- `git fetch origin main`
- `git diff $(git merge-base origin/main HEAD)` covers commits and uncommitted edits.
- `git ls-files --others --exclude-standard` lists untracked files. Read those too.

If all are empty, say so and stop.

## 2. Run the checks

Run `./check.sh` with a 5-minute timeout. It stops at the first failure, so say which checks never ran. Quote the real error. If a tool is missing or not set up, call it a setup problem, not a code failure.

## 3. Look for outdated docs

Flag only what this diff made wrong, with the file, line and suggested wording:

- `AGENTS.md`: structure, endpoints, tables, conventions (`CLAUDE.md` only imports it)
- `README.md`, `ROADMAP.md` (finished items, ADR count), `docs/RUNBOOK.md`
- `adr/`: say if the diff makes a decision worth a new ADR, or contradicts an accepted one

## 4. List the deploy commands

| Changed | Command for the user to run |
| --- | --- |
| `terraform/` | In `terraform/environments/prod`: `terraform plan`, read it, then `terraform apply` |
| `lambda_function/get_health_data.py` | `./deploy-lambda.sh get-health` |
| `lambda_function/get_fasting_data.py` | `./deploy-lambda.sh get-fasting` |
| `lambda_function/manage_overrides.py` | `./deploy-lambda.sh manage-overrides` |
| `lambda_function/get_system_status.py` | `./deploy-lambda.sh get-status` |
| `lambda_function/reminder_function.py`, `ingestion/fetch_hijri_calendar.py`, `ingestion/upload_to_aws.py`, or the `requests` pin in `requirements.txt` | `./deploy-lambda.sh reminder` |
| `frontend/`, except tests and lint config | `./deploy-frontend.sh` |
| Anything else (docs, tests, CI, `ingestion/parse_health_export.py`) | Nothing |

Order: merge the PR, `git pull` on `main`, Terraform, Lambdas, frontend. If `deploy-lambda.sh` changed, re-check this table against it.

## Report

Ready or not ready, then failures, outdated docs, and the deploy commands in order.
