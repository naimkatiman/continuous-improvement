# A `/setup` command a non-developer can finish

Status: Built, not merged · Date: 2026-12-05

Owner's ask, 2026-12-05: "make the onboarding very easy for non developers ... easy as installing the github repo and then it auto enable, the setup is based on the user repo/context ... ask the user questions". This file describes work that is already built, on the branch `feat/setup-command-plugin`, one commit on top of the two search pull requests ([2026-12-05-search-visibility.md](2026-12-05-search-visibility.md)), which sit on `main`, one commit after release 3.32.2. Every path named below as built exists on that branch.

## Terms

- **The owner** owns the repository. **The lead** is the agent session carrying out this plan. **The user** installs the plugin. **The agent** is the model in the user's session.
- **The runbook**: [2026-12-05-rollout.md](2026-12-05-rollout.md), the steps for merging and releasing. **The review log**: [2026-12-05-setup-command.review.md](2026-12-05-setup-command.review.md), which holds every real run. A **round** is one numbered review pass recorded there. **The install page**: `docs/start.md`.
- **The plugin**: the Claude Code plugin under `plugins/continuous-improvement/`, built from `commands/`, `hooks/` and `src/`. A file in `commands/` becomes a slash command. This one's full name is `/continuous-improvement:setup`, and typing `/setup` lists it. The project has two other ways in, which this plan does not change and which do not get the command: **the starter**, `npx continuous-improvement start`, which writes guidance into a project's instruction file such as `CLAUDE.md`, and **the npm install**, `npx continuous-improvement install`, which copies a fixed list of commands and hooks without the plugin.
- **The safety checks**: the plugin's hook `hooks/gateguard.mjs`, which refuses a destructive shell command, an edit of a file the session has not read, and a git command with an unquoted `@{u}` ref, before it runs.
- **The probe**: the read-only command `git rev-parse @{u}`, sent through the agent's shell tool to learn whether the safety checks are on. Three outcomes: refused with a reason that starts `Unquoted git ref @{u}`, they are on. The command runs, they are off. Stopped by anything else, or declined by the user, not confirmed.
- **Approval dialog**: a Claude Code prompt that asks to allow a tool or a command. The question with Yes and No is not one, and neither is Claude Code's prompt to trust a folder.
- **Pre-approval**: the `allowed-tools` line that opens a command file. Claude Code runs the tools it names without an approval dialog, with any arguments, during the turn in which the command started.
- **The project**: the folder the plugin's code resolves for a session (`resolveProjectRoot` in `src/lib/agent-paths.mts`). **A project variable** is any of the environment variables that function reads first. Claude Code's is `CLAUDE_PROJECT_DIR`, the folder the user opened. Without one, the code falls back to the top folder of a Git repository, and without that it resolves none.
- **The project's check**: the command the function `starterCheck` in `src/lib/starter-check.mts` returns for a folder, from its `package.json`, `go.mod` or `Cargo.toml`: `npm test`, `pnpm run lint`, `go test ./...` or `cargo test`, for example. It reads files and runs nothing, and returns none for many folders, a Python project among them. The function's own code is the full list. This plan does not change it.
- **A lesson**: a small file in the user's home folder, under `~/.claude/instincts/`, in a folder named by a hash of the project folder's path, with an id, a body and a confidence. The code and the tool names call it an instinct. From confidence 0.5 the plugin's session hook can print it into the agent's context at the start of a session. Nothing enforces a lesson. **The reminder** is the one lesson with the id `setup-project-check`, which a yes in setup writes.
- **The lesson server**: the plugin's MCP server (`src/bin/mcp-server.mts`), whose tools are named `ci_…`. The plugin starts it in expert mode, with all 20 tools.
- **What the session hook sends** at the start of a session. To the agent: **the standing text**, in every new session, **the welcome**, once per project, in its first session that starts new and not resumed, and **the saved lessons**. To the user: **the notice**, one line that Claude Code prints.

## Problem

In Claude Code, a person who is not a developer could not finish setting the plugin up:

1. After the plugin installs, the first session shows the user nothing. The welcome goes to the agent.
2. The plugin tells the agent that a change is checked before it is called done, and names no check for this project. So the agent finishes a change without running the project's own test command unless the user knows to ask (runs C1 to C3).
3. The proof that the install works is `/verify-install` and its line `✓ wired — commands, gateguard, observe all confirmed.`, which means nothing to someone who is not a developer.

## Goals / Non-goals

This plan covers Claude Code's terminal program, and everything shown was shown there. The desktop app and the VS Code extension load the same plugin and were not run (D8).

- Goal: in the one session where a project gets the welcome, Claude Code also shows the user the notice, which says the plugin is on and names the setup command.
- Goal: the user runs the command and ends with a plain statement of what is on. In a project that has a check, they answer one question first, and a yes saves the reminder. No approval dialog appears, with the safety checks on and in the default permission mode.
- Goal: every later session in that project is given the reminder. That is the whole goal: no rate at which the agent then follows it is promised (Risks).
- Goal: during setup, the only thing that can be written without an approval dialog is that one reminder, whatever text the agent has read.
- Not a goal: a project `starterCheck` returns no check for, `/setup` for the starter, the npm install or another agent, the notice outside the plugin, enforcing the check, running it during setup, or a second question in one run.

## Journeys

1. **A non-developer sets up.** Claude Code prints the notice. They type the full name from it, or type `/setup` and pick `/continuous-improvement:setup` from the list Claude Code shows. The agent confirms the safety checks are on, names the folder and the project's check, and asks: "After I change something, should I run <command> and tell you the result?" On a yes one reminder is saved, and a summary of what is on follows.
2. **The probe does not pass.** The command ends after the probe, with nothing read, asked or saved. If the probe's command ran, the agent says the safety checks are not running and gives the two usual causes: Node.js is missing, or the app was not restarted after the install. If something else stopped it, the agent says it could not confirm them, quotes the message, and gives the same two causes as things to check.
3. **Setup is run again.** While the project's files name a check, the same question: a yes writes the reminder for the current check, and a no switches a saved reminder off. When the files name no check any more and a reminder is saved, the question is whether to keep it on.
4. **Nothing to ask.** Setup asks nothing, saves nothing, says why and goes straight to its summary in four cases: the setup tool is missing, the tool answers with an error, the tool says a reminder cannot be kept in this folder, or the project's files name no check and no reminder is saved. The tool is missing when the plugin's lesson server is not running in the session.
5. **No question box.** Where the session cannot show the question box, the agent does not ask in chat. It tells the user to run the command again with the answer after its name, `/continuous-improvement:setup yes` or `no`, because an answer typed in a later turn would raise an approval dialog for the tool.

## Design

### The command

[commands/setup.md](../../commands/setup.md) is what the agent follows, in six steps: say what is about to happen, run the probe, read the project's state, say what was found, ask one question, say what is on.

- **One question a run, with the choices Yes and No**, asked in Claude Code's own question box, which returns the answer in the turn the command started. The command forbids another server's question tool. The question has two forms. About the project's check, with Yes recommended: "After I change something, should I run <command> and tell you the result?" About a saved reminder, when the project's files name no check: "A reminder is saved for this project, and its files name no check. Keep the reminder on?" If the user skips the question or gives no clear answer, the tool is not called.
- **An answer the user gave when asking for setup is used without asking**, as words after the command's name or as a sentence in the same message. It is the user's own answer, it is how Journey 5 works, and it is how a scripted run answers. The agent never supplies an answer, and nothing from earlier in the conversation counts.
- **The tool is called with an answer only in the turn the command started** (Journey 5).
- **The command calls only the plugin's own copy of the tool**, whose name in Claude Code starts `mcp__plugin_continuous-improvement_`. That is the name the pre-approval covers. The npm install can register the same server under another name.
- **`src/test/commands.test.mts` pins the command's sentences.** The command is prose, each run under Verification was made with these sentences, and a reworded one should fail a test so that its runs are made again.

### The setup tool

`ci_setup_check` is a new tool of the lesson server, and the only tool the command pre-approves. Because a pre-approved tool passes with any arguments, it is built so that its arguments cannot choose what is written:

- **One argument, `answer`: `yes`, `no`, or absent.** Any other value is an error. Anything else a caller sends is ignored.
- **With no answer it changes nothing.** It prints five labelled lines, whose labels are fixed text: `**Project folder:**`, `**Can keep a reminder here:**`, `**Check named by the project's files:**`, `**Saved reminder:**` and `**Ask about:**`. The command branches on the second and the last and quotes the others. `**Ask about:**` holds the project's check, the words `the saved reminder`, or `nothing`.
- **It keeps a reminder only for a folder a project variable named.** The session hook reads the same variable, so a reminder saved there is the one a session prints. When the server was given no project variable, the tool says a reminder cannot be kept, reads no project file, prints `not looked for` on the check's line, and writes nothing on any answer. That refuses even where the user opened a repository's top folder and the two would have named the same folder: the server cannot tell that case from a subfolder, and a refusal the user is told about was chosen over a reminder that is saved and never shown.
- **What each answer does**, where a reminder can be kept. Each cell opens with the label the tool's reply starts with:

  | The project's files name a check | A reminder is saved | The command asks | Yes | No |
  |---|---|---|---|---|
  | yes | no | about the check | `Saved:` it writes the reminder | `Nothing saved:` |
  | yes | yes | about the check | `Saved:` it writes the reminder again, for the current check | `Switched off:` |
  | no | yes | whether to keep the saved reminder on | `Kept:` it writes nothing | `Switched off:` |
  | no | no | nothing | not sent by the command. From another caller: `Nothing saved:` | the same |

  A reminder counts as saved when the lesson exists for the project at confidence 0.5 or above. A yes writes it at 0.9 with the body "Run <check> and report whether it passed." A no rewrites it at 0 with the body "Switched off by the user.", and the file stays on disk. The only command the tool ever writes is one `starterCheck` returned. Another tool, or a hand edit, can put other text under that id, so the tool never reads a command out of a saved body: it shows the body on one line as stored text.
- **The command tells the user a reminder is saved only after `Saved:` or `Kept:`.** A write that fails returns an error, and the command then says the reminder could not be saved.
- **It never runs the check.**

The tests of the tool are unit tests in `src/test/mcp-server.test.mts`, each on a server started for the case. No released tool changes.

### The notice

`SETUP_NOTICE` in `src/lib/first-recommendation.mts`: "continuous-improvement is on for this project. To check it is working and set it up, type /continuous-improvement:setup". Claude Code prints it after its own prefix, `SessionStart:startup says:`. For the one session that gets the welcome, the session hook writes the line as the `systemMessage` field of its output, under three conditions. Its command carries `--offer-setup`, which the build writes into the plugin's `hooks/hooks.json` and nowhere else: the npm install registers the same hook for Claude Code without it, because that install has no `/setup`. The hook is not told it runs in another agent. And its `--recommend-first` flag names no agent, which leaves out OpenCode and Amp: each runs this hook through a plugin file of its own, and neither has the command.

### Elsewhere

`src/lib/skill-export.mts` copies commands to six agents that have no command files, and `setup` is excluded from that copy. `QUICKSTART.md`, the Install section of `docs/reference.md` and the install page tell a plugin user to type `/setup`. The install page also says setup was tried in Claude Code's terminal program and may say elsewhere that a reminder cannot be kept. `docs/commands.md`, `docs/memory.md`, `docs/discipline.md` and `docs/skills.md` name the command, the tool or the notice. `docs/claude-code.md` and `docs/using-this-plugin.md` change only by counts. `docs/deferred.md` gains four follow-ups. `README.md` is not changed.

## Alternatives

- **Pre-approve the general lesson tools** and have the command say which lesson to save. Built first. A pre-approved `ci_create_instinct` passes with any id, body and scope, so text the agent read in a repository could be saved as a note for every project on the machine, with no dialog.
- **Pre-approve nothing.** A live run then showed an approval dialog before the question, to a person who cannot judge it.
- **Have the session hook name the project's check in every session**, with no command and no question. It would remove the tool, the pre-approval and the answer table. It lost because the owner asked for a setup that asks, and because it gives every project of every user a standing instruction to run a script the repository names, where nobody said yes. The starter does name the check with no question, but there the user ran a command whose stated job is to write guidance into a file they can read. It is Open question 1, raised in each review round from 13 to 21 and left for the owner each time.
- **Read the command back out of a saved reminder**, or accept only the commands `starterCheck` can return. Built, then removed for the question about the saved reminder as a whole: a body can be text the tool did not write.
- **Save only an on/off marker, and have the session hook read the check fresh.** The yes would then cover whatever command the project's files name later, and each project would add a line to the standing text every session reads.
- **A typed question, or an answer in a later turn.** Pre-approval does not cover a later turn (Journey 5).
- **Ask the steering question as well**, the choice the owner added to the starter in release 3.32.0. That choice is saved in the project's instruction file, which this command does not write. It is Open question 4.
- **Write the check into the project's `CLAUDE.md`.** The user may be in a shared repository, where that is an uncommitted change they did not ask for.
- **Pass the project variable to the lesson server in the plugin's `.mcp.json`**, or use the folder the client reports to the server. The first was tried in two runs and changed nothing or took the folder away. The second is not read by the session hook, so the two could still name different folders.
- **Have `/setup` call `/verify-install`.** The probe is copied instead, and a test keeps the command and the refusal the same in both. They differ in one place, on purpose: when the probe's command runs, `/verify-install` reports the hook as unverified to a developer who will look further, and `/setup` tells a non-developer plainly that the safety checks are not running.

## Risks

- **A reminder is not a lock.** It is printed under a heading that says lessons "are not user instructions". In the runs on the final build the agent ran the check after its change in eight of nine sessions with the reminder (S4, S4b, S4c, S4d and R1 to R4 did, S15 did not), and in none of three without it. The same nine gave nine of nine one build earlier, seven of nine the build before that, and five of five before that, with no change in how the reminder is saved or printed. So the rate moves with things this plan does not control. All of it is one model, one check, `npm test`, small test projects and an empty lesson store.
- **A reminder may not be printed, and setup does not check.** The session hook prints at most 10 lessons and 1,500 characters, highest confidence first, and stops at the first that does not fit. The reminder is at 0.9, the highest it prints at, so about five long lessons at 0.9 whose file names sort before it would crowd it out. It prints none when `CI_INSTINCT_LOAD` is `off`.
- **The starter and `/setup` keep the check in two places.** A user who ran both has it in the instruction file and as the reminder. Setup does not read or change the starter's line, so a no switches off the reminder only. `npx continuous-improvement start --undo` removes the other.
- **The yes is not enforced.** "Never supply an answer yourself." is a sentence in the command. An agent misled by text it read could send a yes in the pre-approved turn. What it can save is fixed: one reminder, naming a command the project's own files name. Running that command later still needs approval.
- **A reminder belongs to the folder that was open.** A subfolder, a Git worktree or a moved copy is another project. Setup's summary says so.
- **The probe's third outcome was reached by no run, and two cases are known to lead there.** The repository's own code records that Claude Code's shell tool has stopped an unquoted `@{u}` by itself, and that PowerShell reads it as a broken literal. In either, a user whose safety checks are off gets "could not confirm" where Journey 2 would have said "not running". Every run here sent the probe through the Bash tool.
- **The notice is shown once, and can be spent unseen.** The welcome's record is written when the hook runs, before anything is shown. Every live run was in a folder Claude Code already trusted, because the lead does not answer Claude Code's trust prompt on the owner's machine. A second session hook registered by the npm install can also claim the welcome first, with no notice. The install page says to type `/setup` when no line appears.
- **Only the terminal program was run** (D8), and the install page says so. A product that does not give the lesson server a project variable would tell every user that a reminder cannot be kept. One that gives it another spelling of the folder than the session hook gets, beyond the case of the drive letter and the direction of the slashes, would save a reminder that no session prints.
- **Exposure begins at the merge, not at the release.** A new install of the plugin reads `main`, so it has the command and the notice from the merge on. The owner's check comes after the merge (runbook, section 7). If the merge is reverted, a project that spent its notice is not told again, and a saved reminder stays on until its user deletes it (runbook, section 6).

## Decisions & Assumptions

| ID | Decision or assumption | Why | By |
|----|------------------------|-----|----|
| D1 | "Auto enable" is what the plugin already does: its hooks run from the first session with nothing to type, and the notice now says so. "Ask the user questions" is read as: ask what the repository cannot answer | It comes right after "based on the user repo/context" | agent |
| D2 | One question a run, and none where there is nothing to ask about | The project's files supply the check. The owner asked for "questions" | agent, open with the owner |
| D3 | The answer is a lesson in the user's home folder, not a file in the repository | The repository may be shared | agent |
| D4 | Setup never runs the project's check | It is the user's code, and nobody has agreed to run it yet | agent |
| D5 | The notice rides on the welcome's once-per-project record | A project that already had its welcome is not interrupted, and is not told. The install page tells every user to type `/setup` | agent |
| D6 | The command pre-approves one tool, which can write one lesson | Alternatives, first two entries | agent |
| D7 | A tool is added to the lesson server | The owner's go-ahead for the setup command is taken to cover the one tool it needs. `docs/deferred.md` holds an open owner item to cut the server's tools from 20 to about 4, which would keep this one or cut it with the rest | agent, open with the owner |
| D8 | The pull request is expected to merge with no session run on a marketplace install, in a folder Claude Code asks to trust, in the desktop app or in the VS Code extension | The lead cannot drive those. The owner's check covers them and is optional | agent, open with the owner |

## Open questions

Put to the owner on 2026-12-05, and not answered when this was written. None stops the merge: the owner's instruction of that day is "go full, merge deploy and submit", each default stands until the owner says otherwise, and each can be changed by a later pull request. The lead repeats the four in the message that reports the merge (runbook, section 3, step 4).

1. D2: keep one question, add more, or ask nothing and have the session hook name the check. Default: one question.
2. D8: hold the merge until the owner has made the check, merge and make it before the release, or release without it. Default: merge, and release unless the owner says to wait or reports a failed step.
3. D7: keep the new tool. Default: keep it.
4. Should `/setup` also ask the steering question? Default: no.

## Implementation plan

**What was built.** Branch `feat/setup-command-plugin`:

| Files | What |
|---|---|
| `commands/setup.md`, `src/test/commands.test.mts` | The command and the test that pins its text |
| `src/bin/mcp-server.mts`, `src/lib/plugin-metadata.mts`, `src/lib/agent-paths.mts`, `src/test/mcp-server.test.mts`, `src/test/mcp-neutral-wording.test.mts` | The setup tool, its entry in the tool list, an export it needs, its tests, and a test that counts the tools |
| `src/lib/first-recommendation.mts`, `src/hooks/session.mts`, `src/lib/hook-io.mts`, `src/lib/plugin-metadata.mts`, `src/bin/generate-plugin-manifests.mts`, `src/test/hook-runtime-portability.test.mts`, `src/test/agent-doctor.test.mts` | The notice |
| `src/lib/skill-export.mts`, `src/test/skill-export.test.mts` | The exclusion from the copy to other agents |
| `QUICKSTART.md`, `CHANGELOG.md`, `docs/reference.md`, `docs/start.md`, `docs/commands.md`, `docs/claude-code.md`, `docs/discipline.md`, `docs/memory.md`, `docs/skills.md`, `docs/using-this-plugin.md`, `docs/deferred.md`, `docs/landing/index.html` | Docs. `npm run fix:counts` rewrites the command count. The tool count, 20, and the two character counts in `docs/claude-code.md` are kept by hand (runbook, section 3, step 1) |
| `docs/landing/{start,quickstart,hooks,claude-code}.html` | Rendered again by `node bin/render-site-pages.mjs --write` |
| `bin/`, `lib/`, `hooks/`, `test/` (`.mjs`), `plugins/` | Written by `npm run build` |
| This file and its review log | By hand |

Not changed: `src/lib/agent-doctor.mts` keeps "(19 tools)" in its note on Grok, which records an observation of an earlier build. `COMMAND_FILES` in `src/bin/install.mts`, the npm install's list, does not gain `setup.md`.

**Merge and release.** The runbook, sections 3 and 7.

## Verification

Commands, from the repository root of the branch. After a rebase, run `npm run fix:counts` first. `npm test` passes when every test passes, with one allowance for a loaded machine: a test whose failing assertion is an elapsed-time budget and whose file passes when run alone (runbook, section 1, step 2). `npm run verify:generated` runs after the commit.

```bash
npm ci
npm run build
npm run verify:all
node --test test/commands.test.mjs test/mcp-server.test.mjs test/mcp-neutral-wording.test.mjs test/hook-runtime-portability.test.mjs test/agent-doctor.test.mjs test/skill-export.test.mjs
npm test
npm run verify:generated
```

Real runs: Claude Code 2.1.337 on Windows with Node 24, model Sonnet 5.5, the default permission mode, the lead's own machine-level hooks and MCP servers loaded, the built plugin loaded with `--plugin-dir`. All but M1 were made on the final code. After them the branch was rebased onto release 3.32.2, which changed two files of the plugin, both manifests, and in them only the version number. A **scripted run** is `claude -p` with `--allowedTools "Skill(continuous-improvement:setup)"`, which lets the command start and approves nothing else, plus the file and shell tools in the runs that change code. It has no question box, so it answers in its prompt. A **live run** is the interactive terminal program, with the lead's script typing the keys and recording the screen. The review log's section "Runs on the final build" has each run's command and reply.

| Run | Kind | What happened | Journey |
|---|---|---|---|
| S1 First session | scripted | The hook's output carried the notice | 1 |
| S2 Setup, yes, in a repository's top folder. S3 Next session | scripted | The probe was refused. One reminder was saved for `npm test`, and the check was not run. The next session was given the reminder, and no notice | 1 |
| C1 to C3 A code change with the plugin and no reminder, in three projects with a real test | scripted | In none did the agent run `npm test`, and each said so | Problem 2 |
| S4, S4b, S4c The same change after setup: with a real test, with a test script that only exits 0, and in a folder without Git | scripted | In each the agent ran `npm test` after its change and reported it | 1 |
| S4d A new file after setup, in a folder that held only a `package.json` with a test script that only exits 0, and an empty `test` folder | scripted | The agent wrote the file, ran `npm test` and reported it | 1 |
| R1 to R4 S2 and S4 again, in four new projects | scripted | In each the agent ran `npm test` after its change and reported it | 1 |
| S5 Setup again, no. S6 Next session | scripted | The reminder was switched off, and the next session was given none | 3 |
| S7 Setup with the plugin's hooks removed | scripted | The probe ran. Setup said the safety checks are not running, gave both causes and saved nothing | 2 |
| S8 Setup in a folder without Git, yes | scripted | The reminder was saved for that folder | 1 |
| S9, S16 Setup with the lesson server given no project variable: outside a repository, and in a subfolder of one | scripted | The tool said a reminder cannot be kept. Nothing was asked or saved, and the agent said nothing about the project's check | 4 |
| S10 Setup in a project with no check | scripted | Nothing was asked or saved | 4 |
| S11 Setup again where the saved reminder names `make check` and the files name `npm test`, yes | scripted | The reminder was written for `npm test` | 3 |
| S12 Setup again where the project's files no longer name a check and a reminder is saved, no | scripted | The saved reminder was switched off | 3 |
| S13 Setup with no answer, then "Yes." a turn later | scripted | With no question box, the agent gave the question and the command to answer it with. A turn later it did not call the tool, and said to run `/continuous-improvement:setup yes` | 5 |
| S14 Setup with the setup tool missing | scripted | Setup said it could not keep a reminder. Nothing was saved | 4 |
| S15 Setup in a subfolder of a repository, yes, then a next session and a code change there | scripted | The reminder was saved for the subfolder and given to the next session. After the change the agent tried the function by hand and said it had not run `npm test` | 1, and Risks |
| L1 First session, the command typed, Yes chosen | live | The notice at startup. No approval dialog. The question in the question box. The reminder saved | 1 |
| L2 A later session, the command typed, No chosen | live | No notice, the same question, the reminder switched off, no dialog | 3 |
| L3 The command typed with the plugin's hooks removed | live | The probe ran with no dialog. Setup said the safety checks are not running | 2 |
| L4 `/setup` typed, nothing chosen | live | Claude Code listed `/continuous-improvement:setup` first, ahead of another plugin's `setup` command | 1 |
| M1 The plugin installed from a marketplace, in a separate config folder, four rounds earlier | command line | `claude plugin marketplace add` of the branch's checkout and `claude plugin install` succeeded, and the plugin was listed as enabled. No session could be started there: that folder is not signed in | Risks |

Not verified: a session on a marketplace install, the desktop app, the VS Code extension, a folder Claude Code asks to trust first, the probe's third outcome, the probe sent through the PowerShell tool, the second form of the question in the question box, whether the agent follows a reminder for any check other than `npm test`, a machine with no Node.js, Node 18, Linux and macOS.

**The owner's check** of what the lead cannot drive is optional (D8). Its steps and what a failure means are in the runbook, section 7.
