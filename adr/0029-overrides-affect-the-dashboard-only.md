# 029 - Overrides Affect the Dashboard Only

**Date:** 2026-12-13

## Status

Accepted

## Context

Overrides record when I skipped a scheduled fast or fasted on an extra day. The reminder Lambda had the overrides table configured but never read it, so it was unclear whether a skip should also stop that day's SMS reminder. The reminders also go to family members who keep their own schedules.

## Decision

Overrides only change my dashboard and health analysis. Family reminders always follow the fasting calendar. The reminder Lambda no longer has the overrides table in its configuration.

## Consequences

- Logging a skip never silences anyone else's reminder
- The health analysis depends on skips being logged; an unlogged skip counts as a fast
- Per-person reminder preferences would need a new design if ever wanted
