# 027 - Keep the Reminder Lambda pandas-free, with Pinned Dependencies

**Date:** 2026-12-13

## Status

Accepted

## Context

The reminder Lambda bundled pandas so it could extend the fasting calendar. pandas and numpy made the package 145 MB and needed Linux-specific builds. `deploy-lambda.sh` hid failed Linux installs behind a fallback that would ship Windows builds, and pandas 3 no longer publishes the `manylinux2014` builds the script asked for. Dependencies were unpinned, so each deploy shipped whatever versions were newest that day.

## Decision

The calendar builder and DynamoDB uploader use plain dicts. pandas is only used by the local CSV scripts. The reminder bundles only `requests`, from Linux builds, and the deploy stops if those cannot be installed. `requirements.txt` pins exact versions.

## Consequences

- Reminder package dropped from 145 MB to 3.8 MB
- A failed install stops the deploy instead of shipping a broken package
- CI, local runs and deploys use the same tested versions
- Upgrading means bumping a pin and re-running `./check.sh`
- Code imported by the reminder must never import pandas at module level
