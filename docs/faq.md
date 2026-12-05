# FAQ

Short answers. Each one ends with a link to the page that has the detail.

## What is continuous-improvement?

It is two pillars for coding agents, ambition and discipline. You tell your coding agent what you want to improve, it works toward that outcome, and it shows you what happened when it checked the result.

See [continuous-improvement.dev](https://continuous-improvement.dev/).

## Which coding agents does it work with?

The guard blocks a destructive command in 16 coding agents, each on the condition its row in the tier table states. Zed and Aider have no hook this package can use, so nothing is blocked there and they get the rules file.

See [Agent support](AGENT-SUPPORT.md).

## What does it stop an agent from doing?

By default it refuses destructive commands, such as `rm -rf`, `git reset --hard` and force pushes, and a blind edit, which is an edit of an existing file the session has not read. Other rules, such as a push to `main`, are logged only until you set their switch.

See [What it refuses](discipline.md#what-it-refuses).

## Is it a sandbox?

No. The guard recognizes particular tool and shell operations, and a program can open files internally.

See [What you do not control with it](discipline.md#what-you-do-not-control-with-it).

## Do I need to be a developer to install it?

The install guide is written for a person who uses Claude Code and is not a developer. It is Node.js and two commands typed into Claude Code.

See [the install guide](start.md).

## Does it send my code anywhere?

The hooks run on your machine as Node processes that make no model call and no network call. The log is one redacted row per tool call that runs, kept per repository on your own disk.

See [What it logs](discipline.md#what-it-logs) and [Where it runs](discipline.md#where-it-runs).

## What does it cost?

The licence is MIT. On Claude Code the cost is process starts and context: each hook registration is one Node process, and the plugin adds the names of its skills and commands to the listing Claude Code carries on every turn.

See [What it costs on Claude Code](claude-code.md#what-it-costs-on-claude-code).

## How do I know it is working?

On Claude Code, ask Claude to run `git status`, then type `/verify-install`: a wired install ends with a line that starts with `✓ wired`. On any agent, ask it to run `git rev-parse @{u}` through its shell tool, and it worked when the guard replies with a reason starting with `Unquoted git ref @{u}`.

See [How to tell it worked](start.md#how-to-tell-it-worked).

## How do I turn it off?

On Claude Code, `claude plugin disable continuous-improvement@continuous-improvement` switches the whole plugin off without removing it. On any other agent, `npx continuous-improvement install --uninstall --target <agent>` in the same project removes what `--hooks` recorded.

See [How to turn it off](start.md#how-to-turn-it-off).

## How is it different from Claude Code's own hooks and permissions?

Claude Code's hooks are the enforcement mechanism, and its permission deny rules are rules you write. The plugin is policy content for that mechanism: everything it enforces is a hook you could write yourself, and its destructive-command deny overlaps the auto-mode classifier, which already blocks several of the same git commands.

See [What Claude Code already does](claude-code.md#what-claude-code-already-does).
