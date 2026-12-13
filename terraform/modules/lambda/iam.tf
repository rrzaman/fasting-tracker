# IAM role for Lambda functions
resource "aws_iam_role" "lambda_role" {
  name = "${var.project_name}-lambda-role"

  assume_role_policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Action = "sts:AssumeRole"
        Effect = "Allow"
        Principal = {
          Service = "lambda.amazonaws.com"
        }
      }
    ]
  })

  tags = {
    Project = var.project_name
  }
}

# CloudWatch Logs write — allows Lambda to write execution logs
resource "aws_iam_role_policy_attachment" "lambda_logs" {
  role       = aws_iam_role.lambda_role.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole"
}

# CloudWatch Logs read — get_system_status reads only the reminder's log group.
# Replaces CloudWatchLogsReadOnlyAccess, which let every function read every
# log group in the account.
resource "aws_iam_role_policy" "lambda_logs_read" {
  name = "${var.project_name}-logs-read-policy"
  role = aws_iam_role.lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "ReadReminderLogsOnly"
        Effect = "Allow"
        Action = ["logs:DescribeLogStreams", "logs:GetLogEvents"]
        Resource = [
          "arn:aws:logs:ca-west-1:845517756474:log-group:/aws/lambda/${var.project_name}-reminder",
          "arn:aws:logs:ca-west-1:845517756474:log-group:/aws/lambda/${var.project_name}-reminder:*"
        ]
      }
    ]
  })
}

# DynamoDB — least privilege, specific tables and actions only
resource "aws_iam_role_policy" "lambda_dynamodb" {
  name = "${var.project_name}-dynamodb-policy"
  role = aws_iam_role.lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid    = "FastingOverridesReminderAccess"
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:UpdateItem",
          "dynamodb:DeleteItem",
          "dynamodb:Query",
          "dynamodb:Scan",
          "dynamodb:BatchWriteItem"
        ]
        Resource = [
          "arn:aws:dynamodb:ca-west-1:845517756474:table/fasting-records",
          "arn:aws:dynamodb:ca-west-1:845517756474:table/fasting-overrides",
          "arn:aws:dynamodb:ca-west-1:845517756474:table/reminder-log",
          "arn:aws:dynamodb:ca-west-1:845517756474:table/notification-recipients"
        ]
      },
      {
        Sid    = "HealthSnapshotsAccess"
        Effect = "Allow"
        Action = [
          "dynamodb:GetItem",
          "dynamodb:PutItem",
          "dynamodb:Query",
          "dynamodb:Scan",
          "dynamodb:BatchWriteItem"
        ]
        Resource = [
          "arn:aws:dynamodb:ca-west-1:845517756474:table/health-snapshots"
        ]
      }
    ]
  })
}

# SNS — publish only, no topic management
resource "aws_iam_role_policy" "lambda_sns" {
  name = "${var.project_name}-sns-policy"
  role = aws_iam_role.lambda_role.id

  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "SNSPublishOnly"
        Effect   = "Allow"
        Action   = ["sns:Publish"]
        Resource = "*"
      }
    ]
  })
}
