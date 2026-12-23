from __future__ import annotations

import base64
import gzip
import json
import os
from datetime import date, datetime, timedelta
from decimal import Decimal
from functools import lru_cache
from zoneinfo import ZoneInfo

import boto3

FASTING_TABLE = os.environ.get("FASTING_TABLE",   "fasting-records")
OVERRIDES_TABLE = os.environ.get("OVERRIDES_TABLE",  "fasting-overrides")
HEADERS = {
    "Content-Type":                "application/json",
    "Access-Control-Allow-Origin": "*",
}


@lru_cache
def get_dynamodb():
    """Shared by every call: each new resource opens its own connection."""
    return boto3.resource("dynamodb")


def get_local_today() -> date:
    """Today in Mountain Time; Lambda's clock is UTC, a day ahead after 5-6pm."""
    return datetime.now(ZoneInfo("America/Edmonton")).date()


def decimal_to_float(obj: object) -> float:
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


def json_response(event: dict, body: dict) -> dict:
    """200 response, gzipped when the browser accepts it (about a tenth of the size)."""
    text = json.dumps(body, default=decimal_to_float)
    accepts = (event.get("headers") or {}).get("accept-encoding", "")
    if "gzip" not in accepts:
        return {"statusCode": 200, "headers": HEADERS, "body": text}
    return {
        "statusCode": 200,
        "headers": {**HEADERS, "Content-Encoding": "gzip"},
        "body": base64.b64encode(gzip.compress(text.encode())).decode(),
        "isBase64Encoded": True,
    }


def handler(event: dict, context: object) -> dict:
    """
    Fetches fasting calendar records for a given date range,
    merged with any user overrides.

    Query parameters:
        days_back (int): Number of days backwards to fetch. Default 365.
        days_forward (int): Number of days forward to fetch. Default 90.
    """

    params = event.get("queryStringParameters") or {}
    try:
        days_back = int(params.get("days_back", 365))
        days_forward = int(params.get("days_forward", 90))
    except ValueError:
        days_back = -1
    if not (0 <= days_back <= 3650 and 0 <= days_forward <= 3650):
        return {"statusCode": 400, "headers": HEADERS,
                "body": json.dumps({"error": "days_back and days_forward must be integers 0-3650"})}

    today = get_local_today()
    start_date = str(today - timedelta(days=days_back))
    end_date = str(today + timedelta(days=days_forward))

    dynamodb = get_dynamodb()

    # Get fasting records.
    fasting_table = dynamodb.Table(FASTING_TABLE)  # type: ignore

    response = fasting_table.scan(
        FilterExpression="#d BETWEEN :start AND :end",
        ExpressionAttributeNames={"#d": "date"},
        ExpressionAttributeValues={":start": start_date, ":end": end_date}
    )
    items = response.get("Items", [])
    while "LastEvaluatedKey" in response:
        response = fasting_table.scan(
            FilterExpression="#d BETWEEN :start AND :end",
            ExpressionAttributeNames={"#d": "date"},
            ExpressionAttributeValues={":start": start_date, ":end": end_date},
            ExclusiveStartKey=response["LastEvaluatedKey"]
        )
        items.extend(response.get("Items", []))

    # Fetch fasting overrides that exist.
    overrides_table = dynamodb.Table(OVERRIDES_TABLE)  # type: ignore

    ov_response = overrides_table.scan(
        FilterExpression="#d BETWEEN :start AND :end",
        ExpressionAttributeNames={"#d": "date"},
        ExpressionAttributeValues={":start": start_date, ":end": end_date}
    )
    overrides = {item["date"]: item for item in ov_response.get("Items", [])}
    while "LastEvaluatedKey" in ov_response:
        ov_response = overrides_table.scan(
            FilterExpression="#d BETWEEN :start AND :end",
            ExpressionAttributeNames={"#d": "date"},
            ExpressionAttributeValues={":start": start_date, ":end": end_date},
            ExclusiveStartKey=ov_response["LastEvaluatedKey"]
        )
        overrides.update(
            {item["date"]: item for item in ov_response.get("Items", [])})

    # Merge overrides into fasting records
    fasting_by_date = {item["date"]: item for item in items}

    for override_date, override in overrides.items():
        if override_date in fasting_by_date:
            # Existing record — apply override
            if override["override_type"] == "skipped":
                fasting_by_date[override_date]["is_fasting"] = False
                fasting_by_date[override_date]["fast_type"] = None
                fasting_by_date[override_date]["override"] = "skipped"
            elif override["override_type"] == "extra":
                fasting_by_date[override_date]["is_fasting"] = True
                fasting_by_date[override_date]["override"] = "extra"
        elif override["override_type"] == "extra":
            # New record — extra fast on non-scheduled day
            fasting_by_date[override_date] = {
                "date":       override_date,
                "is_fasting": True,
                "fast_type":  "extra",
                "override":   "extra",
            }

    result = sorted(fasting_by_date.values(), key=lambda x: x["date"])

    return json_response(event, {
        "count":      len(result),
        "start_date": start_date,
        "end_date":   end_date,
        "data":       result,
    })
