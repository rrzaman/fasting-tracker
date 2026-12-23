from __future__ import annotations

import os
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta

import pandas as pd

# Determining data pathway and target metrics for analysis
EXPORT_PATH = os.path.join("data", "export.xml")

# Selected metrics for analysis, edit later as needed.
METRICS = {
    "HKQuantityTypeIdentifierRestingHeartRate": "resting_heart_rate",
    "HKQuantityTypeIdentifierStepCount": "steps",
    "HKQuantityTypeIdentifierActiveEnergyBurned": "active_calories",
}

# Sleep handled separately by Apple Health.
SLEEP_TYPES = {
    "HKCategoryValueSleepAnalysisAsleepREM":   "sleep_rem",
    "HKCategoryValueSleepAnalysisAsleepCore":  "sleep_core",
    "HKCategoryValueSleepAnalysisAsleepDeep":  "sleep_deep",
    # Sleep the Watch recorded but couldn't stage. It never overlaps the stages above.
    "HKCategoryValueSleepAnalysisAsleepUnspecified": "sleep_unspecified",
}


def parse_health_export(filepath: str) -> pd.DataFrame:
    """Parses the Apple Health export XML file and extracts relevant records based on specified metrics into a DataFrame.

    Args:
        filepath: Path to the Apple Health export XML file.

    Returns:
        pandas.DataFrame: a Dataframe containing the following columns:
            - date: The date of the record
            - metric: The type of health metric
            - value: The value of the metric
            - unit: The unit of the metric (if applicable)
            - source: The device or app that wrote the record (e.g. "Watch")

    """

    print(f"Parsing {filepath} ...")

    records: list[dict[str, str | float | None]] = []

    SLEEP_RECORD_TYPE = "HKCategoryTypeIdentifierSleepAnalysis"

    # Streams the file: exports grow past 1 GB, too big to load whole.
    context = ET.iterparse(filepath, events=("start", "end"))
    _, root = next(context)
    for event, record in context:
        if event != "end" or record.tag != "Record":
            continue
        record_type = record.attrib.get("type")
        source = record.attrib.get("sourceName", "")

        if record_type in METRICS:
            metric_name = METRICS[record_type]
            # Splices data to get entire day. Return to this later for hourly analysis
            start_date = record.attrib.get("startDate", "")[:10]
            value = record.attrib.get("value")
            unit = record.attrib.get("unit", "")

            records.append(
                {
                    "date": start_date,
                    "metric": metric_name,
                    "value": value,
                    "unit": unit,
                    "source": source,
                }
            )

        # Sleep records
        elif record_type == SLEEP_RECORD_TYPE:
            sleep_value = record.attrib.get("value", "")
            if sleep_value not in SLEEP_TYPES:
                continue  # skip InBed and other stages

            start_str = record.attrib.get("startDate", "")
            end_str = record.attrib.get("endDate", "")
            if not start_str or not end_str:
                continue

            # Parse full datetime to calculate duration
            fmt = "%Y-%m-%d %H:%M:%S %z"
            try:
                start_dt = datetime.strptime(start_str, fmt)
                end_dt = datetime.strptime(end_str, fmt)
                hours = round((end_dt - start_dt).total_seconds() / 3600, 2)
            except ValueError:
                continue

            # File the night under the wake-up day, so one night is not split at midnight.
            # shortcut: naps after noon count toward the next day; fine for night-sleep trends.
            date_str = (start_dt + timedelta(hours=12)).date().isoformat()
            records.append({
                "date":   date_str,
                "metric": "sleep",
                "value":  hours,
                "unit":   "hr",
                "source": source,
            })

        root.clear()  # drop parsed records so memory stays flat

    # Convert record list into DataFrame
    df = pd.DataFrame(records)
    metric_nunique = df["metric"].nunique() if not df.empty else 0
    print(
        f"Found {len(df)} records across {metric_nunique} metric types.")
    return df


def summarize_by_day(df: pd.DataFrame) -> pd.DataFrame:
    """
    Aggregates raw health data to one row per (date, metric) pair.

    Heart rate is averaged across the day. All other metrics are summed per
    source, then the largest source total is kept: iPhone and Watch both log
    steps, and adding them double-counts.

    Args:
        df: Raw DataFrame from parse_health_export()
    Returns:
        pandas.DataFrame: Aggregated DataFrame containing:
            - date
            - metric
            - value
    """

    numeric_df = df.copy()
    numeric_df["value"] = pd.to_numeric(numeric_df["value"], errors="coerce")

    # Sum within each source, then keep the biggest source per day.
    # shortcut: a day where steps were split between phone-only and watch time
    # undercounts slightly; upgrade by switching to Apple's own daily totals.
    summary = (
        numeric_df
        .groupby(["date", "metric", "source"])["value"]
        .sum()
        .groupby(["date", "metric"])
        .max()
        .reset_index()
    )

    # Override operation for heart rate to be mean
    hr_mask = numeric_df["metric"] == "resting_heart_rate"
    hr_summary = (
        numeric_df[hr_mask]
        .groupby(["date", "metric"])["value"]
        .mean()
        .reset_index()
    )

    summary = summary[summary["metric"] != "resting_heart_rate"]
    summary = pd.concat([summary, hr_summary], ignore_index=True)
    summary = summary.sort_values(["date", "metric"]).reset_index(drop=True)

    return summary


if __name__ == "__main__":  # pragma: no cover
    raw_df = parse_health_export(EXPORT_PATH)
    if raw_df.empty:
        raise SystemExit(f"No health records found in {EXPORT_PATH}. Is it the right file?")
    day_df = summarize_by_day(raw_df)

    print("\nSample output (latest 10 rows):")
    print(day_df.tail(10).to_string(index=False))

    out_path = os.path.join("data", "health_summary.csv")
    day_df.to_csv(out_path, index=False)
    print(f"\nSaved to {out_path}")
