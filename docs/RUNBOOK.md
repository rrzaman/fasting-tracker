# Runbook

How to run and fix the live system. New machine setup is in the README.

## Ship a change

1. Branch, make the change, run `./check.sh`.
2. Open a PR, wait for CI, merge, `git pull` on `main`.
3. Infrastructure changed: from `terraform/environments/prod`, run `terraform plan`, read it, then `terraform apply`. Stop if it wants to destroy or replace anything you didn't expect.
4. Code changed: `./deploy-lambda.sh <name>` or `all`, and/or `./deploy-frontend.sh`.

`deploy-lambda.sh` stops if pip can't find Linux builds. Don't work around it: fix the pin in `requirements.txt`.

## Refresh health data

1. iPhone: Health → profile picture → Export All Health Data.
2. Unzip, put `export.xml` in `data/`, run `./update-health.sh`.

Uploads overwrite rows but never delete them. Rows that disappear from the export stay in DynamoDB until removed by hand.

## Reminders

- Run daily at 02:00 UTC: 7pm Calgary / 9pm Toronto in winter, an hour later in summer.
- Never invoke the reminder Lambda by hand. Even a `test_message` event texts every recipient.
- Recipients live in the `notification-recipients` DynamoDB table.

## When something breaks

- **`reminder-errors` or `reminder-delivery-failures` alarm:** read the latest log stream in `/aws/lambda/fasting-tracker-reminder`. Lines starting `ERROR: SMS to` mean one number failed; the others still got the text.
- **`reminder-missed` alarm:** the Lambda has not run for over a day. Check that the `fasting-tracker-daily` rule in EventBridge is enabled.
- **System Status shows calendar horizon under 60 days:** the reminder extends it each night. If it stays low, look for Aladhan API errors in the same logs.
- **Health data age over 14 days:** you get an SMS nag. Refresh the data (above).
- **Dashboard says "Failed to load…":** open the browser console. `API error: 401` means the login expired: sign out and back in. A 5xx means a Lambda failed: check its log group.
- **Terraform state problems on a new machine:** `terraform init -reconfigure`, never `-migrate-state`.
