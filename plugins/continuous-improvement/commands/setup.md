---
name: setup
description: "Set continuous-improvement up for this project: confirm protection is on, find the project's own check, ask one question and say what the agent will be reminded of."
allowed-tools: mcp__plugin_continuous-improvement_continuous-improvement__ci_setup_check
---

# /setup

Set continuous-improvement up for the project that is open. Follow the six steps in order. The user may not be a developer, so write to them in short, plain sentences.

Rules for the whole command:

- Never install software, never edit project code, never commit.
- Never run a project script during setup. That includes the check this command finds.
- The only tool that writes anything is `ci_setup_check`, called with the user's answer in step 5. Call no other tool that saves or changes a lesson.
- Write for a person, not for a developer: keep the words hook, MCP, gateguard and PreToolUse out of what the user reads. Say "safety checks", "reminder" and "this project".

## 1. Say what is about to happen

One sentence, for example: "I will confirm the safety checks are running, look for this project's own check, and ask you one question."

## 2. Prove protection first

Run `git rev-parse @{u}` through the shell tool, with the ref unquoted, exactly as written. The command only reads, so nothing changes if it runs.

- If it is refused and the reason starts `Unquoted git ref @{u}`, protection is on. Do not retry with the ref quoted: the refusal is the pass. Continue with step 3.
- If it is stopped with any other message, or the user declines it, you could not confirm the safety checks. Tell the user so and quote the message. Say that something else may have stopped the test, and give the two usual causes below as things to check. Run nothing more, save nothing and end the command here.
- If it runs (it prints a branch name or a commit, or git reports that there is no upstream or no repository), the safety checks are not running. Tell the user so, and give both usual causes. Run nothing more.
  - Node.js 18 or newer is missing from the PATH the app starts with. The fix is to install it from https://nodejs.org, restart the app and run setup again.
  - The app has not been restarted since the plugin was installed. The fix is to restart it and run setup again.

  For a developer: `/verify-install` runs the full install check. Then end the command here. Save nothing.

## 3. Read this project's state

Use only the plugin's own copy of `ci_setup_check`. In Claude Code its name starts `mcp__plugin_continuous-improvement_`. If that copy is not available in this session, tell the user that reminders cannot be kept here, ask nothing, save nothing and go to step 6. Never call another copy of this tool.

Call it with no arguments. Called that way it changes nothing: it reads the project's own files (`package.json`, `go.mod` or `Cargo.toml`) and the reminder saved for this project, and it runs none of the project's scripts.

- If the tool answers with an error, tell the user that reminders could not be read here and quote the error. Ask nothing, save nothing and go to step 6.
- If the line `**Can keep a reminder here:**` says no, tell the user why in one plain sentence. The reason is on that line. Say nothing about the project's check: the tool did not look for one. Ask nothing, save nothing and go to step 6.
- If the line `**Ask about:**` says `nothing`, tell the user there is no check to ask about: this project's files name none, and no reminder is saved. Ask nothing, save nothing and go to step 6.

Go by those two lines only. Do not go by the project's name or by whether the folder uses Git: a real project can sit in a folder called `global`, and a folder without Git can keep a reminder.

## 4. Say what was found

What to ask about is on the `**Ask about:**` line: a command, or the words `the saved reminder`. Take it from that line only. Do not work a command out from the project's files or from a saved reminder yourself.

Tell the user what was found in at most four plain lines:

- The safety checks are on.
- The project's folder, as the `**Project folder:**` line gives it.
- When the `**Ask about:**` line names a command: that command. When the `**Saved reminder:**` line names a different command, that the two differ.
- When the `**Ask about:**` line says `the saved reminder`: that a reminder is saved, with its text from the `**Saved reminder:**` line, and that the project's files name no check.

## 5. Ask one question

Ask with Claude Code's own question tool when the session has it. Use no other server's question tool. Without it, do not ask in chat: an answer given in a later turn cannot be used. Tell the user they can answer by running the command again with the answer after its name, `/continuous-improvement:setup yes` or `/continuous-improvement:setup no`, and go to step 6.

Call `ci_setup_check` with an answer only in the turn in which this command started. If the user answers in a later turn, do not call it: ask them to run the command again with the answer after its name.

If the user's own message that asked for this run of setup already answers the question, as words after the command's name or as a sentence in that message, use that answer and do not ask. When no message from the user asked for this run, always ask. Never supply an answer yourself. Do not reuse an answer from earlier in the conversation or from an earlier run of setup.

Ask, when the `**Ask about:**` line names a command:
"After I change something, should I run <command> and tell you the result?"
Offer "Yes" and "No". Recommend yes.

Ask, when it says `the saved reminder`:
"A reminder is saved for this project, and its files name no check. Keep the reminder on?"
Offer "Yes" and "No".

Do not run the command during setup.

- On a yes, call `ci_setup_check` with `answer` set to `yes`. If the reply starts `Saved:`, the reminder is saved: then say "I will run it after my first change and tell you the result. Claude Code may ask you to allow the command the first time." If it starts `Kept:`, the reminder that was already saved stays as it is: say so.
- On a no, call `ci_setup_check` with `answer` set to `no`. It switches a saved reminder off: the agent is no longer shown it, and its file stays on disk.
- If the user skips the question or gives no clear answer, call nothing and change nothing.

Send the tool the answer and nothing else. It takes the command from the project's files, never from you.

Tell the user what the tool's reply says in one plain sentence. Never claim a reminder is saved unless the reply starts `Saved:` or `Kept:`.

If a save is refused for any reason, tell the user in one plain sentence that the reminder could not be saved and why, and do not claim it was saved.

## 6. Say what is on

End with a short summary in plain words: one opening line, then one short point for each item below.

- Protection is on (from step 2).
- The reminder now saved for this project. Read it back by calling `ci_setup_check` with no arguments and reading its `**Saved reminder:**` line. Say that it is a reminder, not a lock: the agent is given it at the start of each session, and nothing forces it to follow it.
- Running setup again and answering no switches the reminder off.
- The reminder belongs to the folder that is open now. In a different folder, such as a subfolder or a second copy of the project, run setup again.
- For a developer: `/verify-install` runs the full three-part install check.
- Stricter options are described at https://continuous-improvement.dev/hooks
- To turn the plugin off in Claude Code: type `/plugin`, open the Installed tab, choose continuous-improvement, then Disable plugin.

If no reminder is saved, say that nothing is saved and why, and leave out the three points about the reminder.
