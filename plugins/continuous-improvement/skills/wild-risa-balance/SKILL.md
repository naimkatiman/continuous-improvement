---
name: wild-risa-balance
tier: "2"
description: When a user needs a short list of what to do next, frame the choice around their goal. Give three concise options, recommend one and explain why. Use for a recommendation when different directions change the outcome, or on request to brainstorm options including risky ideas and bold bets apart from safe recommendations. Routine work continues. Use the WILD/RISA format only for an explicitly requested broad portfolio. Guidance for Law 2 (Plan Is Sacred).
origin: continuous-improvement
user-invocable: false
---

# WILD / RISA Balance

## When to use this skill

Continue routine, reversible work within the agreed goal. Choose tools, run checks and fix ordinary implementation errors yourself. If a remaining choice would change the outcome, scope, cost or risk in a way the user cares about, bring that choice to them.

Offer three concise, viable options. For each, say what would change. Mark exactly one option “recommended” and give one sentence explaining why it best fits the user's goal or constraints. Wait for their selection and carry out only the selected direction. Never invent a third option when fewer are viable. Ask directly for a missing fact or required permission, and finish without another menu when the goal is met.

For example, a team needs weekly reports and has two days to launch:

1. **Download a CSV (recommended).** It gives users the report by Friday using the export they already know.
2. Email it weekly. Users get it automatically, but the team must build delivery and retries.
3. Show it in the app. Users can explore the data, but the first release takes longer.

If the user chooses “2”, implement the emailed report and verify delivery. The CSV and dashboard stay outside the approved work.

## Optional portfolio brainstorming

Use the broader format below when the user explicitly asks for a broad WILD/RISA portfolio, such as a roadmap that separates risky moonshots from safe ideas. A request for an ordinary choice uses the three-option flow above.

## The Two Modes

### RISA (Execution)

- **R**ealistic — fits the constraints in front of you
- **I**mportant — moves a stated goal, not a vanity metric
- **S**pecific — names files, commands, or owners
- **A**greeable — the operator can approve it without a meeting

If you only stay in RISA, you ship safe, average results.

### WILD (Creation)

- **W**ild — breaks the default frame
- **I**maginative — invents an option that did not exist a minute ago
- **L**imitless — ignores current budget, headcount, or stack
- **D**isruptive — replaces a workflow rather than tuning it

If you only stay in WILD, you generate cool ideas that never ship.

## The Trap

RISA alone produces a backlog of incremental fixes that never compound. WILD alone produces a graveyard of demos that never reach production. The bigger failure is unconscious switching: drifting into WILD during execution, or drifting into RISA during brainstorming, without naming the switch. Name the mode you are in before you write the next line.

## Switching Deliberately

| Phase                   | Mode  | Why                                                |
|-------------------------|-------|----------------------------------------------------|
| Brainstorm              | WILD  | Quantity and range beat early filtering            |
| Roadmap framing         | WILD  | Frame the bigger bet before scoping it down        |
| Per-item recommendation | Mixed | Top items can be WILD, baseline items must be RISA |
| Per-item execution      | RISA  | One thing, verified, shipped                       |
| Verification            | RISA  | Reality check, no new invention                    |
| Reflection              | WILD  | Counterfactuals, "what would have been bolder"     |

WILD owns generation phases. RISA owns execution phases. The switch is intentional, not accidental.

## How to Apply in a Recommendation List

For an explicitly requested broad portfolio:

1. **WILD pilots: exactly 2** bold bets for the user to explore.
2. **RISA baseline: at least 5** practical ideas tied to the stated goal.
3. Within each block, rank descending by impact.
4. Number the ideas continuously across both blocks so the user can select one by number. If a selection could refer to more than one idea, clarify which one. Never auto-trigger the execution arm, `proceed-with-the-recommendation`. Run only the actions the user selects or the additive plan they explicitly approve.

Historical format: **2 WILD + 5 RISA = 7 items minimum.** If the goal supports fewer real ideas, give those and explain the limit. Never expand the project to meet a count. Match the requested level of detail. For a short decision, use the default flow.

## Integration with the 7 Laws

| Mode | Reinforces                                              | Tempered by              |
|------|---------------------------------------------------------|--------------------------|
| RISA | Law 2 (Plan), Law 3 (One Thing), Law 4 (Verify)         | Law 6 (Iterate One Thing) |
| WILD | Law 1 (Research — broader exploration), Law 5 (Reflect) | Law 6 (Iterate One Thing) |

Both modes pass through Law 6 before execution. WILD without Law 6 is a wishlist. RISA without Law 6 ships safe fixes while the real bottleneck waits.

## Example

When the user explicitly asks for a broad portfolio of improvements, the result can look like this:

```
Recommendations (descending impact within each block)

WILD pilots (2 of 2)
1. Replace the current review workflow with a single adversarial pair.
2. Drop the staging environment in favor of feature-flagged production.

RISA baseline — candidates for the roadmap (5 of ≥5)
3. Add the missing test for the failure path noted in verification.
4. Rename the ambiguous flag to match its actual behavior.
5. Backfill the type on the public export that currently widens to `any`.
6. Add the retry limit the queue worker is missing, so a poisoned job stops looping.
7. Update the README install section to use the renamed flag.
```

Total: 7 items (2 WILD + 5 RISA). This example illustrates the requested portfolio.

## Related

This skill works without any of these. Each line says what to do when the skill it names is not installed.

- `continuous-improvement` — the 7 Laws card (core skill)
- `proceed-with-the-recommendation` is the execution arm. After a selection, carry out only that direction. After explicit approval of an additive checklist, complete and check the approved items in order.
- `superpowers:brainstorming` — upstream WILD generator, from an optional companion plugin. Without it: write the two WILD items yourself from the four WILD tests above.
- `verification-loop` — downstream RISA verifier. Without it: run the project's own build and tests and quote the result before calling an item done.
