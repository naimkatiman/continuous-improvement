# Launch copy for rung 3 (adoption)

- Date: 2026-12-03
- Status: copy drafted in [assets/marketing/launch-2026-12.md](../../assets/marketing/launch-2026-12.md). Not posted. The owner posts it and picks the channel.
- Why: decision 7 of [2026-11-30-gauntlet-reference-bar.md](2026-11-30-gauntlet-reference-bar.md). The blind-reviewer score has been flat at 16 of 18 since round 2, and what the owner asked for is the level of repositories people already use, which is adoption.

## Baseline and target

| Measure | Baseline, 2026-12-03 | Target | How to read it |
|---|---|---|---|
| npm downloads in a week | 266 (week to 2026-12-01) | 600 or more in each of two weeks, within six weeks of the first post | `https://api.npmjs.org/downloads/point/last-week/continuous-improvement` |
| npm downloads in 30 days | 736 (to 2026-12-01) | Reported, no target | The same address with `last-month` |
| GitHub stars | 11 | 50 | `gh api repos/naimkatiman/continuous-improvement --jq .stargazers_count` |
| GitHub forks | 6 | Reported, no target | The same call with `.forks_count` |

Downloads count installs by people and by machines (CI, mirrors), so a move in downloads alone is weak. Stars move only when a person acts. Plugin installs through the Claude Code marketplace are not counted anywhere this project can read.

The result goes into the gauntlet plan's ledger on the date six weeks after the first post, met or not.

## What the copy is

Two pieces in one file:

- A thread of six posts, each under 280 characters.
- A Show HN title (under 80 characters) and text.

Both follow the order of the README's first screen, the one blind reviewers picked 3 of 3 in scenario S1: what it is and who it is for, the refusal, the brief, the limits, the install lines.

## Where each claim comes from

Every claim in the copy is on the README's first screen at v3.28.0 or in a file that screen links. Nothing else is claimed.

| Claim in the copy | Source |
|---|---|
| Skills and local hooks, for Claude Code, Codex CLI, Cursor and 13 more | README, opening paragraph |
| A destructive command is refused before it runs, and a retry is refused again | README, quick start step 2 |
| The reason the model receives (list what it deletes, a one-line rollback, quote the instruction) | README, quick start step 2, captured in `demo/captures/demos.json` |
| An edit of an existing file the session has not read is refused | README, pillar table |
| Node scripts on your machine, no model calls, no network calls | README, pillar table |
| Each call that runs is logged on your disk | README, pillar table |
| Stricter rules ship switched off | README, pillar table |
| One command turns the hooks off | README, the line after the quick start |
| `be-ambitious` tells the agent to set a numeric target and an outside check | README, quick start step 3 |
| 14 of 20 opening messages with the skill, 1 of 20 without | README, "What it does not do", from `evals/be-ambitious/` |
| It measures the brief, not whether the work came out better | The same line |
| The hook matches command text against a fixed rule list and is not a sandbox | The same line |
| Only the Claude Code setup is checked against captured runs | README, "Works with these agents" |
| The install lines | README, quick start step 1 |

## What the copy leaves out, on purpose

- Any number of users, any testimonial, any comparison with a named project.
- "Self-improving", "learns automatically" and the like. The README says nothing saves, applies or fades a lesson for you.
- The 16-agent count as a headline. Fifteen of those rows are not checked against captured runs.
- The old thread draft, [assets/marketing/x-thread.md](../../assets/marketing/x-thread.md). Its own header says it is out of date.

## Checks

| Check | How |
|---|---|
| Each post is under 280 characters and the title under 80 | Counted by a script before the pull request: posts 240, 264, 262, 236, 231 and 268 characters, title 76 |
| No claim without a source | The table above, read against the README at the commit of this pull request |
| The README stays the authority | The copy's first paragraph says so, and `assets/marketing/README.md` lists the file |
| `npm run verify:all` | exit 0 |

## What is left for the owner

- Read the copy and change the voice where it is not yours. It is written in the first person.
- Pick the channel and the day, and post.
- Say when it is posted, so the six-week window has a start date.
