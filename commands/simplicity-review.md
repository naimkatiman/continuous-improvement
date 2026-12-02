---
name: simplicity-review
description: Find code that is more complicated than the job needs. Review mode reports TRIM findings or GO and edits nothing. Apply mode simplifies one change at a time, rerunning the existing tests unmodified after each change and undoing any change that fails. Guidance for Law 4 (Verify Before Reporting).
argument-hint: "[review | apply] [commit range or file list]"
summary: >-
  Find over-built code: review mode reports, apply mode trims
group: git
---

# /simplicity-review: Make Working Code Smaller Without Changing What It Does

Passing tests show the code is correct, not that it is the least code that would be correct. This command runs the `simplicity-review` skill, which holds the full steps. If the skill is not installed, the summary below is enough to do the job.

## Modes

- `/simplicity-review` or `/simplicity-review review`: report findings and a `GO` or `TRIM` verdict. Edits nothing.
- `/simplicity-review apply`: make the simplifications, with the tests as the judge.

Asking in words works too: "is this over-built?" runs review, "simplify this" runs apply. Scope is the files or commit range you pass, otherwise the uncommitted diff against `HEAD`, otherwise the branch's commits against its base.

## What it does

1. **Baseline** (apply mode). Runs the project's tests before any edit and records the result. Red baseline: stops and reports. No test exercises the code: stays in review mode, or first writes tests that pin today's behaviour.
2. **Read.** The whole function around each changed block, its callers, its tests, and whatever it proposes to reuse. The report lists what was read.
3. **Ladder.** For each block, stops at the first rung that holds:

```
1. Does this need to exist?   -> skip it (YAGNI)
2. Already in this codebase?  -> reuse it
3. Stdlib does it?            -> use it
4. Native platform feature?   -> use it
5. Installed dependency?      -> use it
6. One line?                  -> one line
7. Only then:                    the minimum that works
```

4. **Apply** (apply mode). One finding at a time. Reruns the baseline commands after each. A new failure means that one change is undone and recorded with the failing test's name.
5. **Report.** Scope, baseline, what was read, each finding with `file:line`, the simpler path and its status (`proposed`, `applied`, `reverted` or `left`), and the before and after measure.

## What it will not do

- Edit, skip or delete a test, snapshot or fixture to get back to green.
- Flag input validation, error handling that protects data, security controls or accessibility.
- Change error messages or types, side effects, logging, public signatures, or performance a caller relies on. A finding that would is reported as `left`.
- Declare `GO` without the list of what was read and the rung each block reached.
- Touch files outside the scope, or commit unless you asked.

These are instructions the agent follows. No hook checks them: the test runs in the report are the evidence.

## Pairs with

- **`simplicity-review`** skill: the steps this command runs.
- **`verification-loop`**: finds the project's test, typecheck and build commands for the baseline. Not installed: the agent reads `package.json` scripts, the Makefile or the CI config.
- **`production-readiness-review`**: uses this skill in review mode as one of its five reviewers.
