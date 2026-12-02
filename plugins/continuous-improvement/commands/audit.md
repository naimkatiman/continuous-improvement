---
name: audit
description: "Review a branch or PR before it merges, or audit a window of landed commits: pin the diff, account for every changed file, run one find pass per defect class, confirm each finding against the code, then report confirmed, dismissed and nothing-to-change with evidence. Reports only, unless you ask for fixes. Guidance for Law 4 (Verify Before Reporting)."
argument-hint: "[branch | PR number | commit range]"
summary: >-
  Review a branch or PR before merge, or audit landed commits
group: git
---

# /audit: Review a Change and Prove Every Finding

Runs the `audit` skill. Green CI on a change is a claim. This command has the agent check that claim against the code and show what it read.

## Usage

```
/audit                    review the current branch against the default branch
/audit feature/login      review that branch before it merges
/audit 42                 review pull request 42
/audit v1.4.0..HEAD       audit the commits since that tag
/audit HEAD~10..HEAD      audit the last ten commits
```

A branch, a PR number or no argument selects review mode. A commit range selects audit mode. Both end in a report and change no files. To get fixes, ask for them in words ("audit HEAD~10..HEAD and fix what you confirm"). They go on a new branch, one concern per commit.

## The steps

```
1. Scope    pin base, head and merge-base; list the commits and the changed files; stop on a bad ref or an empty diff
2. Ledger   every changed file is marked full, part (with the reason), not read (with the reason) or generated (from what)
3. Find     eight passes, one concern each: correctness, error paths, security and trust boundaries, data and
            migrations, concurrency and repeats, contracts, tests and gates, surface coverage
4. Confirm  re-read the cited lines; say in one sentence why the defect is real, or dismiss it; mark pre-existing ones
5. Report   severity, file:line, claim, evidence, smallest fix; then dismissed, then nothing to change
```

## What the report holds

- A header with the base, the head SHA and the merge-base, so the review is tied to one commit.
- A coverage row for every changed file and a line for every pass. A missing row or line means that part was not done.
- Candidates the agent could not prove, listed as dismissed with the reason. No confirmed findings is a valid result.
- Defects that were already on the base branch, listed apart from the ones this change adds.

## Related

- **`audit`** skill: the full procedure, the checklist for each pass and the done check.
- **`simplicity-review`**: asks whether a change is over-built. `/audit` asks whether it is wrong.
- **`reconcile`**: the branch-to-PR path when you asked for fixes and want them pushed. Without it, push the fix branch and open the PR yourself.
