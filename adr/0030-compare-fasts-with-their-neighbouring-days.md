# 030 - Compare Each Fast with its Neighbouring Days

**Date:** 2026-12-13

## Status

Accepted

## Context

Health insights compared all fasting days against all non-fasting days. My schedule changes between terms and weeks, so any difference in routine between the two groups showed up as a "fasting effect". Grouping by weekday was rejected because my week has no fixed pattern.

## Decision

Compare each fast with the non-fasting days within 3 days of it. A fast needs at least 2 such days, otherwise it is skipped. The insight panel reports the average difference over the selected window, with a paired t-test, and a monthly chart of that difference with standard-error whiskers. Ramadan has no non-fasting neighbours, so each Ramadan is compared with the 30 days on either side instead.

## Consequences

- Schedule changes affect a fast and its neighbours equally, so they cancel out
- Monthly bars show whether the effect is consistent or changing over time
- Fewer days are used: clustered fasts with too few neighbours are skipped
- Single months are too small for significance tests, so they show no p-value
- Replaces the pooled comparison and the sleep-adjusted partial correlation
