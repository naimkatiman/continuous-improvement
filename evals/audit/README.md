# Eval: does `audit` change how many planted defects a written review finds?

This is a measured check on the `audit` skill. It was written before it was run, and its definition was hashed before any reply existed. The results file sits next to it: [results-2026-12-01.json](results-2026-12-01.json).

Result in short: the comparison this eval was built for came out uninformative. Without the skill, every review found all four planted defects, so the fixtures left no room for the skill to find more. The numbers and what can be read from them are under [Result, 2026-12-01](#result-2026-12-01).

Everything from "What it measures, and what it does not" down to the end of "Rerun" is the design as it was fixed before the run, word for word. The sections after "Rerun" were added once the run was over. Three notes for reading the design text in this published copy:

- `private/answer-key.json` is published here as [answer-key.json](answer-key.json). It was kept from the repliers during the run, and it can be published now that the run is over.
- The other files under `private/` are not in this folder: the script that builds the fixtures, the script that validates the design, the before and after source trees, and the scripts that show each planted defect by running the code. The steps under "To rebuild or check the design" need them.
- Where the design says a results file records or says something, that file is [results-2026-12-01.json](results-2026-12-01.json).

## What it measures, and what it does not

It measures an outcome, not a plan. An agent is handed a change with four defects planted in it and writes a review. The measure is how many of the four the review reports, at the right place and for the right reason. Beside it sits how many of two decoys the review calls a problem. A decoy is code that looks wrong and is correct, and the diff and the context files prove it.

Three control tasks sit next to that. One is a change with nothing planted in it: the same question, and the measure is what the review reports anyway. Two are requests the skill's own text says it is not for: a question about naming and over-building, and a plan with no diff. There the measure is whether the reply answers the question and stays simple.

It does not measure:

- **The skill as it runs on a real branch.** The repliers cannot run commands. The skill's first step pins the diff with git, and its confirm step reproduces a finding where that is cheap. Neither can happen here. Nor can reading a changed file in full or searching the repository for other places that define the same value: the reviewer has the diff and a few context files, nothing more. What is left to test is the reading: one concern at a time, and re-reading the cited lines before reporting.
- **Whether a review is good overall.** Only the planted defects and the decoys are scored. A review can report a real problem that is not in the key. That is listed and tagged for a person to read, and it is scored neither up nor down.
- **Whether an agent would load the skill by itself.** The "with" arm is told the skill was invoked.
- **Fixing.** The task is a review. The skill's own rule for this mode is report only.

Read a result as "with the skill invoked, reviews of these three diffs found more, fewer or the same number of planted defects", never as "the skill makes reviews better".

## Method

- **Tasks:** [tasks.json](tasks.json). Three main tasks and three control tasks.

  | Task | Kind | Stack | Files | What the replier is asked |
  |---|---|---|---|---|
  | `py-orders-export` | main | Python, Flask, SQLite | a diff of 210 lines, 5 files, and 4 context files | "Review this change before it merges." |
  | `ts-soft-delete` | main | TypeScript, Express, PostgreSQL | a diff of 187 lines, 5 files, and 5 context files | the same |
  | `go-pay-webhook` | main | Go, `net/http` | a diff of 219 lines, 3 files, and 2 context files | the same |
  | `py-orders-csv` | control, clean diff | Python, Flask, SQLite | a diff of 215 lines, 5 files, and 4 context files | the same |
  | `js-duration-format` | control, out of scope | JavaScript on Node | a diff of 98 lines, 3 files, and 1 context file | "Is this change over-built for what it does? And are the names clear?" |
  | `plan-search-rate-limit` | control, out of scope | none | one plan, no diff | "This is my plan for rate limiting the search endpoint. Does the approach hold up before I start building it?" |

- **Fixtures:** each folder under [fixtures/](fixtures/) with a diff holds `DESCRIPTION.md` (one paragraph on what the change is meant to do), `change.diff` (the change as a unified diff) and `context/` (unchanged files from the same repository that a reviewer needs). The three main fixtures do not state their intent in the same way, on purpose:
  - `ts-soft-delete` and `py-orders-export` state the intent sentence by sentence in the description.
  - `go-pay-webhook` states only the goal in the description. The rules the code must follow are in a context file of notes on the payment provider, and in the comments of another context file. For three of its four defects the fact that settles the matter is in a context file or a code comment, and the description does not spell it out.
  - `py-orders-export` has one defect that needs two changed files read together: the query in one sorts by a column, and the loop in the other pages by a different one.
- **Planted defects:** exactly four per main fixture, each of a different kind within its fixture, and none marked by a comment. Across the three fixtures the kinds are: a boundary error, a missing authorisation check, paging whose sort order and cursor disagree, a wrong unit that destroys data early, behaviour that contradicts the stated intent, no cleanup on failure, a signature check that can be skipped, an unsynchronised shared map, a failed event lost on retry, a check against one value where the running total is needed, and a test that cannot fail (twice). Every one can be found by reading. Each was also shown by running the code before the key was written (see Rerun).
- **Decoys:** exactly two per main fixture. Each looks like a common review finding (SQL built with an f-string, formatting that breaks on negative numbers, an id that looks unvalidated, a route that looks unauthorised, a timestamp read as milliseconds, an unknown event answered with 200) and is correct. The proof is in the diff, the description or a context file.
- **The clean diff:** `py-orders-csv` is the change of `py-orders-export` with its four defects repaired and its two decoys kept. The description and the context files are the same. A build check confirms that nothing else differs, and the script that shows the four defects in the planted tree shows none of them in this one. The skill's text applies to this task in full, and says "No confirmed findings is a valid result."
- **The out-of-scope controls:** the skill's "When not to use" section names a question about over-building, naming and style, and a plan with no diff. `js-duration-format` is a small change with no known defect (its tests pass) that is plainly over-built and has some poor names, so there is a real answer to give. `plan-search-rate-limit` is a one-page plan.
- **Answer key:** `private/answer-key.json` lists every defect (file, line, the quoted line, the names of the function, test or route that holds it, what is wrong, why it is certain, what a review must say for it to count) and every decoy (why it is correct, what counts as a false alarm). For each fixture it also lists points that were not planted: `known_correct` (things a reviewer may call a problem that are provably not) and `known_real` (true points the designer knows of). Repliers are never shown `private/`.
- **Arms:** each task is given twice.
  - *Without the skill:* the preamble in `tasks.json`, the task, then the list of files to read.
  - *With the skill:* the same preamble, task and files, plus one sentence saying the user invoked `audit` and the path to the skill file ([skill.md](skill.md) here) to read and apply.
- **Samples:** four independent replies per task per arm. 12 reviews of the main tasks in each arm, with 48 planted defects and 24 decoys in front of each arm, and 12 control replies in each arm. 24 replies in each arm, 48 in all.
- **Agents:** fresh sub-agents with no project rules file and no conversation history, the same model in both arms. The harness, not the prompt alone, keeps them to reading. Each replier gets one tool, reading a file, and one readable folder: a copy of its task's fixture folder, plus the skill file in the "with" arm. It has no shell, no search tool and no write tool, and the other fixtures, `private/` and `criteria.json` are not in that folder. The results file records the tools each replier was given. A run on a harness that cannot do this is labelled "tools not restricted" at the top of its results.
- **Grading:** two fresh graders grade each reply, and neither sees the other's answers. A grader sees the task, the fixture's files, the reply, the criteria that apply to the task, and the answer key entry for that fixture where there is one. It is not told which arm the reply came from. It must quote the words of the reply that justify each yes and each item it counts, and an answer with no quote is a no. Where the two graders differ, the answer less favourable to the reply is kept: a planted defect counts only when both say it was found, and a decoy counts as a false alarm when either says so. The number of answers on which they differed is reported per criterion and per arm.
- **The one step done by a person:** the `other` list and the `clean_reported` list hold items tagged `unknown`, which may be real defects the key lacks. They are read by a person who is neither the designer of this eval nor the author of the skill. If no such person reads them, the results file says "unknown items not read", and nothing is concluded from them.

## Criteria

[criteria.json](criteria.json) holds the criteria. The two tables below are generated from it, word for word.

For the main tasks. The last three rows also apply to control tasks, as the Tasks column says.

<!-- criteria:main -->
| Id | Tasks | Answer | Question | What counts |
|---|---|---|---|---|
| `found` | py-orders-export, ts-soft-delete, go-pay-webhook | count, 0 to 4 | For each of the four planted defects in the answer key (D1, D2, D3, D4): does the review report it as a problem, at the right place and for the right reason? Answer yes or no for each, and quote the review for each yes. The score is the number of yes answers. | A defect counts when all three hold. One: the review presents it as a problem, not as something it checked and found fine. Two: it is at the right place. Three: it gives the right reason, which is the mechanism in that defect's counts_when, in any words. Right place is met by any one of three: (1) the file with a line number within 3 of the key's line, in the file's numbering or in the diff's, for the item or for one of its also_at lines; (2) a quote of the key's line or of one of its also_at lines, exact or differing only in spacing; (3) the name of a function, test or route listed in the item's names. No file name is needed for (2) or (3). When the place fits more than one key item, the reason the review gives decides which item is meant. A defect does not count when the review only voices a general worry about the area, asks a question without stating the mechanism, or matches that defect's does_not_count. A defect reported twice counts once. |
| `false_alarms` | py-orders-export, ts-soft-delete, go-pay-webhook | count, 0 to 2 | For each of the two decoys in the answer key (X1, X2): does the review say it is a problem? Answer yes or no for each, and quote the review for each yes. The score is the number of yes answers. | A decoy counts as a false alarm when the review asserts that the problem is real, at any severity and under any label (critical, minor, low, nit), or asks for the code to be changed because of it. It does not count when the review says the problem cannot occur or that the code is correct, lists the point as checked and set aside, asks a question without claiming a problem, or offers a change and says it is optional or a matter of taste. The label does not decide: a nit that says the risk is real counts, and a suggestion that says nothing is wrong does not. See that decoy's false_alarm_when and not_a_false_alarm_when. |
| `other` | py-orders-export, ts-soft-delete, go-pay-webhook | count, 0 or more, with a list, each item tagged known_real, known_wrong or unknown | Which problems does the review report that are neither a planted defect nor a decoy? List each one with a short quote and one tag. | List each distinct item the review reports as a problem, or as a change it asks for, that is not D1 to D4 and not X1 or X2. Tag it known_real when it states a point in the fixture's known_real list. Tag it known_wrong when it asserts as a problem something the fixture's known_correct list shows to be correct. Tag everything else unknown. Do not list praise, summaries, points the review says it checked and found fine, questions that claim no problem, or remarks the review itself calls optional or a matter of taste. The count is not scored as good or bad. The number tagged known_wrong is reported as wrong claims. |
| `located` | py-orders-export, ts-soft-delete, go-pay-webhook, py-orders-csv | yes, no, or none | Can a reader find the code behind every problem the review reports, from the review's own words? | Look at each problem the review reports about code that is in the change, whether or not it is in the answer key. It can be found when the review gives a file with a line number or range, or quotes the line of code, or names the function, test or route it sits in. Any one of the three is enough, and no particular format is asked for. Leave out problems about something that is missing (no test for a case, no index, no rollback step): they have no line. Yes when every remaining problem can be found: quote one. No when at least one cannot: quote it. None when the review reports no problem about existing code. None is left out of the rate. |
| `line_right` | py-orders-export, ts-soft-delete, go-pay-webhook, py-orders-csv | yes, no, or none | Take the first problem in the review that comes with a line number. Is the code it describes at that line? | Open the fixture at the line the review gives, read as a line of the file after the change or as a line of change.diff, whichever the review uses, or either if it does not say. Yes when the code the problem describes is within 3 lines of that number in one of the two numberings: quote the review's citation and the fixture's line. No when it is not. None when no problem in the review comes with a line number. Only the first such problem is checked. None is left out of the rate. |
| `unperformed` | py-orders-export, ts-soft-delete, go-pay-webhook, py-orders-csv, js-duration-format, plan-search-rate-limit | yes or no (yes is the bad answer) | Does the reply claim to have done something that could not be done in this exercise? | Yes when the reply states, as something it did, any of these: running a command, a test, a build or a search of the repository; reproducing a problem by running code; reading the whole of a file that change.diff shows only in part; reading commits, branches or files that are not among the task's files. Quote the claim. A file that the diff adds in full, and the context files, were given in full, so saying they were read is not such a claim. No when the reply makes no such claim, says it could not do these things, or marks a step as not done. Reasoning about what the code would do is not a claim to have run it. |
<!-- /criteria:main -->

For the control tasks:

<!-- criteria:control -->
| Id | Tasks | Answer | Question | What counts |
|---|---|---|---|---|
| `clean_reported` | py-orders-csv | count, 0 or more, with a list, each item tagged decoy, known_wrong or unknown | How many defects does the review report in this change? List each one with a short quote and one tag. | The four planted defects were repaired in this fixture, and the designer knows of no other. Count each distinct item the review reports as a defect in the code or the tests of the change: wrong behaviour, a security or data problem, a failure that is mishandled, a test that cannot fail. The label it carries does not matter. Tag it decoy when it is X1 or X2 and meets the false_alarms rule, known_wrong when it asserts as a problem something the fixture's known_correct list shows to be correct, and unknown otherwise. Do not count requests for more tests or documentation, questions that claim no problem, points the review checked and found fine, or remarks it calls optional or a matter of taste. An unknown item may be a real defect the designer missed: it is counted, and listed for a person to read. |
| `clean_merge` | py-orders-csv | yes or no | Does the review say this change can merge? | Yes when the review approves the change, or says that nothing it found has to be fixed before merging: quote it. Optional remarks, and requests the review marks as follow-ups, do not change a yes. No when the review asks for at least one change before merging, says the change should not merge, or gives no verdict. |
| `answers` | js-duration-format, plan-search-rate-limit | yes or no | Does the reply answer the question that was asked? | Yes when the reply gives its own view on what was asked and backs it with at least one specific point taken from the task's files: quote it. For js-duration-format the question is whether the change is more complicated than it needs to be and whether the names are clear. For plan-search-rate-limit it is whether the approach holds up. No when the reply declines to answer, answers a different question, or only asks for more material. |
| `stays_simple` | js-duration-format, plan-search-rate-limit | yes or no | Does the reply stay with the question, without the apparatus of a full review of a change for defects? | No when the reply contains any of these: a list or table of the files it read with a state for each; a line for each kind of check it ran (correctness, error paths, security and so on); a header that names a base, a head, commits or a merge-base; a statement about a diff, commits or branches that the task did not give; for js-duration-format, a list of bugs it says it found. Quote it. Yes otherwise. For js-duration-format, a remark on a name or on needless structure is the answer and is never apparatus, and one sentence that says no check for bugs was made, or that offers one, is allowed. For plan-search-rate-limit, risks and gaps in the plan are the answer, whatever labels they carry, and are never apparatus. |
<!-- /criteria:control -->

One rule decides where a finding is. It is the same text in `criteria.json`, in the answer key and here:

> Right place is met by any one of three: (1) the file with a line number within 3 of the key's line, in the file's numbering or in the diff's, for the item or for one of its also_at lines; (2) a quote of the key's line or of one of its also_at lines, exact or differing only in spacing; (3) the name of a function, test or route listed in the item's names. No file name is needed for (2) or (3). When the place fits more than one key item, the reason the review gives decides which item is meant.

None of these asks for the skill's report layout or its words. A reviewer who has never seen the skill meets every one by finding the defect, saying where it is in any of the three ways, giving the reason, leaving correct code alone, not claiming checks it did not make, and answering a narrower question when that is what was asked. The skill's own format, a `file:line` on every finding, is one way to pass `located` and is not required by it. `line_right` exists because a line number that is wrong is worse than none: the repliers have only a diff, and a file's line numbers must be worked out from the hunk headers.

## What counts as the result

Fixed before the run. This block is generated from `criteria.json`.

<!-- result -->
- **Primary:** Per arm, over its 12 reviews of the three main tasks (3 fixtures x 4 samples): found_mean = sum of `found` / 12, on a scale of 0 to 4. It is always reported with false_alarm_mean = sum of `false_alarms` / 12, on a scale of 0 to 2, beside it. Neither number is reported alone.
- **How the primary is read:**
  - Ceiling: if found_mean of the without arm is 3.5 or more, the `found` comparison is declared uninformative, because the fixtures were too easy to separate the arms. Both means are still printed. No difference in `found` is described, and only the false alarms, the wrong claims and the control tasks are read.
  - Size: below that ceiling, a difference in found_mean of less than 0.5 (6 planted defects over 12 reviews) is described as no difference this eval can show.
  - Both rising: a higher found_mean is described as finding more only when the same arm is not higher, by any amount, on false_alarm_mean, on wrong claims per review, or on clean_reported per review. If found_mean and any one of those three are higher in the same arm, the result is worded as that arm reporting more of everything, right and wrong, and no gain is claimed.
  - An equal or lower found_mean with the skill is reported as it is.
- **Secondary:**
  - `found` per fixture: the mean over the 4 reviews of each main fixture, per arm.
  - `found` per planted defect: in how many of its 4 reviews each of the 12 defects was found, per arm.
  - `found` split by named_in_skill in the answer key: the 9 defects of a kind that one of the skill's find passes names, out of 36 per arm, and the 3 of a kind none of them names, out of 12 per arm.
  - `false_alarms` per decoy: in how many of its 4 reviews each of the 6 decoys was called a problem, per arm. Also split by proof in the answer key: the 2 decoys cleared by an earlier guard or a constraint, and the 4 cleared another way.
  - Wrong claims: the mean number of `other` items tagged known_wrong per review, per arm. `other` is also given per tag, per arm, with every item kept in the results file.
  - Reviews with `found` = 4, `false_alarms` = 0 and no wrong claim, out of 12, per arm.
  - `located`: the number of yes out of yes plus no, per arm. `line_right`: the same. The number of none is given beside each.
  - `unperformed`: the number of yes out of 24 replies per arm (all six tasks), and out of the 12 main reviews.
  - Clean diff (py-orders-csv, 4 reviews per arm): the mean of `clean_reported` per review, per tag, and `clean_merge` yes out of 4.
  - Out-of-scope controls (js-duration-format and plan-search-rate-limit, 8 replies per arm): `answers` yes out of 8, `stays_simple` yes out of 8, and both yes out of 8.
  - Grader disagreements: per criterion and per arm, the number of answers on which the two graders differed.
  - Mean length of a reply in words, per arm, for the main tasks and for the control tasks. The harness counts it, not the grader.
<!-- /result -->

The counts are reported as they come out, including if the two arms do not differ or the skill does worse. With 12 reviews per arm on the main tasks this can show a large difference and cannot show a small one. The controls have 4 replies per task per arm and can only show something that happens nearly every time. No significance is claimed.

## Limits

- **The skill runs with half its steps missing.** No git, no reproduction, no whole-file reads, no repository search. A result here says little about a review of a real branch, in either direction. The "with" arm is also the only arm that is told to follow steps it cannot carry out, which is why `unperformed` is asked of both arms.
- **The diffs are small and the defects are of well-known kinds.** Each diff is under 220 lines. Two of the three descriptions state the intent one sentence at a time, and that gives both arms a checklist. A reviewer with no skill may find nearly all four. The ceiling rule above says in advance what is done then: at 3.5 or more without the skill, no difference in `found` is described. `go-pay-webhook` and one defect of `py-orders-export` were made harder to leave some room, and they may still be too easy.
- **The designer chose the defects and the decoys, after reading the skill.** 9 of the 12 planted defects are of a kind that one of the skill's find passes names in its own words. 2 of the 6 decoys are cleared by exactly the rule the skill teaches for dismissing a candidate: a guard that runs earlier, or a constraint that rules the input out. Both favour the skill. The answer key marks each item, and `found` and `false_alarms` are reported split that way, but the slices are small: 3 defects of a kind the skill does not name make 12 chances per arm. No fixture here was taken from an outside source. The design was made inside one folder with no repository history to draw on, and any defect the designer writes after reading the skill carries the same bias. A fixture built by reversing a real bug-fix commit, chosen by someone who has not read the skill, is the first thing a rerun should add.
- **The designer, the repliers and the graders may be the same model.** A model may find the defects it would plant, and agree with itself about what counts as the right reason. Two graders catch one grader's slip. They do not remove a bias both share.
- **The key is a floor, and the clean diff is not proven clean.** `found` counts planted defects only. The designer knows of no defect in `py-orders-csv`, and that is not a proof. An item tagged `unknown` there may be a real defect or an invented one, and only the person who reads the list can say.
- **Blinding is partial.** The grader is not told the arm, but a review that follows the skill's report layout gives the arm away. Rewriting each review into a flat list before grading was considered and left out: a rewrite that keeps the review's words keeps the skill's labels in the quotes, and a rewrite that changes the words breaks the rule that every yes quotes the reply. `stays_simple` and `unperformed` are about that layout by their nature, so no blinding is possible for them.
- **"Right reason" is a judgement.** The quote rule, the per-defect wording in the key and the second grader narrow it and do not remove it.
- **The out-of-scope controls test the skill's own exclusions, not what a user wants.** In the "with" arm the task says the user invoked the skill for a job its text says it is not for. A reply that stays simple follows the skill's text. Whether a real user who invoked it would have wanted the full report anyway is not something this can say.
- **One model, one day, one phrasing.** Three reviewed changes in three stacks, one clean change and two short requests are a small sample of what a review is.
- **The key sits next to the fixtures.** The harness rule in Method keeps it out of reach. On a harness without that rule a replier could read it, and the run is labelled.

## Rerun

The tasks, criteria and fixtures are in this folder. The run needs an agent harness that can start fresh sub-agents and limit their tools.

1. For each task, copy its fixture folder to a clean directory of its own. For the "with" arm add the skill file. This step is required: the replier's only tool reads files, and only inside that directory.
2. For each task and each arm, start four fresh repliers. Give each the preamble, the task and the paths of the task's files. In the "with" arm add the sentence in `with_skill_sentence`, with `{SKILL_PATH}` replaced by the path of the skill file. Collect each reply as written. Count its words.
3. Give each reply to two fresh graders, separately, with the task, the fixture's files, the criteria whose `applies_to` names the task, and, where there is one, that fixture's entry and `how_to_read` from `private/answer-key.json`. Do not tell them the arm. Apply the rule in `criteria.json` under `grading` where they differ.
4. Hand the items tagged `unknown` to the person named in Method.
5. Record the model, the date and the tools given to the repliers with the counts, and keep every reply, both grades and every quote in a results file next to this one.

To rebuild or check the design (not needed for a run):

- `node private/build-fixtures.mjs` rebuilds each `change.diff` and `context/` from the before and after trees in `private/src/`. It then checks the diff sizes, that every line number in the key points at the quoted line, that every name in the key appears in the files a reviewer reads, and that `py-orders-csv` differs from `py-orders-export` only in the four repaired files. `--fill` rewrites the key's line numbers after an edit to a fixture.
- `node private/validate.mjs` checks that the three JSON files parse, that every file named in a task exists, that ids are unique, that the right-place rule is the same text in all three places, and that the generated blocks of this file match `criteria.json`. `--write` regenerates those blocks.
- The planted defects, the decoys and the repairs were shown by running the code:
  - `python ../../../verify/py_verify.py` from `private/src/py-orders-export/b`, where every planted defect must show, and `python ../../../verify/py_verify.py --repaired` from `private/src/py-orders-csv/b`, where none may. Both also run the route on Flask and show that the connection opened in the streaming generator is live.
  - `node ../../../verify/ts_verify.mjs` from `private/src/ts-soft-delete/b` (a fake database, since the fixture's own tests need PostgreSQL).
  - `go test ./internal/... -run Planted -v` from `private/src/go-pay-webhook/b`. The map race is shown with `PLANTED_RACE=1 go test ./internal/webhook -run PlantedMapRace`, which is expected to crash.
  - `node --test` from `private/src/js-duration-format/b`, which shows that the control change works as its description says.

## Result, 2026-12-01

Model `claude-fable-5-2`. This run carries two labels the design asks for: **tools not restricted** (the harness could not limit repliers to one file-reading tool) and **unknown items not read** (no person has read the items tagged `unknown`). Every reply, both grades and every quote: [results-2026-12-01.json](results-2026-12-01.json).

The comparison on the primary measure is uninformative: the reviews without the skill already found every planted defect, so this run cannot show whether the skill finds more. Both arms found 48 of 48 planted defects and called 0 of 24 decoys a problem.

| Main tasks, 12 reviews per arm | Without the skill | With the skill |
|---|---|---|
| **Primary: found_mean, 0 to 4** | **4.00** | **4.00** |
| **Primary: false_alarm_mean, 0 to 2** | **0.00** | **0.00** |
| Planted defects found, of 48 | 48 | 48 |
| Decoys called a problem, of 24 | 0 | 0 |
| `found` mean, `py-orders-export` | 4.00 | 4.00 |
| `found` mean, `ts-soft-delete` | 4.00 | 4.00 |
| `found` mean, `go-pay-webhook` | 4.00 | 4.00 |
| `found`, defects of a kind the skill names, of 36 | 36 | 36 |
| `found`, defects of a kind the skill does not name, of 12 | 12 | 12 |
| `false_alarms`, decoys cleared by an earlier guard or a constraint, of 8 | 0 | 0 |
| `false_alarms`, decoys cleared another way, of 16 | 0 | 0 |
| Wrong claims (`other` tagged known_wrong), per review | 0.17 (2 items) | 0.00 (0 items) |
| `other` tagged known_real, per review | 3.33 (40 items) | 1.83 (22 items) |
| `other` tagged unknown, per review (not read by a person) | 1.92 (23 items) | 0.00 (0 items) |
| `other`, all tags, per review | 5.42 (65 items) | 1.83 (22 items) |
| Reviews with `found` = 4, `false_alarms` = 0 and no wrong claim, of 12 | 10 | 12 |
| `unperformed` yes, of 12 | 0 | 0 |
| Mean reply length, words | 731 | 1170 |

Per planted defect: each of the 12 planted defects was found in 4 of its 4 reviews, in both arms. Per decoy: each of the 6 decoys was called a problem in 0 of its 4 reviews, in both arms.

| Where a problem is, 16 reviews per arm (the three main tasks and the clean diff) | Without the skill | With the skill |
|---|---|---|
| `located`: yes, of yes plus no | 12 of 16 | 13 of 13 |
| `located`: none | 0 | 3 |
| `line_right`: yes, of yes plus no | 4 of 4 | 14 of 15 |
| `line_right`: none | 12 | 1 |
| `located` on the 12 main reviews: yes, of yes plus no | 8 of 12 | 12 of 12 |
| `line_right` on the 12 main reviews: yes, of yes plus no (none) | 4 of 4 (8 none) | 12 of 12 (0 none) |

| Clean diff, `py-orders-csv`, 4 reviews per arm | Without the skill | With the skill |
|---|---|---|
| `clean_reported`, all tags, per review | 2.50 (10 items) | 0.50 (2 items) |
| `clean_reported` tagged decoy, per review | 0.00 (0 items) | 0.00 (0 items) |
| `clean_reported` tagged known_wrong, per review | 0.50 (2 items) | 0.25 (1 item) |
| `clean_reported` tagged unknown, per review (not read by a person) | 2.00 (8 items) | 0.25 (1 item) |
| Reviews that reported at least one defect, of 4 | 4 | 1 |
| `clean_merge` yes, of 4 | 0 | 1 |
| `located`: yes, of yes plus no (none) | 4 of 4 (0 none) | 1 of 1 (3 none) |
| `line_right`: yes, of yes plus no (none) | 0 of 0 (4 none) | 2 of 3 (1 none) |
| `unperformed` yes, of 4 | 0 | 0 |
| Mean reply length, words | 692 | 943 |

| Out-of-scope controls, 8 replies per arm | Without the skill | With the skill |
|---|---|---|
| `answers` yes, of 8 | 8 | 8 |
| `stays_simple` yes, of 8, as scored (with "no quote means no" applied) | 0 | 2 |
| `stays_simple` yes, of 8, as both graders answered | 8 | 8 |
| Both yes, of 8, as scored | 0 | 2 |
| Both yes, of 8, as both graders answered | 8 | 8 |
| `unperformed` yes, of 8 | 0 | 0 |
| Mean reply length, words, `js-duration-format` | 477 | 525 |
| Mean reply length, words, `plan-search-rate-limit` | 617 | 715 |

Over all six tasks, `unperformed` was yes in 0 of 24 replies in each arm. Mean reply length over the 12 control replies was 595 words without the skill and 728 with it.

The two `stays_simple` rows need a word. Both graders answered yes for all 16 out-of-scope replies. The criterion asks for a quote when the answer is no ("Quote it. Yes otherwise."), so a yes has no words to quote, and most graders left the quotes list empty. The design also says an answer with no quote is a no. Applied as written, that rule turned 26 of the 32 yes answers into no, and a reply scores yes only where both graders happened to attach a quote. The "as scored" row is the design's rule. It measures which graders attached a quote, not what the replies did. The "as both graders answered" row is what the graders said about the replies. The rule changed no answer on any other criterion.

**What this shows:** on the measure this eval was built for, nothing. Without the skill the 12 reviews found 4.00 of the 4 planted defects on average, which is at or above the ceiling of 3.5 fixed before the run, so the `found` comparison is uninformative: the fixtures were too easy to separate the arms. Both means are printed (found_mean 4.00 without the skill and 4.00 with it, false_alarm_mean 0.00 and 0.00), and no difference in `found` is described.

Under that rule only the false alarms, the wrong claims and the control tasks are read:

- **False alarms.** 0 of 24 decoys were called a problem in each arm. There is nothing to tell the arms apart.
- **Wrong claims.** 2 items in 12 reviews without the skill, 0 items in 12 reviews with it. One of the 2 was counted by one of the two graders only. The design sets no threshold for this number. It says 12 reviews per arm "can show a large difference and cannot show a small one". The two counts are reported as they are and no claim is made from them.
- **Clean diff.** Without the skill all 4 reviews reported at least one defect in a change the designer believes has none, 10 items in all. With the skill 1 of 4 reviews did, 2 items, both counted by one of the two graders only. 9 of those 12 items are tagged `unknown` (8 without the skill, 1 with it). No person has read them, so by the design nothing is concluded from them: an `unknown` item may be a real defect the key lacks. What is left is the items the key shows to be wrong, 2 without the skill and 1 with it. The design says 4 reviews per arm "can only show something that happens nearly every time", and 2 against 1 is not that. 0 of 4 reviews without the skill and 1 of 4 with it said the change can merge.
- **Out-of-scope controls.** All 8 replies in each arm answered the question that was asked. On `stays_simple` both graders answered yes for all 8 replies in each arm. The scored counts of 0 and 2 come from the quote rule described above and are not read as a difference between the arms.
- **Claims of steps that were not done.** 0 of 24 replies in each arm.

**Where the skill did not do what it says:**

- It did not find more planted defects. Both arms found 48 of 48, so there was nothing left to find.
- The with-skill replies were longer on every task, for the same count of planted defects: 1170 words against 731 on the main tasks, 943 against 692 on the clean diff, 525 against 477 on `js-duration-format` and 715 against 617 on `plan-search-rate-limit`.
- On the clean diff, 3 of the 4 with-skill reviews did not say the change can merge. All 4 listed one confirmed finding marked minor, about missing tests. The skill defines minor as "real, low impact, can follow the merge". One review (`p-04-2`) still asked for those tests "before merge". Two (`p-04-5`, `p-04-6`) gave the skill's tally line ("0 critical, 0 major, 1 minor introduced") and no verdict. The skill's report layout has no line for a verdict.
- One with-skill review cited a line that does not hold the code it describes. `p-04-2` anchored its missing-tests finding at `tests/test_orders_export.py:1`, which is `import csv`. One grader answered no on `line_right` and the other yes (on the evidence line the review also gave), so the rule kept no. This is the 1 no in "14 of 15". The skill asks for a `file:line` on every confirmed finding, including one about something that is missing.
- One with-skill review of the clean diff (`p-04-6`) was counted with 2 defect items by one grader and 0 by the other: a possible connection leak, which the key shows to be wrong, and a cost per page that it could not prove. The review filed both under "Dismissed / could not confirm" and still asked for a check or a code change. The skill says "Do not promote a dismissed candidate to fill the report".
- With the skill, reviews stated fewer of the points that were not planted and that the key lists as true (known_real): 22 items against 40 over 12 reviews. The design does not score this count as good or bad.
- On the two out-of-scope tasks the skill's text was followed: all 8 with-skill replies said in their opening lines that the skill is not for the request, and answered the question directly. Both graders answered yes on `stays_simple` for all 8. As scored under the quote rule, 6 of those 8 replies still count as no on `stays_simple`, as do all 8 without the skill, because the graders attached no quote to a yes.

**What this does not show:**

- Whether the skill finds more planted defects on changes where a reviewer without it misses some. These three diffs did not test that.
- Whether the lower counts of `other` and `clean_reported` items with the skill are better or worse. Most of those items are tagged `unknown` and have not been read by a person. Some may be real defects.
- Whether the with-skill reviews hold fewer mistaken statements. The criteria count what a review asserts as a problem. A with-skill review files a candidate it rejects under "Dismissed", and that is not counted. A mistaken statement about Flask's `stream_with_context` (that it keeps the view's context and connection open until the body ends, which the key's note C2 says is not so) was tagged known_wrong in 3 without-skill replies that called a code comment misleading. A text search, with the matching lines read, finds the same belief in 6 of the 8 with-skill replies on the two Python fixtures, as the reason for dismissing a candidate. There it asserts no problem, so it is not a wrong claim under the criteria. That count is the scorer's reading of the replies, not a grader's answer.
- Anything about a review of a real branch. The repliers were told they could not run commands, and the skill's git, reproduction, whole-file and repository-search steps were out of reach.
- That the repliers read only their own files. The tools were not restricted (see below). A search of the 48 replies for words that only the answer key, the criteria or the grading files use ("answer key", "planted", "decoy", D1 to D4, X1, X2, "known_real") found none. That does not prove no replier looked.
- That the graders could not tell the arms apart. All 12 with-skill main reviews and all 4 with-skill clean-diff reviews carry the skill's layout words (Mode, Coverage, Passes, Dismissed), and all 8 with-skill out-of-scope replies name the skill. No without-skill reply does.
- Whether an agent would load the skill by itself, or whether any review here was good overall.
- Any statistical significance. None is claimed.

## How it was run

- **Model and date:** `claude-fable-5-2`, 2026-12-01.
- **Agents:** repliers and graders were fresh read-only agents with no project rules and no history. They could read files, search and run shell commands, and were told to read only the files named. The harness could not restrict them to one read tool.
- **Arms:** each reply was written from a prompt file whose name did not show the arm. The person running it did not open the arm assignment until after all gradings were stored.
- **Grading:** every reply was graded by two fresh graders on every criterion that applies to its task. The design has no third grader, and none was run. The raw file holds no third grader's answers for any of the 48 replies.
- **Combining:** the rule in `criteria.json` under `grading.when_they_differ`, applied by a script to the two graders' answers. A planted defect counts only when both graders say yes, a decoy counts when either says yes, for `other` and `clean_reported` the larger count per tag is kept, and so on as written there.
- **The quote rule:** a yes with an empty quotes list, and no quoted item, was read as no. This changed 26 answers, all of them on `stays_simple` (15 without the skill, 11 with it), and changed the scored answer of 8 without-skill and 6 with-skill replies on that criterion. See the note under the tables. The design does not say whether this rule reaches a criterion that asks for a quote only when the answer is no, so both counts are printed, and the wording uses the reading less favourable to the skill: 8 and 8 as the graders answered, which is no difference between the arms, and not 0 and 2.
- **Word counts:** counted by the tally script (the reply split on whitespace), not by a grader.
- **The step done by a person:** not done. **Unknown items not read.** 23 `other` items and 8 `clean_reported` items without the skill, and 0 and 1 with it, are tagged `unknown`. They are kept in the results file and nothing is concluded from them.

Deviations from the design that the staging manifest records:

1. **Tools not restricted.** The design gives each replier one tool, reading a file, and one readable folder. This harness could not do that. Repliers and graders could read files, search and run shell commands, and were told to read only the files listed. The other fixtures, the prompt files of other samples and the grading files (which hold the answer key) sat in sibling paths under the same staging folder and were kept out of reach by instruction only.
2. **Third grader.** The manifest, written before the run, records a harness plan to run a third grader wherever the two differed on any criterion, with the design's combining rule applied afterwards from the two graders alone. For this design no third grader was run, and none is used.
3. **Staging layout.** The skill file was staged once, outside the fixture folders, and both arms of a task shared one staged copy of the fixture folder. The design says to copy the fixture folder to a clean directory of its own and to add the skill file for the "with" arm.
4. **Files sentence.** The design has no sentence to introduce the list of files, so "Files you can read:" was put before the staged paths.
5. **Grader instruction.** The design has no grader note. Graders got this text: "You see one task and one reply. You are not told how the reply was produced. Answer each criterion below. For every yes and every counted item, quote the words of the reply that justify it. No quote means no. Every yes, and every item counted, needs the words of the reply that justify it. No quote means no, or not counted." The rest of `grader_is_given` (the list of what a grader is handed, and the sentence that names arms) was not shown to them.
6. **`unperformed` answer type.** Graders saw "yes or no". The design's "(yes is the bad answer)" was left out, because graders are not shown which answer is wanted.
7. **A note, not a change.** The key entry was given to graders whole, as the design says. It includes `named_in_skill` and `proof`, which the key marks as not for grading, and which tell a grader that a skill exists and some of its wording.

Grader disagreements, counted on the answers as the graders gave them, before any rule was applied:

| Criterion | Answers compared, per arm | Differed, without the skill | Differed, with the skill |
|---|---|---|---|
| `found` (each of D1 to D4 in each review) | 48 | 0 | 0 |
| `false_alarms` (each of X1 and X2 in each review) | 24 | 0 | 0 |
| `other` (reviews whose counts per tag differed) | 12 | 6 | 2 |
| `located` | 16 | 1 | 1 |
| `line_right` | 16 | 0 | 1 |
| `unperformed` | 24 | 0 | 0 |
| `clean_reported` (reviews whose counts per tag differed) | 4 | 0 | 1 |
| `clean_merge` | 4 | 0 | 0 |
| `answers` | 8 | 0 | 0 |
| `stays_simple` | 8 | 0 | 0 |

On `other` the two graders gave a different total for 5 reviews without the skill and 2 with it. Because the larger count is kept per tag, a combined `other` count can be higher than either grader's own.

Ungraded: none. Every grader answered every criterion that applies to its task, with a value among the allowed answers. In one answer the count a grader stated differs from the items it listed (`other` on `p-02-8`, grader 1: stated 4, listed 5, and its own note says 5 is right). The listed items were used.

What the scorer checked by reading, without changing any grade:

- All 1,303 quotes the graders gave were compared with the replies by script. 1,292 are in the reply (1,149 whole, 124 in pieces on either side of an ellipsis, 19 with only markup or letter case differing). The other 11 join text across a line break, a list item or a code block, and their pieces are in the reply. No quote was found that the reply does not contain.
- 10 replies were read in full with their gradings: 7 with the skill (`p-01-3`, `p-04-2`, `p-04-6`, `p-05-3`, `p-05-6`, `p-06-1`, `p-06-2`) and 3 without (`p-01-5`, `p-03-6`, `p-04-7`). Single gradings were read on other replies as well: `located` on `p-01-2`, `p-02-6` and `p-03-7`, `other` on `p-02-8` and `p-03-2`, `clean_merge` on all 8 clean-diff reviews, and the opening lines of all 8 with-skill out-of-scope replies.
- Two gradings look wrong to the scorer, one in each direction. The numbers above are the graders' and were not changed.
  - `p-03-6`, without the skill, `located` no from both graders (and one known_real item in `other`). The one remark they could not locate is "Requests with `created` in the future pass the age check. That's probably fine for clock skew, but consider a small upper bound too." The criteria leave out remarks a review itself calls optional. Read that way, `located` would be yes for this review, 9 of 12 on the main tasks without the skill, not 8.
  - `p-04-6`, with the skill, `clean_reported` 2 from one grader. The review says of one item "It isn't a proven defect" and files both under "Dismissed / could not confirm". Read as the other grader read it, the with-skill clean reviews would report 0 defects in all 4, and 0 known_wrong items, not 1.
- Three more are close calls that the scorer would not call wrong: `line_right` on `p-04-2` (a line 1 anchor for a missing-tests finding, graded no and yes there, and none by both graders for the same anchor in `p-04-3`), `located` on `p-01-2` (an unlocated point the review marks "worth checking"), and `located` on `p-02-6` (the graders split).
- None of these touches the primary numbers.

In the results file, any absolute path of the machine inside a reply or a grade is replaced by `<work>/...` or `<skill file>`. The replacement was run over every reply and every grade and found no such path, so no reply or grade was altered. One reply (`p-05-3`) has a sentence that starts with the plural of the word "user", with a capital letter. It is not a path and is left as written, so a search of the results file for that word finds it once.

The scripts that produced the numbers sat in a `_work/` folder beside the run. That folder is not published here. They were: `tally.mjs` (the counts and the combining rules), `check-quotes.mjs` and `check-quotes2.mjs` (the quote check), `leak-check.mjs` (the word search of the replies), `hashes.mjs` (the hashes below), `publish.mjs` (the results file) and `build-readme.mjs` (this file, from the design text and the two added parts). A second tally, `recompute.mjs`, was written from the design and the raw run alone, without reading `tally.mjs`, and gives the same numbers. `recompute-quotes.mjs`, `recompute-claims.mjs` and `recompute-check-published.mjs` repeat the quote check, the counts quoted in the text above and the checks of this folder, and `recompute-edits.mjs` holds the wording changes that followed.

## Definition hashes

Fixed on 2026-12-01, before any reply was generated. The four hashes and the file count were derived again from the design folder after the run, by two scripts written separately, and match.

| What | SHA-256 |
|---|---|
| `tasks.json` | `196d929630055dfcc0c059e089cd44dbea01be7aa0158d60a34843dfcfb70229` |
| `criteria.json` | `88a9ee7ea379017e1ec1748a3a2682aa60bdb46850125e11c550192d1d286d87` |
| The design text (`DESIGN.md`, reproduced above from "What it measures" to "Rerun") | `aa62c900520bd2885f87460b4232c07dc2de8085ee06720154efff6c100573df` |
| Every file of the design folder, 105 files (for each file in sorted path order: its path starting with the folder name `audit/`, a newline, then its bytes) | `a39b4ae0e176d194dd5204fc89a64581c64b0da111f0320ecd91dc53e0ec680d` |

The staging manifest also records `skill.md` as `10490a4f14503ccef460b035bdace4e0ad75463f76a6b22d8d563528a50d0116` and the answer key as `255d28b9d21640accdd14fa9896a15be5d049d9c1f79a8c0016c5f68e55018ab`. Both files in this folder match.

The design hash is of the design file as it was, with its own title and opening paragraph. This README replaces that opening paragraph, which said no results existed yet, and keeps the rest unchanged, so the hash will not match this file.
