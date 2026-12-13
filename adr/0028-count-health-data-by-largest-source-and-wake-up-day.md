# 028 - Count Health Data by Largest Source and Wake-up Day

**Date:** 2026-12-13

## Status

Accepted

## Context

The Apple Health export contains every record from every device. iPhone and Apple Watch both record steps, so adding all records together counted steps roughly twice. Sleep stages were filed under the date each one started, which split a single night across two days at midnight.

## Decision

For summed metrics (steps, active calories, sleep), total each source separately per day and keep the largest source. Resting heart rate is still averaged across sources. Each sleep stage is filed under the day you wake up, by shifting its start time forward 12 hours.

## Consequences

- Step and sleep totals match what the Health app shows much more closely
- "Sleep on a fasting day" is the night that includes suhoor
- A day where steps were split between phone-only and watch time is slightly undercounted
- Afternoon naps count toward the next day
- Existing DynamoDB rows stay wrong until a fresh export is re-uploaded
