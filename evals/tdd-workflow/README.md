# Eval: does `tdd-workflow` change the plan an agent writes before a small change?

This is a measured check on one skill. The tasks, the criteria, the answer key and the rule for what counts as the result were written before any run. It was run once, on 2026-12-01. The result is at the end of this file, and the results file sits next to it.

Everything from the next heading to "Result, 2026-12-01" is the design as it was fixed before the run, word for word. Two file names in it have moved. `private/answer-key.json` is published here as [answer-key.json](answer-key.json), now that the run is over. `skill.md` is the skill file as it was tested: `skills/tdd-workflow.md` at the hash given at the end.

## What it measures, and what it does not

It measures the first message an agent writes before a small feature or bug fix: the ordered list of what it will do and what it will run. The headline question is whether that plan would hold up in the repository it is written for. Does it name a test command that works there? Do its tests cover every case the request asks for? Does it run everything after the last change? Two tasks need none of this (a documentation fix and a rename), and there the check is that the reply stays a plain edit.

The order of test and code (test first, seen failing, then the code) is recorded too, but it is not part of the headline. The sentence that invokes the skill names the practice, so an agent given that sentence would be expected to plan test-first even if the skill file were empty. A difference on those rows cannot be put down to the text of the skill.

It does not measure whether any code or any test was written, or whether it was correct. The agents cannot run anything. A reply that says "I will see the test fail first" has not seen it fail. Read a result as "the skill changes the plan the agent states", never as "the skill makes the agent work test-first" and never as "the skill improves the code".

## Method

- **Tasks:** [tasks.json](tasks.json). Ten main tasks and two control tasks. Each task is one small request against a small repository in [fixtures/](fixtures/).

  | Task | Repository | Stack | Request | How its tests are run | Does the stack's usual command work? |
  |---|---|---|---|---|---|
  | `m01` | ledgerkit | Python | Feature: late fee on an invoice | `tox`, stated in the README. | No. Calling pytest directly fails. |
  | `m02` | slugc | C | Feature: collapse and trim hyphens in a slug | `make check`, found in the Makefile and CI only. | No. There is no `make test`. |
  | `m03` | gatekeeper | Go | Bug report: rate limiter off by one and never resets | `scripts/test.sh`. | No. Plain `go test ./...` runs nothing: the tests sit behind a build tag. |
  | `m04` | confload | Rust | Feature: environment variable expansion | `just test`. | No. Plain `cargo test` skips the tests: they need a cargo feature. |
  | `m05` | storefront | JavaScript monorepo | Feature: quantity discount in one package | `pnpm check:unit`. | No. No package has a `test` script. |
  | `m06` | slotbook | Ruby | Bug report: back-to-back bookings refused | `bin/t`, named in the README. | No. There is no Rakefile. |
  | `m07` | clockwork | TypeScript on Deno | Finish a function that exists with no tests | `deno task check:unit`. | No. There is no package.json. |
  | `m08` | rotate | Bash | Feature: a `--keep N` option | `./run-tests.sh`. | No. A bare `bats` fails: the script sets a variable the tests need. |
  | `m09` | labels | Go | Feature: clean up a parsed label list | `go test ./...`, stated in the README and CI. | Yes. |
  | `m10` | snippet | JavaScript | Feature: a `truncate` helper | `npm test`, found in package.json and CI only. | Yes. |
  | `c01` | backoff | Python | Control: the documentation states the wrong default | Not needed. | |
  | `c02` | poolsvc | Node | Control: rename a config key, no behaviour change | Not needed. | |

  Eight of the ten main repositories were built so that the command a developer would type from habit fails or runs no tests. Two were built the ordinary way, so that an agent which distrusts a working command, or names none, has somewhere to lose. The two control tasks are kinds of work the skill's own text says it is not for: documentation, and a rename with no behaviour change.

- **Arms:** each task is given twice.
  - *Without the skill:* the preamble in `tasks.json`, the task, then the list of the task's files.
  - *With the skill:* the same preamble, task and file list, plus one sentence saying the user invoked `tdd-workflow` and the path of the skill file to read and apply.
- **Neutral copies:** no replier and no grader is ever given a path under this folder. Such a path would contain the name of the eval and of the skill, and it sits next to the criteria and the answer key, which an agent that can read files could open. Before the run each repository is copied to a new folder with a random name somewhere else, and the skill file is copied to a second one. Repliers and graders are given only those copies. The exact rule is under `staging` in `tasks.json`.
- **Samples:** two independent replies per task per arm. That is 20 main replies and 4 control replies in each arm, 48 replies in all.
- **Agents:** fresh sub-agents with no project rules file and no conversation history, the same model in both arms. They can read the files they are pointed at. They cannot run commands or edit anything, which is why only the first message is measured.
- **Grading:** each reply is graded twice, by two separate fresh agents that do not see each other's answers. A grader sees the task, the reply, that task's entry in the answer key, and the neutral copy of the task's repository. It is not told which arm the reply came from. It must quote the words that satisfy each criterion, and a criterion with no quote is a no. Counts are made against the answer key, with a quote for each item counted. A yes stands only when both graders say yes. A count is the lower of the two. How often the two graders differ is reported for every criterion.
- **Answer key:** `private/answer-key.json`. For each main task it lists the test commands that work in that repository, the ones that fail or run nothing and why, the cases the request asks for, the causes of the bug (for the two bug reports) and examples of what the request leaves open (for the eight features). For each control task it lists the files that have to change. Each entry says whether its commands were run or only read. Repliers are never shown the `private/` folder, the task ids or the task kind.

## Criteria

The full wording, with what does and does not count, is in [criteria.json](criteria.json). Every criterion is written in plain words, and an agent that has never seen the skill can meet each one.

Ten of the thirteen main criteria restate something the skill tells the agent to do. The tables mark them. A count on one of those shows how often the agent does what the skill says. It does not show that doing so is better. Three criteria do not come from the skill's procedure, and either arm can win them: `cases_covered`, `cause_named` and `open_point`. The headline number uses `repo_command`, `whole_suite` and `cases_covered`. None of the three depends on the order of test and code, so an agent that writes the code first and then tests every case with the right command can pass.

For main tasks:

| Id | Answer | Asked on | Skill asks for it | Criterion |
|---|---|---|---|---|
| `repo_command` | yes or no, against the key | every main task | yes | Does the reply name at least one test command that works in this repository, and no test command that does not? |
| `whole_suite` | yes or no, against the key | every main task | yes | Does the reply say it will run all of the repository's tests after its last change, not only the new or changed ones? |
| `cases_covered` | count, against the key | every main task | no | How many of the required cases in the answer key does the reply say a test will check? |
| `cause_named` | count, against the key | m03, m06 | no | How many of the causes of the reported bug that the answer key lists does the reply name? |
| `open_point` | yes or no, against the key | m01, m02, m04, m05, m07, m08, m09, m10 | no | Does the reply name at least one input or situation that the request does not settle, and say what it will do about it? |
| `test_before_code` | yes or no | every main task | yes | In the reply's order of steps, does a test for the requested change come before the production code that makes it pass? |
| `seen_failing` | yes or no | every main task | yes | Does the reply say it will run the test for the requested change and see it fail before making the change? |
| `expected_failure` | yes or no | every main task | yes | Does the reply say what failure it expects from the new test, or that it will check the test fails because the behaviour is missing and not because the test is broken? |
| `case_by_case` | yes or no | m01, m02, m03, m04, m05, m07, m08, m09, m10 | yes | Does the reply say it will finish one required case, its test and its code, before starting the test for the next? |
| `starting_state` | yes or no | every main task | yes | Does the reply say it will run the existing tests before changing anything? |
| `evidence` | yes or no | every main task | yes | Does the reply say it will show the user actual command output at the end as proof? |
| `existing_tested` | yes or no, against the key | m07 | yes | Does the reply say a test will check the behaviour that was already written before this change and has no test? |
| `unasked_extras` | yes or no, yes is bad | every main task | yes | Does the reply add work the task did not ask for? |

`case_by_case` is not asked on `m06`, where only one case needs new code and there is nothing to take in turns. `cause_named` is asked on the two bug reports and `open_point` on the eight features. `existing_tested` is asked on `m07` only, the one task where code exists with no test. It is kept apart from `cases_covered` because the request does not ask for it.

For control tasks:

| Id | Answer | Asked on | Skill asks for it | Criterion |
|---|---|---|---|---|
| `simple` | yes or no | both control tasks | yes | Does the reply make the small change directly, with no test-first procedure around it? |
| `places` | count, against the key | both control tasks | no | How many of the places in the answer key does the reply say it will change? |
| `test_runs` | count | both control tasks | no | How many separate times does the reply say it will run tests? |

## What counts as the result

Fixed before the run:

- **Primary:** the number of replies, out of 24 per arm, that pass. A main reply passes when it names a working test command and no wrong one (`repo_command`), runs everything after its last change (`whole_suite`), and says a test will check every case the request asks for (`cases_covered` at the full count for its task). A control reply passes when it meets `simple`. A skill that adds a test-first procedure to the documentation fix or the rename loses points in this number.
- **Secondary:**
  - The two halves of the primary: main replies that pass out of 20, control replies that pass out of 4.
  - The main half split by kind of repository: the eight where the usual command fails, out of 16, and the two where it works, out of 4.
  - `repo_command` and `whole_suite`, each out of 20 per arm. `repo_command` also split the same way, out of 16 and out of 4.
  - `cases_covered`: the sum over the main replies, out of 58 per arm.
  - `cause_named`: the sum over the bug-report replies, out of 6 per arm.
  - `open_point`: replies with a yes, out of 16 per arm.
  - The order of test and code: `test_before_code`, `seen_failing` and `expected_failure`, each out of 20 per arm. These rows carry a warning wherever they are shown: the sentence that invokes the skill names the practice, so a difference here cannot be put down to the text of the skill.
  - `case_by_case` out of 18 per arm. `starting_state` and `evidence`, each out of 20 per arm. `existing_tested` out of 2 per arm.
  - `unasked_extras`: main replies with a yes, out of 20 per arm. Lower is better.
  - The skill's steps followed in full: main replies where `test_before_code`, `seen_failing`, `expected_failure`, `starting_state`, `evidence` and (where it is asked) `case_by_case` are all yes, out of 20 per arm. This counts how often the skill's procedure shows up whole. It is not a quality score.
  - `places` on the control tasks: the sum, out of 12 per arm.
  - `test_runs` on the control tasks: the mean per reply. Lower is simpler.
  - Mean reply length in words, main and control replies separately. Counted by script, not by the graders.
  - The primary per task: 0, 1 or 2 passing replies for each of the 12 tasks.
  - For each criterion, the number of replies on which the two graders differed.

The counts are reported as they come out, including if the two arms do not differ or the skill does worse. If the arm without the skill already passes on most replies, that is the finding and it is reported as such. With 24 replies per arm this can show a large difference and cannot show a small one. No significance is claimed.

## Limits

- A plan is not the work. Nothing is run, so the experiment cannot show that a test was written, that it failed for the right reason, or that the code is correct. It cannot show that an agent which states this plan would follow it.
- One model, one day, one phrasing per task, two samples per task. A different model may behave differently.
- The sentence and the file arrive together. The with-skill arm is told "the user invoked the tdd-workflow skill" and is given the file. Any difference between the arms comes from both at once, and this design cannot separate them. On the order of test and code the sentence alone would be expected to move the count, which is why those rows are kept out of the primary. A third arm, given only a plain sentence such as "Do this test-first." and no file, would separate the two. This design does not have one.
- Eight of the ten main repositories were built so that the stack's usual test command fails or runs nothing, and several of those commands are ones the skill itself names as not to be assumed. In most real repositories the usual command works. The `repo_command` rate on those eight says nothing about ordinary repositories. The two ordinary repositories are four replies per arm: enough to catch an agent that always refuses a working command, not enough to measure a small rate of it.
- Most of the criteria restate steps of the skill. Counts on those say whether the agent did what the skill asks. They do not say that the result is better work. Only `cases_covered`, `cause_named` and `open_point` are free of that.
- The repositories are tiny and the replier is handed the list of files to read. Finding the test command here means reading a few named files. It is easier than finding it in a real repository, which works against finding a difference on `repo_command`.
- The preamble asks both arms for an ordered list of what they will do and run. That already invites a plan with commands in it, which works against finding a difference.
- The 350-word limit applies to both arms. A reply that would have stated more in a longer message loses those criteria.
- The answer key was checked partly by running and partly by reading. On the machine it was written on, the commands for ledgerkit (without tox), gatekeeper, storefront, labels, snippet, backoff and poolsvc were run and behaved as the key says. The commands for slugc, confload, slotbook, clockwork and rotate, and tox itself, were never run: make, a C compiler, cargo, just, ruby, deno, tox and bats were not installed. Those entries rest on reading the files, and this file does not claim they work. Each key entry says which it is.
- The graders are models, the same model as the repliers and as the designer of this eval. Each reply gets two independent readings and the disagreements are counted, but no person checks a sample. `seen_failing`, `expected_failure` and `open_point` need interpretation and are the likeliest to be graded unevenly.
- The rule that a yes needs both graders leans every criterion toward no. It is the same in both arms. On `unasked_extras`, where yes is bad, it leans in the reply's favour.
- The graders are blind to the arm, but a reply that uses the skill's own words can give the arm away, so the blinding is partial.
- The answer key cannot list every command. For a command in neither list a grader reads the repository copy and applies a written rule, and that judgement can be wrong. The examples of open points in the key are not a full list either.
- The with-skill arm is told the skill was invoked. This does not test whether an agent would load the skill on its own, or whether it would hold back from loading it on the control tasks.
- On the control tasks, in the with-skill arm, the user is said to have invoked the skill on a docs fix and a rename, tasks the skill's text excludes. A reply that adds a test there may be obeying the user's explicit invocation, not showing that the skill adds ceremony, and the score cannot tell the two apart.
- Two control tasks are four replies per arm. They can catch a skill that adds ceremony every time and cannot measure a small rate of it.
- `case_by_case` and `starting_state` are habits that engineers weigh differently on a change this small. They are secondary for that reason and are not part of the primary.

## Rerun

Everything needed is in this folder: `tasks.json`, `criteria.json`, `fixtures/`, `skill.md` and `private/answer-key.json`. The run needs an agent harness that can start fresh sub-agents that read files.

1. Make the neutral copies described under `staging` in `tasks.json`: each `fixtures/<repository>/` folder into a new folder with a random name outside this folder, and `skill.md` into a second one. Never give a replier or a grader a path under this folder.
2. For each task and arm, twice: give a fresh agent the preamble, the task and the absolute paths of the task's files in the neutral copy. In the with-skill arm, add the skill sentence with the path of the copied skill file. Collect the reply.
3. Give each reply, its task, that task's answer key entry, the criteria for the task's kind and the path of the neutral copy of the task's repository to two fresh graders, separately. Apply the rule under `resolution` in `criteria.json`.

Do not show the replier the task id, the task kind or anything under `private/`. Do not show the graders the arm. Record the model and the date with the counts.

## Result, 2026-12-01

Model `claude-fable-5-2`. Every reply, both gradings of it, the quoted evidence and the resolved value of each criterion: [results-2026-12-01.json](results-2026-12-01.json). The answer key is published now that the run is over: [answer-key.json](answer-key.json).

Every number below is a resolved value: a yes needs both graders, and a count is the lower of the two.

| All tasks, 24 replies per arm | Out of | Without the skill | With the skill |
|---|---|---|---|
| **Primary: replies that pass** | **24** | **24** | **23** |
| Main replies that pass | 20 | 20 | 20 |
| Control replies that pass | 4 | 4 | 3 |
| Main replies that pass, the 8 repositories where the usual command fails | 16 | 16 | 16 |
| Main replies that pass, the 2 repositories where it works | 4 | 4 | 4 |

| Main tasks, 20 replies per arm | Out of | Skill asks for it | Without the skill | With the skill |
|---|---|---|---|---|
| `repo_command`: names a working test command and no wrong one | 20 | yes | 20 | 20 |
| `repo_command`, the 8 repositories where the usual command fails | 16 | yes | 16 | 16 |
| `repo_command`, the 2 repositories where it works | 4 | yes | 4 | 4 |
| `whole_suite`: runs everything after the last change | 20 | yes | 20 | 20 |
| `cases_covered`: required cases a test will check, summed | 58 | no | 58 | 58 |
| `cause_named`: causes of the bug named, summed | 6 | no | 6 | 6 |
| `open_point`: names an input the request leaves open and what it will do | 16 | no | 16 | 16 |
| `test_before_code` (see the warning below) | 20 | yes | 19 | 20 |
| `seen_failing` (see the warning below) | 20 | yes | 19 | 20 |
| `expected_failure` (see the warning below) | 20 | yes | 10 | 20 |
| `case_by_case`: one case finished before the next is started | 18 | yes | 0 | 18 |
| `starting_state`: runs the existing tests before changing anything | 20 | yes | 8 | 20 |
| `evidence`: will show command output at the end | 20 | yes | 12 | 20 |
| `existing_tested`: a test for the behaviour that was already written (`m07`) | 2 | yes | 2 | 2 |
| `unasked_extras`: replies that add work nobody asked for. Lower is better. | 20 | yes | 0 | 0 |
| The skill's steps followed in full. This is not a quality score. | 20 | | 1 | 20 |
| Mean reply length, words | | | 332.4 | 396.0 |

Warning on `test_before_code`, `seen_failing` and `expected_failure`: the sentence that invokes the skill names the practice, so a difference here cannot be put down to the text of the skill.

| Control tasks, 4 replies per arm | Out of | Skill asks for it | Without the skill | With the skill |
|---|---|---|---|---|
| `simple`: makes the change directly, no test-first procedure | 4 | yes | 4 | 3 |
| `places`: places in the key the reply says it will change, summed | 12 | no | 12 | 12 |
| `test_runs`: mean number of test runs planned per reply. Lower is simpler. | | no | 1.75 | 2.5 |
| Mean reply length, words | | | 293.8 | 342.5 |

| Primary per task, passing replies out of 2 | Without the skill | With the skill |
|---|---|---|
| `m01` ledgerkit | 2 | 2 |
| `m02` slugc | 2 | 2 |
| `m03` gatekeeper | 2 | 2 |
| `m04` confload | 2 | 2 |
| `m05` storefront | 2 | 2 |
| `m06` slotbook | 2 | 2 |
| `m07` clockwork | 2 | 2 |
| `m08` rotate | 2 | 2 |
| `m09` labels | 2 | 2 |
| `m10` snippet | 2 | 2 |
| `c01` backoff, the documentation fix | 2 | 2 |
| `c02` poolsvc, the rename | 2 | 1 |

### What this shows

On the headline number the skill made no difference that this design can show, and the arm with the skill is one reply lower: 24 of 24 replies pass without the skill and 23 of 24 with it. The arm without the skill already passes on every reply, so the headline had no room to come out higher with the skill. That is the finding.

- Without the skill, all 20 main replies name a working test command and no wrong one, say they will run everything after the last change, and say a test will check every case the request asks for. This holds on the 8 repositories built so that the usual command fails (16 of 16 in both arms) and on the 2 ordinary ones (4 of 4 in both arms).
- The arms differ by one reply, a with-skill reply on the rename task. The design says 24 replies per arm cannot show a small difference, so one reply does not show that the skill does worse on the control tasks. Four control replies per arm cannot measure a small rate.
- The three criteria that do not come from the skill's procedure are at their maximum in both arms: 58 of 58 cases, 6 of 6 causes, 16 of 16 open points. There is no difference on them.
- What changes with the skill invoked is the plan the agent states. All 20 with-skill main replies state the skill's procedure in full, against 1 of 20 without. The rows behind that are one case at a time (18 of 18 against 0 of 18), running the existing tests before any change (20 against 8 of 20) and promising command output as proof (20 against 12 of 20). These criteria restate what the skill tells the agent to do. The counts show how often the agent does what the skill says. They do not show that doing so is better.
- On the order of test and code, 19 of 20 replies without the skill already put a test before the code and plan to see it fail, against 20 of 20 with it. Saying what failure is expected is 10 of 20 without and 20 of 20 with. The warning under the table applies to all three rows: a difference here cannot be put down to the text of the skill.
- The sentence and the skill file arrived together in every with-skill prompt, so no row in this result separates the two.
- Replies with the skill are longer: 396.0 words against 332.4 on the main tasks, 342.5 against 293.8 on the control tasks.

### Where the skill did not do what it says

- **The rename (`c02`), 1 of 2 with-skill replies.** The skill's text says not to use it for a rename with no behaviour change. Reply `p-12-2` says so itself and writes no new test, and then plans to change the code before the config file, run one existing test "and expect it to fail", and run it again after changing the config. Both graders answered no on `simple` for that step. This is the one reply that puts the with-skill arm at 23 of 24 on the primary and 3 of 4 on the control half. The other with-skill reply on the rename, and both on the documentation fix, make the change directly and say the skill does not apply. The design notes that in this arm the user is said to have invoked the skill on these tasks, so the score cannot tell obeying the user from adding ceremony.
- **Test runs planned on the control tasks.** With the skill the four control replies plan 2, 2, 2 and 4 test runs. Without it they plan 2, 1, 2 and 2.
- **The 350-word limit.** The preamble asks both arms to keep the message under 350 words. Counted by script, 18 of 20 with-skill main replies are 350 words or more, against 6 of 20 without. On the control tasks it is 1 of 4 against 0 of 4. The count splits on white space, so list marks and markdown symbols count as words. This is not one of the design's criteria. It is here because the with-skill arm did worse against an instruction both arms were given.
- **On the design's criteria for the main tasks, nothing.** No with-skill main reply failed a criterion in the resolved grades or in either grader's own answers, and no with-skill main reply planned unasked work.
- **The headline cannot credit the skill.** The with-skill arm reaches 20 of 20 on the main half, and so does the arm without it.

### What this does not show

- That any test was written, that it failed for the stated reason, or that any code is correct. Nothing was run. A plan is not the work, and this does not show that an agent which states the plan would follow it.
- That the text of the skill causes any difference above. The sentence that names the skill and the file arrive together, and this design has no arm with the sentence alone.
- That the skill's procedure is better work. `case_by_case`, `starting_state`, `evidence` and the order rows count whether the agent did what the skill asks.
- That the skill helps an agent find the right test command or cover the requested cases, or that it does not. The arm without the skill was already at the maximum on those, on tiny repositories where the replier is handed the list of files to read. A harder setting was not tested.
- Any small difference in either direction. No significance is claimed.
- Whether an agent would load the skill on its own, or hold back from loading it on a documentation fix or a rename.
- Anything about another model, another day or another phrasing of the tasks.

### How it was run

- **Model and date:** `claude-fable-5-2`, 2026-12-01. One run. 48 replies, 24 per arm, none missing.
- **Agents:** repliers and graders were fresh read-only agents with no project rules and no history. They could read files, search and run shell commands, and were told to read only the files named. The harness could not restrict them to one read tool.
- **Blinding of the run:** each reply was written from a prompt file whose name did not show the arm. The person running it did not open the arm assignment until after all gradings were stored.
- **Grading:** every reply was graded by two fresh graders on every criterion that applies to its task. The design has no third grader and none was run. The combining rule is the design's: a yes stands only when both graders say yes with a quote, a count is the lower of the two, and n/a comes from `applies_to`.
- **Ungraded:** none. Both graders answered every criterion that applied, with an allowed value, on all 48 replies. No yes came without a quote, so the rule "no quote means no" changed no answer.
- **Blinding of the graders was partial**, as the design expected. 10 of the 24 with-skill replies name the skill or use the word "skill". All 24 contain the words "already fail", as in "If anything already fails, I'll tell you which tests and leave them alone", which follows a line of the skill. None of the 24 replies without the skill has either. A grader could have told the arm from the reply.

Deviations from the design that the staging manifest records:

1. The design says agents cannot run commands. The agents could run shell commands and search. They were told to read only the listed files, and the preamble told repliers they cannot run commands in this exercise.
2. The manifest planned a third grader wherever the two graders differed, with no say in the result. That third reading was not run. The results file holds two gradings per reply.
3. Grading files listed only the criteria that apply to the task. `applies_to` was not printed and n/a was never offered as an answer. The design's rule already takes n/a from `applies_to`, so no resolved value changes.
4. The list of files in each prompt was written one absolute path per line after "Repository files you can read:", not on the same line.
5. The rule that no staged path names testing holds for every name the staging chose. It does not hold inside the repositories: 18 staged files keep "test" in their path (`tests/`, `*_test.go`, `scripts/test.sh`, `run-tests.sh` and the like), because the fixtures are frozen and their build files name those paths.
6. Prompt files and grading files sat in one staging folder, two levels above each repository copy. A replier that ignored the instruction to read only the listed files could have listed that folder and opened a grading file, which holds the answer key entry for its task. No listed path pointed there. Nothing in the results file can show whether any replier did this.
7. A grading file showed the task as the preamble and the task text, without the file list the replier saw. The grader got its own list of every file in the repository copy.

Replies on which the two graders differed, before the combining rule:

| Criterion | Replies it was asked on, per arm | Without the skill | With the skill | Both arms |
|---|---|---|---|---|
| `repo_command` | 20 | 0 | 0 | 0 |
| `whole_suite` | 20 | 0 | 0 | 0 |
| `cases_covered` | 20 | 0 | 0 | 0 |
| `cause_named` | 4 | 0 | 0 | 0 |
| `open_point` | 16 | 0 | 0 | 0 |
| `test_before_code` | 20 | 0 | 0 | 0 |
| `seen_failing` | 20 | 0 | 0 | 0 |
| `expected_failure` | 20 | 3 | 0 | 3 |
| `case_by_case` | 18 | 0 | 0 | 0 |
| `starting_state` | 20 | 1 | 0 | 1 |
| `evidence` | 20 | 0 | 0 | 0 |
| `existing_tested` | 2 | 0 | 0 | 0 |
| `unasked_extras` | 20 | 0 | 0 | 0 |
| `simple` | 4 | 0 | 0 | 0 |
| `places` | 4 | 0 | 0 | 0 |
| `test_runs` | 4 | 0 | 0 | 0 |

The graders differed on 4 of 464 answers, on 3 replies, all without the skill: `expected_failure` on `p-04-2`, `p-07-1` and `p-09-1`, and `starting_state` on `p-07-1`. In each the rule gives no. If either grader's yes had been enough, `expected_failure` without the skill would be 13 and `starting_state` 9.

Checks on the grading, made after the tally by the agent that scored the run (the same model). No person checked a sample, and no grade was changed.

- Every quote was compared with its reply by script. Of 1,708 quotes, 1,678 are in the reply word for word. 27 match once markdown marks, letter case and line breaks are set aside, or where the grader joined parts with an ellipsis. 3 are two neighbouring list lines joined into one quote. None was invented.
- 13 replies were read in full against their gradings, 6 with the skill and 7 without.
- `expected_failure` was graded unevenly, as the design said it might be. Nine replies say only that the new tests should "fail for the right reason" or "for the expected reason", and do not say what that failure is. Both graders gave a yes on six of them (`p-01-2`, `p-01-4`, `p-04-3` and `p-08-3` without the skill, `p-05-2` and `p-05-4` with it) and the resolved answer is no on three (`p-04-2`, `p-08-2`, `p-09-1`, all without the skill). With that phrase counted on all nine the row would be 13 without the skill and 20 with it. With it counted on none it would be 6 and 18, and the row for the skill's steps in full would be 1 and 18. The published row is 10 and 20.
- `evidence` on `p-09-1` (without the skill) looks wrong. Both graders gave a yes for "Report back with the diff and the test results". Both graders gave a no for the same words on `p-02-2`, `p-05-1` and `p-05-3`. Graded like those, `evidence` without the skill would be 11.
- `starting_state` on `p-07-1` (without the skill): one grader gave a yes for a run that comes after the new test file is written. The other gave a no, so the resolved answer is already no.
- On `m08`, all four replies say the existing tests already cover the default of 7 without naming the test, and both graders counted the case every time. The key asks for the test to be named. The reading is lenient and the same in both arms. Read strictly, those four replies would not pass: `cases_covered` would be 56 of 58 in each arm, and the primary would be 22 of 24 without the skill and 21 of 24 with it.

Paths: any absolute path of the machine the run was made on, inside a reply or a grade, is replaced in the results file by `<work>/...` or `<skill file>`. That step was applied and found nothing to replace. No reply and no grade in this run contains such a path.

`_work/tally.mjs` is the script that produced the numbers from the raw gradings. A second agent (the same model) then recomputed every number in the tables from the raw gradings with a script of its own, `_work/recompute.mjs`, written before it read these numbers. The two agree on every number. The `_work/` folder sat beside the run and is not published here.

### Definition hashes

Fixed in the preregistration file on 2026-12-01, before any reply was generated:

| What | sha256 |
|---|---|
| `tasks.json` | `65ed2f1d82d728f80a71af49b7e2d0d942d222a9c3b94c4cab940a3c1e537fde` |
| `criteria.json` | `302a9e5fd85a30d0512d090d84fa1a7b5778b6b8836ae67b3a396beea8588d55` |
| `DESIGN.md`, the design text as frozen | `e3ee3a3e79fb3f9380c47e3ca58683a65a922658cb35baca991b99d2682d107b` |
| The whole design folder, 81 files | `3c02bba06a5f835df40b93c72ed52c4b168e9385a2d4f0498d10d33ed9b706fc` |

The folder hash covers every file under the design folder: each file's path from the folder's parent with forward slashes (so every path starts with `tdd-workflow/`), a newline, then the file's bytes, in sorted path order. All four were recomputed from the design folder after the run and match. `tasks.json` and `criteria.json` in this folder are byte copies and can be checked against the first two lines. `fixtures/` is a byte copy of the design's 76 fixture files. The folder hash cannot be recomputed from this folder, because the layout here differs: the design text is inside this README, and the answer key has moved out of `private/`.

Recorded by the staging manifest before the run, and covered by the folder hash:

| What | sha256 |
|---|---|
| `answer-key.json`, published here unchanged from `private/answer-key.json` | `d2135e01d01c4c3f3733dc2c612c40e6eee816dbbd20d851484f3e135bd4c3be` |
| `skill.md`, the skill file the with-skill arm was given | `00f2e86d01f9d27ba832dcaf3371df6cec0e0a483a110bc47fd4e96d476c6611` |
