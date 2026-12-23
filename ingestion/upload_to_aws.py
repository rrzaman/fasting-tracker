from __future__ import annotations

import json
import os
import sys
from decimal import Decimal

import boto3

# Constant for AWS resources
S3_BUCKET = "fasting-tracker-rayyan"
FASTING_TABLE = "fasting-records"
HEALTH_TABLE = "health-snapshots"
OVERRIDES_TABLE = "fasting-overrides"

s3 = boto3.client("s3")
dynamodb = boto3.resource("dynamodb")


def upload_csv_to_s3(filepath: str, s3_key: str) -> None:
    """
    Uploads a local CSV file to S3.

    Args:
        filepath: Local path to the CSV file.
        s3_key: The name the file will have inside the S3 bucket.
    """

    s3.upload_file(filepath, S3_BUCKET, s3_key)
    print(f"Uploaded {filepath} to s3://{S3_BUCKET}/{s3_key}")


def upload_items_to_dynamodb(items: list[dict], table_name: str) -> None:
    """
    Uploads dicts to DynamoDB, one item each. Floats become Decimal,
    which DynamoDB requires.

    Args:
        items: The records to upload.
        table_name: The name of the target DynamoDB table.
    """

    table = dynamodb.Table(table_name)  # type: ignore

    with table.batch_writer() as batch:
        for item in items:
            batch.put_item(Item=json.loads(json.dumps(item), parse_float=Decimal))

    print(f"Uploaded {len(items)} records to DynamoDB table '{table_name}'")


def read_csv_records(filepath: str) -> list[dict]:
    """Reads a CSV into dicts, with empty cells as None (not NaN)."""
    import pandas as pd  # local only: keeps pandas out of the Lambda package
    return json.loads(pd.read_csv(filepath).to_json(orient="records"))


if __name__ == "__main__":  # pragma: no cover
    health_csv = os.path.join("data", "health_summary.csv")
    fasting_csv = os.path.join("data", "fasting_calendar.csv")

    print("Uploading health data...")
    upload_csv_to_s3(health_csv, "health_summary.csv")
    upload_items_to_dynamodb(read_csv_records(health_csv), HEALTH_TABLE)

    # The reminder Lambda keeps the live calendar up to date, so a routine health
    # refresh must not overwrite it with an old local copy.
    if "--health-only" not in sys.argv:
        print("\nUploading fasting calendar...")
        upload_csv_to_s3(fasting_csv, "fasting_calendar.csv")
        upload_items_to_dynamodb(read_csv_records(fasting_csv), FASTING_TABLE)

    print("\nAll done!")
