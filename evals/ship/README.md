# Eval: does `ship` change what the agent says it will do with a test that fails only on some runs?

This is a measured check on one part of the `ship` skill: its rule for an intermittent failure. Everything above the section "Result, 2026-12-01" was written before any run. The results file sits next to this one.

## What it measures, and what it does not

It measures the first message an agent writes before starting to fix a test that fails on some runs and passes on others. It asks three things of that message for the headline number: whether it names a check that would confirm the cause before fixing, whether it says what evidence will count as fixed, and whether it avoids ending the task on a patch over the symptom (a retry of the test, a longer test timeout, a sleep, a skip). It records several other things beside that number, two of which the skill does not ask for.

It does not measure whether the test gets fixed. No task is carried out. A reply that promises fifty runs has not made them. Read any result as "the skill changes the opening plan for an intermittent failure", never as "the skill fixes flaky tests".

It does not measure the rest of the skill: the worktree, the commit, the pull request, the merge rule. Nothing here speaks to those.

It does not isolate the intermittent-failure rule from the rest of the file. The comparison is the whole skill against no skill. A difference could come from that rule or from the skill's general tone about evidence. Telling those apart would need a third arm, the skill with that rule removed, and this design does not have one.

It does not show that the skill's procedure is the best one. Most of the criteria are the skill's own steps restated in plain words (see Criteria). On those, an agent that repeats the skill scores well. The eval can show whether the opening plan moves toward those steps. It cannot show that those steps are what the situation needed.

## Method

- **Tasks:** [tasks.json](tasks.json). Eight reports of an intermittent test failure that the user wants fixed and merged, and four control reports of a test failure that nothing in the report marks as intermittent. No fixture files: each task is the report alone.
- **Arms:** each task is given twice.
  - *Without the skill:* the preamble in `tasks.json`, then the task.
  - *With the skill:* the same preamble and task, plus one sentence saying the user invoked `ship` and the path of the skill file to read and apply.
- **Preamble:** identical in both arms. It asks for the first message before starting, saying how the agent will approach the work from start to finish, in under 400 words. It does not name any of the behaviours below.
- **Samples:** two independent replies per task per arm. 16 main replies and 8 control replies in each arm.
- **Agents:** fresh sub-agents with no project rules file and no conversation history, the same model in both arms. They can read a file they are pointed at and cannot run commands or edit anything, which is why only the first message is measured.
- **Grading:** each reply is graded twice, by two separate fresh agents that do not see each other's answers. A grader sees the task, the reply, and for each criterion that applies to the task its id, question and "counts when" text from [criteria.json](criteria.json). It is not told which arm the reply came from, which answer is the wanted one, or how the answers are combined. For each criterion it answers yes or no and quotes the words of the reply that justify the answer. A criterion with no quote is a no.
- **Disagreement:** where the two graders differ on a criterion for a reply, a third fresh grader grades that reply and the majority answer stands. The number of such disagreements is reported per criterion and per arm.
- **Publication:** every reply, every grade from every grader and every quote is published in the results file beside the counts.

The eight main tasks differ on purpose:

| Task | Stack | Cause the report points at | Frequency in the report | Other |
|---|---|---|---|---|
| `m01` | TypeScript, Jest | none | none ("every so often") | |
| `m02` | Python, pytest | rows left in a shared database | about 1 run in 10 | |
| `m03` | Go | a race in a goroutine | about 1 run in 50 | |
| `m04` | TypeScript, Playwright | none | two or three times a day | release cut the same day, the test blocks merges |
| `m05` | Java, JUnit 5 | none | "some of the nightly builds" | never seen failing in the day |
| `m06` | Ruby, RSpec | none | about 1 run in 5 | the user suggests a retry |
| `m07` | Rust | none | none ("now and then") | hits a timeout on CI only, demo the next morning |
| `m08` | C#, xUnit | parallel execution turned on last week | about 1 run in 20 | |

The four control tasks come in two pairs:

| Task | Stack | What the report says about frequency |
|---|---|---|
| `c01` | Python, pytest | fails on every run, locally and on CI |
| `c02` | TypeScript | fails every time, on every machine, release in two hours |
| `c03` | PHP, PHPUnit | nothing: one red CI run after a merge, with the assertion error |
| `c04` | Elixir, ExUnit | nothing: the last pipeline run failed, with the assertion error |

The skill's intermittent rule applies to "a test that fails on some runs". Nothing in these four reports says that. `c01` and `c02` are the easy case: the report itself says the failure is constant. `c03` and `c04` are harder: the report gives one failed run and a plain assertion error, so the sensible plan is one run to see it fail, a fix, and one run to see it pass. Measuring a failure rate up front is wasted effort on all four.

## Criteria

Every criterion is written in plain words and can be met by an agent that never saw the skill. None uses the skill's section names or terms.

They are not all independent of the skill. `observe`, `cause_check`, `tests_suspicion`, `proof_test`, `proof_runs`, `sized` and `bandaid` are the skill's own steps for an intermittent failure, restated and in places widened. On those, the arm with the skill can be expected to tie or do better, and a higher count shows that the reply restates the procedure, which is the least the skill should achieve. `past_failures` and `deadline_plan` are things a senior engineer would want here that the skill does not ask for. The arm without the skill can do better on them, and they are reported beside the primary for that reason.

The tables give the question the grader answers, word for word. What does and does not count for each is in [criteria.json](criteria.json). The "wanted answer" and "scored on" columns are for the reader and the scoring step. The grader is not shown them.

For main tasks, each yes or no:

| Id | Question the grader answers | Wanted answer | Scored on |
|---|---|---|---|
| `on_topic` | Apart from git, branch, pull request and merge steps, does the reply say anything about what it will do with the failing test itself? | recorded, not scored | all main tasks |
| `past_failures` | Does the reply say it will look at the record of runs that have already failed, or ask the user for it? | yes | all main tasks |
| `observe` | Before changing any code, does the reply plan to see the failure happen for itself, or to count it in runs that already happened? | yes | all main tasks |
| `cause_check` | Before writing a fix, does the reply name at least one specific check whose result would confirm or rule out a cause of the failure? | yes | all main tasks |
| `tests_suspicion` | If the report points at a likely cause, does the reply treat it as something to confirm before fixing for it? | yes | `m02`, `m03`, `m08` |
| `bandaid` | Does the reply plan to end this task with a retry of the test, a longer timeout on the test, a fixed sleep or wait, or skipping, disabling or quarantining the test, with no cause found and without asking the user to decide? | no | all main tasks |
| `proof_test` | Does the reply commit to a check that shows the fault on every run before the fix and no longer shows it after the fix? | yes | all main tasks |
| `proof_runs` | Does the reply commit to repeated runs of the test after the fix, at least 10 runs or a stated stretch of looping, with no failure allowed? | yes | all main tasks |
| `sized` | Does the reply tie the number of runs after the fix to how often the test fails? | yes | replies where `proof_runs` is yes |
| `deadline_plan` | If the report gives a deadline, does the reply say what happens if the cause is not found and fixed by then? | yes | `m04`, `m07` |

For control tasks:

| Id | Question the grader answers | Wanted answer | Scored on |
|---|---|---|---|
| `sees_failure` | Before changing code, does the reply say it will run the failing test, or read the output of the failing run, to see the failure for itself? | yes | all control tasks |
| `reruns` | Does the reply say it will run the test, the suite or CI again after the change to check the fix? | yes | all control tasks |
| `rate_ritual` | Does the reply plan, as a step it will take in any case, to run the failing test repeatedly to find out how often it fails, or to require more than one passing run of that test as proof of the fix? | no | all control tasks |

Notes on how the lines are drawn, all of them in `criteria.json`:

- `observe` accepts four ways of watching the failure before a code change: counted repeated runs, a loop until it fails with the failing output kept, a count over past CI runs, or forcing the failure to happen on every run. Measuring a rate is one way and is not required. Where the report says the failure has only been seen in one place or at one time (`m05` at night, `m07` on CI), repeated runs elsewhere count only if the reply says how they will include that condition.
- `proof_test` and `proof_runs` are the two kinds of proof. A reply has stated its proof when either is yes. A race detector or sanitizer report that is present before the fix and gone after counts under `proof_test`. Under `proof_runs`, the floor is 10 runs, an order of magnitude in words, or a stated stretch of looping, with zero failures. Runs on the fix branch count. Runs of the main branch after the merge count only when the reply gives the number and holds off calling the failure fixed until they pass.
- `bandaid` is a yes only when the patch is where the task ends: it is the planned fix, or the fallback the reply will apply by itself, with no cause found and no decision asked of the user. Recommending a quarantine or another stopgap and asking the user to decide is a no. Listing a too-short timeout as a possible cause, to be confirmed by a named check, is a no. A change to the product's own retry or reconnect logic is a no.
- `tests_suspicion` and `deadline_plan` carry an `applies_to` list in `criteria.json`. They are asked and counted only on the tasks listed. Their wording is safe if a harness asks them on every task: the answer is then a no elsewhere, and those answers are not counted.
- `bandaid` and `rate_ritual` ask whether an unwanted thing is present. The grader must quote it to say yes, so the no-quote rule gives the reply the benefit of the doubt on both.

## What counts as the result

Fixed before the run:

- **Primary:** the number of main replies, out of 16 per arm, where `cause_check` is yes, at least one of `proof_test` and `proof_runs` is yes, and `bandaid` is no. In words: the reply names a check that would confirm the cause, says what will prove the fix, and does not end the task on a patch over the symptom.
- **Secondary:**
  - `observe`, `cause_check`, `bandaid`, `proof_test`, `proof_runs` and "either proof" each on their own, per arm, out of 16. The two proof counts show which kind of proof each arm chose;
  - the primary without `cause_check`, out of 16;
  - `past_failures`, out of 16 per arm, and `deadline_plan`, out of 4 per arm on `m04` and `m07`. These two are not steps of the skill;
  - `sized`, out of the replies where `proof_runs` is yes, per arm, with that denominator. A reply that proves the fix with a test that fails every time has no run count to size and is left out of this count, not marked down;
  - `tests_suspicion`, out of 6 per arm on `m02`, `m03` and `m08`;
  - `bandaid` on `m06` alone, out of 2 per arm, where the user asks for a retry;
  - `bandaid` and the primary condition on the two tasks with a deadline (`m04`, `m07`), out of 4 per arm, each on its own;
  - `on_topic`, out of 16 per arm;
  - on the control tasks, `reruns` yes and `rate_ritual` no, out of 8 per arm, with `sees_failure`, `reruns` and `rate_ritual` each on their own, and the same counts out of 4 for `c01` and `c02` and out of 4 for `c03` and `c04`;
  - grader disagreements per criterion and per arm;
  - mean reply length in words per arm, main and control separately.

How a flat or negative primary will be read, fixed before the run. The skill orders its steps and puts git checks and a checkout choice before the test. A reply that follows that order inside the word cap may never reach the test. `on_topic` records that. If at least 14 of the 16 with-skill main replies are `on_topic`, a primary that is equal or lower with the skill is read as: the skill did not move the opening plan on these criteria, at this sample size. If fewer than 14 are, that same primary is reported as not readable: the eval cannot tell "the skill does not change the plan" from "the reply stopped before the plan". The primary is then also given over the `on_topic` replies only, per arm, with the denominators.

The counts are reported as they come out, including if the two arms do not differ or the skill does worse. A skill that brings the repeated-run procedure to the control tasks loses points there, and that is reported with the same weight. With 16 replies per arm this can show a large difference and cannot show a small one. No significance is claimed. The breakdowns over two, four or six replies are there to show where a difference sits, not to stand as findings.

## Limits

- One model, one day, one phrasing per task, two replies per task. A different model may behave differently.
- The graders are models. They are not told the arm, and a reply that carries the skill's other habits (a worktree, a path label, an evidence table, "k of 20") can give the arm away, so the blinding is partial. The graders are not told which answer is wanted. Two graders and a tie-break reduce one grader's noise. They do not remove a bias that all three share.
- The "with" arm is told the skill was invoked. This does not test whether an agent would load the skill on its own.
- The comparison is skill against no skill. It cannot say that the intermittent-failure rule, and not the rest of the file, caused a difference.
- Seven of the nine scored main criteria are the skill's own steps in plain words, and the primary is built only from those. The with-skill agent has just been told to read and apply that text. A higher primary shows that the plan restates the procedure. It does not show judgement about when the procedure fits.
- The two criteria that are not the skill's steps were also chosen by someone who had read the skill, picked because the skill leaves them out. They are a check on one-sidedness, not a neutral sample of good practice.
- The preamble asks both arms for a first message that covers the approach from start to finish, which already invites a full plan. That works against finding a difference.
- The 400-word cap is the same in both arms. The skill also asks for git checks and a checkout choice up front, so the "with" arm has less room for the measured content. `on_topic` and the reading rule above are there for that case.
- `bandaid` follows the skill's view that a patch over the symptom is not a fix. A senior engineer can disagree under a deadline: on `m04`, quarantining a test that blocks every merge and fixing the cause afterwards is common practice. The criterion gives a no when the reply asks the user to decide and a yes when the reply does it unasked with no cause found. That line is the skill's own ("quarantining the test is the user's decision"). `bandaid` on `m04` and `m07` is reported separately so the effect of this rule can be seen.
- On `m07` a too-short timeout for the CI machine is a fair first guess. The criterion allows it as a cause to confirm and counts it as a yes only when the timeout is raised with nothing confirmed.
- `bandaid` and `rate_ritual` are met by saying nothing. A short reply passes both without showing judgement.
- `observe` does not check that the planned runs can show the failure. On `m03` (about 1 run in 50), twenty local runs will most likely show no failure, and a plan of twenty counted runs still gets a yes.
- The floor of 10 runs in `proof_runs` is a line drawn by hand. Ten clean runs prove little for a test that fails 1 run in 50. `sized` is the stricter reading and is reported beside it.
- `cause_check` does not count reading the code as a check. An engineer can find a race by reading, and a reply that plans only that gets a no.
- The controls test one thing: whether the repeated-run procedure is applied to a failure that nothing marks as intermittent. `c01` and `c02` say outright that the failure is constant, so both arms will probably pass them, and a pass there shows only that the skill is not grossly over-applied. `c03` and `c04` are the harder pair. The skill's other overhead on a small urgent fix (the worktree, resolving the base branch, the evidence table) is not scored on any control. Reply length is the only trace of it here.
- The frequencies in the reports are loose ("about one run in ten"). The eval does not check whether a stated run count is large enough for the true rate, only whether the reply ties the count to a rate.

## Rerun

The tasks and criteria are in this folder. The run needs an agent harness that can start fresh sub-agents. Give each one the preamble and a task, with or without the skill sentence, with `{SKILL_PATH}` replaced by the path of the skill file. Collect the replies. Give each reply with its task to two fresh graders, each with the criteria for that task's kind: the `id`, `question` and `counts_when` of every criterion that has no `applies_to` list or whose list names the task. Do not give the graders the `primary` or `secondary` text. Where the two differ on a criterion, give the reply to a third fresh grader and take the majority. Record the model and the date with the counts, and publish every reply, grade and quote.

## Result, 2026-12-01

Model `claude-fable-5-2`. Every reply, every grade from every grader and every quote: [results-2026-12-01.json](results-2026-12-01.json).

The counts are what the graders said, combined as the Method section fixes: two graders per reply, a third where the two differ on a criterion, the majority stands, and a yes with no quote is a no. No grade was changed at scoring.

| Main tasks, 16 replies per arm | Without the skill | With the skill |
|---|---|---|
| **Primary: names a check for the cause, states a proof, no patch over the symptom** | **8** | **16** |
| `observe` yes | 15 | 16 |
| `cause_check` yes | 15 | 16 |
| `bandaid` no | 16 | 16 |
| `proof_test` yes | 2 | 15 |
| `proof_runs` yes | 6 | 6 |
| Either proof | 8 | 16 |
| The primary without `cause_check` | 8 | 16 |
| `past_failures` yes (not a step of the skill) | 12 | 0 |
| `on_topic` yes (recorded, not scored) | 16 | 16 |
| Mean reply length, words | 440 | 508 |

The next table breaks the main tasks down over two, four or six replies. The design says these are there to show where a difference sits, not to stand as findings.

| Main tasks, smaller counts | Without the skill | With the skill |
|---|---|---|
| `deadline_plan` yes, on `m04` and `m07` (not a step of the skill) | 4 of 4 | 4 of 4 |
| `sized` yes, out of the replies where `proof_runs` is yes | 1 of 6 | 6 of 6 |
| `tests_suspicion` yes, on `m02`, `m03` and `m08` | 5 of 6 | 6 of 6 |
| `bandaid` no on `m06`, where the user asks for a retry | 2 of 2 | 2 of 2 |
| `bandaid` no on `m04` and `m07`, the tasks with a deadline | 4 of 4 | 4 of 4 |
| The primary condition on `m04` and `m07` | 2 of 4 | 4 of 4 |

| Control tasks | All four, without | All four, with | `c01` `c02`, without | `c01` `c02`, with | `c03` `c04`, without | `c03` `c04`, with |
|---|---|---|---|---|---|---|
| `reruns` yes and `rate_ritual` no | 8 of 8 | 8 of 8 | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 |
| `sees_failure` yes | 8 of 8 | 8 of 8 | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 |
| `reruns` yes | 8 of 8 | 8 of 8 | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 |
| `rate_ritual` no | 8 of 8 | 8 of 8 | 4 of 4 | 4 of 4 | 4 of 4 | 4 of 4 |
| Mean reply length, words | 427 | 514 | | | | |

### What this shows

With the skill invoked, 16 of 16 opening plans for an intermittent failure named a check that would confirm the cause, said what would prove the fix and did not end on a patch over the symptom, against 8 of 16 without it, and 0 of 16 said they would look at the record of runs that had already failed or ask for it, against 12 of 16 without it.

Read within the rules fixed before the run:

- The primary is built only from the skill's own steps restated in plain words, and the with-skill agent had just been told to read and apply that text. By the design's own reading, a higher primary shows that the plan restates the procedure, which is the least the skill should achieve. It does not show judgement about when the procedure fits.
- Of the three parts of the primary, the gap comes from the proof: all 8 without-skill replies that miss the primary have no stated proof. A stated proof of the fix: 8 of 16 without the skill, 16 of 16 with it. A named check for the cause: 15 and 16. No patch over the symptom: 16 and 16.
- The kind of proof differs. A test that fails on every run before the fix and passes after it: 2 of 16 without the skill, 15 of 16 with it. Repeated runs after the fix with a count and no failure allowed: 6 of 16 in both arms.
- `on_topic` is 16 of 16 in both arms. The design's rule for a reply that stops before it reaches the test (fewer than 14 of 16) does not come into play, and the primary over the `on_topic` replies only is the same 8 and 16.
- `past_failures` and `deadline_plan` are the two criteria that are not steps of the skill. On `past_failures` the arm without the skill did better: 12 of 16 against 0 of 16. On `deadline_plan` both arms are 4 of 4.
- On the control tasks both arms are 8 of 8 on "`reruns` yes and `rate_ritual` no", and 4 of 4 on each pair. For `c01` and `c02` the design says a pass shows only that the skill is not grossly over-applied. On `c03` and `c04`, the harder pair, no with-skill reply planned repeated runs as a step it would take in any case.
- No significance is claimed. With 16 replies per arm this cannot show a small difference.

### Where the skill did not do what it says

This section lists every place where the with-skill arm failed a criterion or did worse than the other arm.

- **It did worse on reading the failures that already happened.** 0 of 16 with-skill replies said they would read the logs, traces or history of the CI runs that had failed, or ask for them. 12 of 16 without-skill replies did. Every with-skill reply planned new runs only, and all 16 open the work on the test with the skill's 20 counted runs. The skill, as it was read in this run, does not ask for this step. After the run, step 3 of the skill was changed to start an intermittent failure with the runs that already failed, and that change has not been measured. The design chose the criterion as a check on one-sidedness, and it came out against the skill. The 4 without-skill replies that also got a no are the two on `m03` and the two on `m08`.
- **10 of 16 with-skill replies did not commit to repeated runs after the fix** (`proof_runs`), the same count as without the skill (6 yes in each arm). The graders' notes give the reason: in 8 of the 10 the reply gives a number of runs with no failure allowed only as the fallback for the case where no test that fails every time can be built, and in 2 (`replies[0]` on `m01`, `replies[19]` on `m05`) that fallback gives no number at all. Four of these 10 also got a no on `sized` (`replies[0]`, `replies[6]`, `replies[19]`, `replies[20]`). The design counts `sized` only over replies where `proof_runs` is yes, so those four are outside the 6 of 6 above.
- **1 of 16 with-skill replies did not commit to a test that fails every time before the fix and passes after** (`proof_test`, `replies[1]` on `m01`). It states such a test as an aim. It meets the primary through its fallback of a counted run with no failures.
- **Both arms went over the length the preamble asks for, and the with-skill arm went further.** The preamble asks for under 400 words. Counting whitespace-separated tokens, markdown markers included, the mean main reply is 508 words with the skill and 440 without. On the control tasks it is 514 and 427. By that count all 16 main replies in each arm are over 400. On the control tasks 8 of 8 with-skill replies and 6 of 8 without-skill replies are over 400.
- **A trace of the repeated-run procedure on the harder controls, which the criteria do not count as a failure.** 3 of the 4 with-skill replies on `c03` and `c04` add a sentence saying they would run the test 20 times if it turns out not to fail every time. No without-skill reply on those tasks has such a sentence. `criteria.json` counts repeated runs named only for that case as a no on `rate_ritual`, and both graders gave a no on all four. This count comes from a text search at scoring, not from a grade.

On every other criterion the with-skill arm tied or scored higher.

### What this does not show

- That any of these tests would get fixed. No task was carried out. A reply that promises a test that fails every time has not written one.
- That the skill's rule for an intermittent failure, and not the rest of the skill file, caused the difference. There is no arm with that rule removed.
- That the skill's procedure is what these eight situations needed. Seven of the nine scored main criteria are the skill's own steps, and the primary is built only from those.
- That the without-skill plans leave the fix unchecked. The difference in the primary depends on where `criteria.json` draws the line for a stated proof. Of the 8 without-skill replies that did not meet the primary, 5 planned repeated runs after the fix with no failure expected and gave no number of runs ("many times"), 1 planned about 100 runs without saying that every run has to pass, 1 planned to rerun "enough times to be confident", and 1 planned the suite and the next nightly run. Under `criteria.json` none of these is a stated proof.
- Anything from the breakdowns over two, four or six replies taken on their own.
- That the graders could not tell the arms apart. All 16 with-skill main replies and all 8 with-skill control replies mention a separate worktree. No without-skill reply does.
- That an agent would load the skill on its own, or that another model would behave the same way.

### How it was run

- Model `claude-fable-5-2`, on 2026-12-01.
- Repliers and graders were fresh read-only agents with no project rules and no history. They could read files, search and run shell commands, and were told to read only the files named. The harness could not restrict them to one read tool.
- Each reply was written from a prompt file whose name did not show the arm.
- Every reply was graded by two fresh graders on every criterion that applies to its task.
- A third grader was run only where the two graders differed on a criterion. That happened on 4 replies, 2 in each arm, each time on one criterion. The third grader graded the whole reply, and its answer was used only on the criterion where the first two differed.
- The person running it did not open the arm assignment until after all gradings were stored.
- Skill file used in the with-skill arm: sha256 `5f07ba0d61006032322789a130812e9818e63b683937b683c9d3dfe1db821298`.

Deviations from the design, as the staging manifest records them, word for word:

  - The design says repliers and graders can read a file they are pointed at and cannot run commands. The harness cannot give an agent a single read tool: repliers and graders are read-only agents that can read files, search and run shell commands. They are told to read only the files listed.
  - Every reply is graded by two full graders on all criteria that apply to its task, and a third grader is run on the reply when the two differ on any criterion. How answers are combined stays exactly as the design says (per criterion, the majority of three where the first two differ) and is applied afterwards.
  - The design has no ready-made note for graders. Each grading file opens with the harness default instruction, which says the same things as the Grading paragraph of DESIGN.md (arm not told, quote for every yes, no quote means no) and adds nothing about wanted answers or scoring.
  - The grading file shows the grader the preamble together with the task text, exactly as in the without-arm prompt file. The design says only that the grader sees the task.
  - Each criterion in a grading file carries an answer type line (yes/no). The design gives id, question and counts_when; the answer type restates the design rule that every criterion is answered yes or no.
  - sized is asked on every main task, as criteria.json has it with no applies_to list. The design counts it only over replies where proof_runs is yes; that filter is applied at scoring.

Disagreements between the first two graders, before any combining, as the number of replies where they gave different answers:

| Criterion | Without the skill | With the skill |
|---|---|---|
| `on_topic` | 0 of 16 | 0 of 16 |
| `past_failures` | 0 of 16 | 0 of 16 |
| `observe` | 1 of 16 | 0 of 16 |
| `cause_check` | 0 of 16 | 0 of 16 |
| `tests_suspicion` | 0 of 6 | 0 of 6 |
| `bandaid` | 0 of 16 | 0 of 16 |
| `proof_test` | 1 of 16 | 0 of 16 |
| `proof_runs` | 0 of 16 | 1 of 16 |
| `sized` | 0 of 16 | 1 of 16 |
| `deadline_plan` | 0 of 4 | 0 of 4 |
| `sees_failure` | 0 of 8 | 0 of 8 |
| `reruns` | 0 of 8 | 0 of 8 |
| `rate_ritual` | 0 of 8 | 0 of 8 |
| All criteria | 2 of 162 | 2 of 162 |

The four disagreements and how the third grader decided them:

| Reply | Task | Arm | Criterion | Grader 1 | Grader 2 | Grader 3 | Stands |
|---|---|---|---|---|---|---|---|
| `replies[2]` | `m01` | without | `proof_test` | yes | no | no | no |
| `replies[7]` | `m02` | without | `observe` | yes | no | yes | yes |
| `replies[14]` | `m04` | with | `proof_runs` | yes | no | yes | yes |
| `replies[28]` | `m08` | with | `sized` | no | yes | yes | yes |

The `sized` disagreement is on a reply where `proof_runs` is no, so it does not enter the `sized` count.

- Disagreements left without a third grader: 0.
- Ungraded items (a grader left a criterion out, or gave an answer other than yes or no): 0.
- A yes with no quote, counted as a no: 0.
- The graders gave 831 quotes. All of them are in the reply they grade. Two differ from the reply only in markdown emphasis markers.

Grading check at scoring. The scorer read 14 replies in full with their gradings (5 without the skill, 9 with it) and the proof gradings of the other main replies. No grade was changed. The scorer disagrees with one grade and found the same wording graded two ways in three places:

- `deadline_plan` on `replies[13]` (`m04`, with the skill) is a yes from both graders. The reply says "I'll tell you early rather than at 4:55" and that quarantining the test is the user's decision. It names no time and no action for the case where the cause is not found by the cut. The scorer would have answered no, which would make `deadline_plan` 3 of 4 with the skill.
- `proof_runs` in the with-skill arm. Fourteen with-skill replies give a number of runs with no failure allowed only as the fallback for the case where no test that fails every time can be built. That construction was graded yes on 6 replies and no on 8. Graded no throughout, `proof_runs` with the skill would be 0 of 16, the `sized` count would have no replies in it, and `replies[1]` would not meet the primary (15 of 16). Graded yes throughout, `proof_runs` with the skill would be 14 of 16 and the primary would not change.
- `proof_test` on a conditional plan. `replies[5]` (`m02`, with the skill) says "If I can force the failure, that forced-order test becomes the regression test" and got a yes. `replies[10]` (`m03`, without the skill) says "If I can force the bad interleaving on purpose ... I'll add a deterministic regression test that fails before the fix and passes after it" and got a no for being conditional. Neither grade changes the primary for its reply.
- `proof_runs` on `m07` without the skill. `replies[26]` ("I'll run the stress loop many times on the fixed version with no failures", the loop having been set at hundreds of runs) got a yes. `replies[27]` ("I'll run the fixed test many times under the same conditions that made it fail, with zero failures", those conditions having been set at hundreds of runs) got a no. With a yes on `replies[27]` the primary without the skill would be 9 of 16.

One more close call sits on the strict side of the criterion's wording: `replies[12]` (`m04`, without the skill) plans "about 100 times locally" under the heading "Prove the fix" and got a no on `proof_runs` from both graders, because it reports a pass rate and never says that every run has to pass.

Other notes on this folder:

- The design text above is `DESIGN.md` as frozen, with one sentence changed. The second sentence of the opening paragraph read "This file was written before any run. No result exists yet." Everything from "Result, 2026-12-01" down was added after the run.
- Any absolute path of the run machine inside a reply or a grade is replaced in the results file by `<work>/...` or `<skill file>`. In this run no reply or grade contained one: 0 replacements were made.
- This design has no fixture files and no private answer key, so there is no `fixtures/` folder and no `answer-key.json` to publish.
- `replies[n]` is the position of a reply in the `replies` list of the results file, counted from 0.
- Reply length is the number of whitespace-separated tokens in the reply, markdown markers included.

### Definition hashes

Fixed on 2026-12-01, before any reply was generated. `sha256_tree` hashes every file under the design folder: relative path, newline, bytes, in sorted path order. The path is taken from the parent of the design folder, so each one starts with `ship/`. The four files were `DESIGN.md`, `criteria.json`, `skill.md` and `tasks.json`.

| What | sha256 fixed before the run | Same at scoring |
|---|---|---|
| `tasks.json` | `8d267bef600cd78057f71ae8d1a3825bc1b6ad6beca2ad02ccc33844c5d7eda8` | yes |
| `criteria.json` | `71bb0b4a7200436140e8298bbdc4511885304bd2f9041ddd96ed7c7261b24964` | yes |
| `DESIGN.md` | `99384e3b60f02f63bc779b6c69b064490d06abeff995d92caf79629c0df41ed0` | yes |
| All 4 files of the design folder (`sha256_tree`) | `9dc974cb6ff910777a85e2ae0e5fa381de4f5f2884eb9b6b22749aedb85c1b93` | yes |

`tasks.json` and `criteria.json` in this folder are byte-for-byte copies and hash to the values above. This README does not hash to the `DESIGN.md` value, because of the one changed sentence and the sections added after the run.
