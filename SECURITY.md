# Security Policy

## Data Handled

This project processes personal health data from Apple HealthKit including resting heart rate, sleep duration, step count, and active calories. This data is stored in AWS DynamoDB in a private AWS account and is never shared.

## Security Architecture

- **Authentication:** AWS Cognito protects the dashboard — only authenticated
  users can access health data
- **Transport:** All data transmitted over HTTPS via CloudFront and API Gateway
- **Storage:** Health data stored in private DynamoDB tables, never in public
  S3 buckets or version control
- **Credentials:** AWS credentials live in `~/.aws/credentials` on the
  maintainer's machine, never in the repository
- **API:** Every route requires a Cognito JWT. AWS credentials are never exposed
  to the browser — all DynamoDB access is server-side via Lambda
- **IAM:** Lambda functions use custom policies limited to specific tables and
  actions

## Known Limitations

- All five Lambda functions share one IAM role — separate roles planned
- The local deployment user has broad AWS permissions — splitting it is planned
- SNS is in sandbox mode — only verified phone numbers receive SMS

## Reporting a Vulnerability

This is a personal project. Please report security issues privately through
[GitHub](https://github.com/rrzaman/fasting-tracker/security/advisories/new) or
rayyan.rz5@gmail.com, not in a public issue.
