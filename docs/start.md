# Install continuous-improvement from inside Claude Code

This page is for a person who uses Claude Code and is not a developer. The install is Node.js and two commands typed into Claude Code.

## What it does

- It stops the agent from deleting your work: destructive commands such as `rm -rf`, `git reset --hard` and a force push are refused before they run ([what it refuses](discipline.md#what-it-refuses)).
- It keeps a record of what the agent did: one redacted row per tool call that runs, on your own disk ([what it logs](discipline.md#what-it-logs)).
- It reminds the agent to check its own change: the agent is given the written rule that done means the code ran and the result was checked ([the loop](reference.md#the-loop)).

The refusals match recognized commands. It is not a sandbox ([what you do not control with it](discipline.md#what-you-do-not-control-with-it)).

## Step 1: install Node.js

Install Node.js 18 or newer from [nodejs.org](https://nodejs.org). The hooks are Node scripts and need nothing else. Without Node, no hook runs.

## Step 2: install the plugin

Inside Claude Code, type these two commands, one after the other:

```
/plugin marketplace add naimkatiman/continuous-improvement
/plugin install continuous-improvement@continuous-improvement
```

The second command does not install right away: Claude Code opens a panel that shows the plugin's details. Choose **Install for you (user scope)** there, which turns the plugin on in every project on this computer, and Claude Code installs it ([Install a plugin](https://code.claude.com/docs/en/plugins/install) in Claude Code's docs).

Then restart Claude Code once so the commands load.

## Step 3: set it up for your project

Open your project in Claude Code. The first time, Claude Code shows one line that says continuous-improvement is on and names the setup command. Type `/setup`, then or at any later time, and choose `/continuous-improvement:setup` in the list Claude Code shows.

Setup confirms that the safety checks are running, finds the check your project already defines, and asks one question. It saves a yes as a reminder the agent reads at the start of every session in that project. A reminder is not a lock. Running `/setup` again lets you switch it off. Setup was tried in Claude Code's terminal program. In the desktop app or the VS Code extension it may tell you that a reminder cannot be kept in this folder. The safety checks do not depend on the reminder.

If you do not see that line, type `/setup` anyway. It tells you when the safety checks are not running, and the usual cause is that Node.js is missing.

## How to tell it worked

Ask Claude to run git status, then type /verify-install. It worked when the reply's last line starts with ✓ wired. A line that starts with ✗ names what to fix.

The `git status` step gives the log a row for `/verify-install` to find. A wired install ends with this line:

```
✓ wired — commands, gateguard, observe all confirmed.
```

The symptoms and their fixes are in the table under [Troubleshooting install](claude-code.md#troubleshooting-install).

## How to turn it off

In a terminal, run:

```
claude plugin disable continuous-improvement@continuous-improvement
```

That switches the whole plugin off without removing it. `claude plugin enable continuous-improvement@continuous-improvement` turns it back on.

Inside Claude Code, use Claude Code's own plugin menu: type `/plugin`, then open the Installed tab, then continuous-improvement, then choose Disable plugin. Claude Code's docs describe that menu under [Manage installed plugins](https://code.claude.com/docs/en/plugins/install).

Removing the plugin is under [Two install paths](claude-code.md#two-install-paths).

## Cursor, Codex and other agents

To try one task without an install, [enter your own goal](https://continuous-improvement.dev/#setup) and copy the resulting request into your usual agent. The install commands for each agent are in the [Quickstart](../QUICKSTART.md).
