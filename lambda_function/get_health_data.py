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

HEALTH_TABLE = os.environ.get("HEALTH_TABLE", "health-snapshots")
HEADERS = {
    "Content-Type":                "application/json",
    "Access-Control-Allow-Origin": "*",  # CORS — required for React
}


@lru_cache
def get_dynamodb():
    """Shared by every call: each new resource opens its own connection."""
    return boto3.resource("dynamodb")


def get_local_today() -> date:
    """Today in Mountain Time; Lambda's clock is UTC, a day ahead after 5-6pm."""
    return datetime.now(ZoneInfo("America/Edmonton")).date()


def decimal_to_float(obj: object) -> float:
    """Convert DynamoDB Decimal types to float for JSON serialization."""
    if isinstance(obj, Decimal):
        return float(obj)
    raise TypeError(f"Object of type {type(obj)} is not JSON serializable")


def get_date_range(days: int) -> tuple[str, str]:
    """Returns start and end date strings for a given number of days back."""
    end = get_local_today()
    start = end - timedelta(days=days)
    return str(start), str(end)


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
    Fetches health snapshots from DynamoDB for a given date range.

    Query parameters:
        days (int): Number of days back to fetch. Default 90.
        metric (str): Optional — filter to a specific metric.
    """

    # Parse query parameters
    params = event.get("queryStringParameters") or {}
    try:
        days = int(params.get("days", 90))
    except ValueError:
        days = -1
    if not 0 <= days <= 3650:
        return {"statusCode": 400, "headers": HEADERS,
                "body": json.dumps({"error": "days must be an integer 0-3650"})}
    metric = params.get("metric")

    start_date, end_date = get_date_range(days)

    # Query DynamoDB
    table = get_dynamodb().Table(HEALTH_TABLE)  # type: ignore

    # Scan with date filter
    response = table.scan(
        FilterExpression="#d BETWEEN :start AND :end",
        ExpressionAttributeNames={"#d": "date"},
        ExpressionAttributeValues={
            ":start": start_date,
            ":end":   end_date,
        }
    )

    items = response.get("Items", [])

    # Handle pagination
    while "LastEvaluatedKey" in response:
        response = table.scan(
            FilterExpression="#d BETWEEN :start AND :end",
            ExpressionAttributeNames={"#d": "date"},
            ExpressionAttributeValues={
                ":start": start_date,
                ":end":   end_date,
            },
            ExclusiveStartKey=response["LastEvaluatedKey"]
        )
        items.extend(response.get("Items", []))

    # Optional metric filter
    if metric:
        items = [item for item in items if item.get("metric") == metric]

    # Sort by date then metric
    items.sort(key=lambda x: (x.get("date", ""), x.get("metric", "")))

    return json_response(event, {
        "count": len(items),
        "start_date": start_date,
        "end_date":   end_date,
        "data": items,
    })
