---
name: new-adr
description: Write a new Architecture Decision Record in adr/. Use only when the user asks to record or document a decision, not whenever a decision comes up.
argument-hint: <the decision>
---

Record this decision as an ADR: $ARGUMENTS

If that is empty, use the decision just made in the conversation. If there isn't a clear one, ask.

1. List `adr/`. The new number is the highest existing one plus 1.
2. Search `adr/` for the same topic. If an earlier ADR covers it, tell the user and pick one:
   - Small change to the same decision: add `## Amendment (YYYY-MM-DD)` to the end of that ADR (see 0021). No new file, so skip steps 4 and 5.
   - Decision reversed: write a new ADR that names the old one, and set the old Status to `Superseded by ADR-NNN`.
3. You need the reason for the decision and what was rejected. Take them from the conversation, code or git history. If they aren't there, ask. Never invent a reason, an alternative or a number.
4. Write `adr/NNNN-short-kebab-title.md` (four digits in the filename, three in the heading):

```markdown
# NNN - Title Case Decision

**Date:** YYYY-MM-DD

## Status

Accepted

## Context

The problem, and why any alternative was rejected.

## Decision

What is done now.

## Consequences

- Benefits, and at least one honest cost or limit
```

5. Update the ADR count. Find it with `grep -n "Architecture Decision Records" README.md ROADMAP.md`.

Style: 150-200 words in total. Short, plain sentences, "I/my" for personal choices. Match 0029 and 0030. Longer explanation goes in chat, not the file.

Don't commit. Finish by naming the files you changed.
