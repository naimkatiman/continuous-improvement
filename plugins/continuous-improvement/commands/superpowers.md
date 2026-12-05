---
name: superpowers
description: "Pick the skill that fits the task from a routing table that covers this plugin and four optional companion plugins (Obra superpowers, addy-agent-skills, ruflo-swarm, oh-my-claudecode). It names the route and does none of the work. Law activator for the 7 Laws: guidance only."
---

# /superpowers

`/superpowers` is a routing table, not a skill that does work. The agent reads it to pick the skill that fits the task, so it has a route to look up instead of improvising one. Nothing here activates by itself, and no hook checks that a stage was done.

The 7 Laws say *what* to do. `/superpowers` names *which skill* covers it for this task, across this plugin and four optional companion plugins installed from this marketplace.

## Routing surface (four sources)

| Source | Where it lives | Examples of what it routes to |
|---|---|---|
| `continuous-improvement` (this plugin) | bundled — always present | `gateguard` (Law 1), `tdd-workflow` (Law 3+4), `verification-loop` (Law 4), `wild-risa-balance` (Law 2), `proceed-with-the-recommendation` (all 7) |
| `obra/superpowers` (Jesse Vincent) | vendored at `third-party/superpowers/`, pinned SHA `f2cbfbe` (v5.1.0) | `superpowers:brainstorming`, `:writing-plans`, `:executing-plans`, `:test-driven-development`, `:systematic-debugging`, `:requesting-code-review`, `:receiving-code-review`, `:verification-before-completion`, `:dispatching-parallel-agents`, `:using-git-worktrees`, `:finishing-a-development-branch`, `:subagent-driven-development`, `:writing-skills`, `:using-superpowers` |
| `addyosmani/agent-skills` | vendored at `third-party/addy-agent-skills/`, pinned SHA `742dca5` (v1.0.0) | `spec-driven-development`, `source-driven-development`, `context-engineering`, `idea-refine`, `incremental-implementation`, `code-review-and-quality`, `code-simplification`, `security-and-hardening`, `debugging-and-error-recovery`, `performance-optimization`, `api-and-interface-design`, `frontend-ui-engineering`, `browser-testing-with-devtools`, `ci-cd-and-automation`, `deprecation-and-migration`, `documentation-and-adrs`, `git-workflow-and-versioning`, `planning-and-task-breakdown`, `shipping-and-launch` |
| `ruflo-swarm` (ruvnet) | vendored at `third-party/ruflo-swarm/`, pinned SHA `addb5cd` (v0.2.0) | `swarm-init`, `monitor-stream`; `swarm_*` and `agent_*` MCP tools; `/swarm`, `/watch` |
| `oh-my-claudecode` (Yeachan-Heo) | vendored at `third-party/oh-my-claudecode/`, pinned SHA `4820f56` (v5.3.0) | 37 skills + 19 agents — `release`, `ultragoal`, `launch`, `team`, `trace`, `visual-verdict`, `debug`, `review`, `research`, `deep-interview`, `autopilot`, `autoresearch`, `ralph` |

PM coverage (product-management skills) lives **outside** this marketplace. If you need it, install [`phuryn/pm-skills`](https://github.com/phuryn/pm-skills) separately via Claude Code's host marketplace; the dispatcher names it as a routing target without pre-resolving the namespace. See [docs/THIRD_PARTY.md § Routing in /superpowers](../docs/THIRD_PARTY.md#routing-in-superpowers).

## Distinct variants — never collapse them

One routing target carries the same short name across sources. Treat the two as distinct; do not silently substitute one for the other.

| Short name | `obra/superpowers` (Obra) | `continuous-improvement` (CI fork) |
|---|---|---|
| `superpowers` (skill) | activator routing into Obra skills | `superpowers` skill in this plugin: the routing table the agent reads, with inline fallbacks for when no companion is installed |
If both Obra `superpowers` and continuous-improvement are loaded, you can call either explicitly: `superpowers:test-driven-development` (Obra) or `tdd-workflow` (CI). Same Law (3+4), different implementation depth.

## Choosing a workflow

Handle routine work independently and honor decisions the user already made or delegated. Follow the user's steering preference. With milestone steering, bring a choice to the user when a milestone needs their judgment. When you ask, offer three concise, viable options when available. If fewer are viable, use only those. Recommend one and explain why. Pause only the work that depends on that choice. Ask directly for an essential missing fact or required permission.

Use an installed skill when it fits the current stage and follow its invocation rules. Use parallel review for genuinely independent work, TDD for changed behavior and isolated checkouts when the project requires them. Respect branch protections and the user's merge or deployment scope. Distinguish the Obra companion from this plugin's dispatcher when both are installed.

## Routing rules (which source wins)

| User intent | Preferred routing target | Source |
|---|---|---|
| New feature, vague requirements | `superpowers:brainstorming` → `:writing-plans` | `obra/superpowers` |
| Fix this bug | `superpowers:systematic-debugging` → `tdd-workflow` (RED first) → `verification-loop` | Obra → CI → CI |
| Walk an agent's recommendation list | `proceed-with-the-recommendation` | CI |
| Write tests for new code | `tdd-workflow` (CI default) or `superpowers:test-driven-development` (Obra, deeper) | CI / Obra |
| Verify before reporting "done" | `verification-loop` | CI |
| Refactor, multi-file | `superpowers:using-git-worktrees` → `:writing-plans` → `tdd-workflow` → `:finishing-a-development-branch` | Obra → Obra → CI → Obra |
| Long autonomous PRD execution | `oh-my-claudecode:ralph` or `oh-my-claudecode:ultragoal`; with neither installed, the story loop in `proceed-with-the-recommendation`'s routing table | oh-my-claudecode / CI |
| Parallel sub-agent fan-out | `superpowers:dispatching-parallel-agents` or the `/swarm` command of `ruflo-swarm` | Obra / ruflo-swarm |
| Spec-first, contract-first feature | `spec-driven-development` | addy-agent-skills |
| Frontend / UI generation | `frontend-design` (external plugin) | external |
| Diff walk + severity tagging | `code-review` (external plugin) or `superpowers:requesting-code-review` | external / Obra |
| Library / framework docs lookup | `documentation-lookup` (Context7 MCP) | external |
| Compliance / security gate | `security-and-hardening` (addy) → `security-review` (host built-in) | addy → host |
| Release coordination across PRs | `/release-train` | CI |

## Missing-companion detection

A companion is installed when its skills appear in the agent's skill list under its prefix: `superpowers:`, `agent-skills:`, `ruflo-swarm:` or `oh-my-claudecode:`. When a route names a source that is not installed:

1. **Use the next skill in the row's chain,** or the matching inline section of the `superpowers` skill (Test-Driven Development, Brainstorming Protocol, Plan Format, Code Review Severity, Subagent Development, Git Worktrees). Say which one you used and which Law it covers.
2. **If the row has neither,** name the missing source (e.g. `obra/superpowers` not loaded), quote its install line from the marketplace already added in setup, e.g. `/plugin install superpowers@continuous-improvement`, and continue with available methods when they suffice. Ask about installation only when the missing capability is essential to the requested work.
3. **Do not report that a skill ran when it did not.**

This is guidance for the agent, with one exception in code: `hooks/companion-preference.mjs` refuses a bundled route, and only under the `strict-companions` setting described in the `superpowers` skill.

## Subcommands

### `/superpowers status`

Show which routing sources are loaded, which workflow stages are active for the current task, and which sources are **missing**:

```
=== Superpowers Status ===

Sources:
  [x] continuous-improvement       (bundled)
  [x] obra/superpowers              v5.1.0 (vendored)
  [ ] addyosmani/agent-skills       MISSING — /plugin install agent-skills@continuous-improvement
  [x] ruflo-swarm                   v0.2.0 (vendored)
  [ ] oh-my-claudecode              MISSING — /plugin install oh-my-claudecode@continuous-improvement

Active for current task:
  [x] brainstorming (trigger: user requested a design interview)
  [ ] using-git-worktrees (when the project needs isolation)
  [ ] writing-plans (waiting: worktree ready)
  [ ] test-driven-development (waiting: plan approved)
  [ ] requesting-code-review (waiting: implementation)
  [ ] finishing-a-development-branch (waiting: completion)
```

### `/superpowers enable <skill>`

Tell the agent to use one named skill for the rest of the session, when the route it picked from the table is not the one you want:

```
/superpowers enable test-driven-development
/superpowers enable superpowers:writing-plans   # namespaced form for Obra
```

### `/superpowers workflow <type>`

Follow a complete workflow preset:

| Preset | Skills used (in order) |
|---|---|
| `new-feature` | `superpowers:brainstorming` → `:using-git-worktrees` → `:writing-plans` → `tdd-workflow` → `verification-loop` → `:requesting-code-review` → `:finishing-a-development-branch` |
| `bug-fix` | `superpowers:systematic-debugging` → `tdd-workflow` (regression test first) → `verification-loop` → `:requesting-code-review` |
| `refactor` | `superpowers:using-git-worktrees` → `:writing-plans` → `tdd-workflow` → `:requesting-code-review` → `:finishing-a-development-branch` |
| `review` | `superpowers:requesting-code-review` → `:receiving-code-review` |
| `release` | `/release-train` → `verification-loop` → `superpowers:finishing-a-development-branch` |

Example:
```
/superpowers workflow new-feature
```

## Verification protocol (Law 4)

Verify each stage before reporting it complete. Do not move to the next stage until the current one shows:

1. Code runs without errors
2. Output matches expected result
3. Actual result checked — not assumed
4. Build passes
5. Change explainable in one sentence

This is the Law 4 list from the core `continuous-improvement` skill. The `verification-loop` skill has the agent run the project's own build, typecheck, lint and test commands for it. Check after every workflow stage, not just at the end. Nothing stops the next stage for you: the check is the agent's to run.

## Integration

`/superpowers` pairs with:

- **`/seven-laws`**: use it when the user requests reflection. After a correction, a dropped approach or the same check failing twice during work, follow the core skill's reflection steps (Laws 5 and 7).
- **`/proceed-with-the-recommendation`**: carries out the selected alternative or an explicitly approved checklist.
## Example session

```
User: "Build a checkout flow"

[/superpowers status] →
  Sources: continuous-improvement [x], obra/superpowers [x], others [ ]
  Routing intent: new-feature

[brainstorming, from obra/superpowers]
AI: "Clarifying questions: 1) Payment provider? 2) Guest checkout?"

User: "Stripe, yes guest checkout"

[using-git-worktrees, from obra/superpowers]
AI: "Created worktree at ../checkout-feature"

[writing-plans, from obra/superpowers]
AI: "I’ll implement the agreed guest checkout, then run the cart and payment tests."

[tdd-workflow, from continuous-improvement]
AI: "Task 1 RED: write failing test for cart validation..."
AI: "Task 1 GREEN: minimal handler. Verifying with `npm test cart.test.ts`..."
AI: "Task 1 REFACTOR: extract validator, tests still green. Committing."

[verification-loop, from continuous-improvement]
AI: "Build [x] Types [x] Lint [x] Tests 42/42 [x] Security scan clean [x]"

[finishing-a-development-branch, from obra/superpowers]
AI: "I recommend a PR so the team can review checkout. We can also merge it now or keep it on this branch."
```
