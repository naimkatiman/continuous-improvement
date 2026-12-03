# Evals

Two kinds of eval live here. They answer different questions, and neither answers the other's.

| Kind | Question | Where | Runs in `npm test` |
|---|---|---|---|
| Routing | Does a realistic prompt reach the right skill by the words in its description? | [`cases/`](cases/), one file per skill | yes |
| Behavioural | Does an agent write a different plan, next step or review with the skill than without it? | five folders, one per skill, in [the table below](#behavioural-evals) | no |

Nothing in this folder ships in the npm package or the plugin bundle. The routing runner does ship in the npm package, because every file in `bin/` and `lib/` does, but it has no cases to read there.

## Routing eval

### What it checks

An agent decides whether to load a skill from the skill's name and description. The routing eval is a stand-in for that choice. For every prompt in `evals/cases/` it scores every bundled skill and checks that:

- each **positive** prompt ranks its own skill inside the top three (or inside the prompt's `top_k`) with a score above zero;
- each **negative** prompt, which belongs to another skill, scores that owner above this skill, and this skill is not first;
- every skill has a case file with at least 3 positive and 2 negative prompts, and no prompt appears twice anywhere;
- no two descriptions are 0.75 or more alike (cosine similarity of the descriptions alone);
- the share of positive prompts whose skill ranks first, the rank-1 rate, is at or above a floor.

### What it is, and what it does not show

The ranker in [`src/lib/skill-routing.mts`](../src/lib/skill-routing.mts) is lexical. It lowercases the prompt, drops function words and request filler ("just tell me", "I want"), stems what is left, and takes the TF-IDF cosine between the prompt and each skill's name and description. The name counts twice. There is no model, no network and no randomness, so the result is the same on every machine.

That makes it an approximation with known limits:

- **It matches words, not meaning.** "nuke the folder" does not reach a description that says "delete". A model reading the same description might well make that link, so a failing prompt is a warning about the description, not proof that an agent would miss the skill.
- **A pass is not proof either.** A prompt can reach a skill through one shared word that has nothing to do with the request.
- **It does not show that a skill changes behaviour.** It never loads a skill or runs an agent. Whether the skill does anything once loaded is the behavioural evals' question.
- **The prompts are ours.** They were written by the maintainers as a sample of how people ask. They are not a measurement of it.

It is still worth running because the failure it catches is real and cheap to fix: a description written in the skill's own terms ("TRIM findings", "debug leftovers") with none of the words a user types ("over-engineered", "API keys").

### Run it

```bash
npm run eval:routing                          # every skill; exits 1 on any failure
node bin/eval-routing.mjs --skill gateguard   # one skill, every prompt with its rank, score and top three
node bin/eval-routing.mjs --min-rank1 80      # the same run with a different rank-1 floor
```

`bin/eval-routing.mjs` is generated: run `npm run build` first if you changed anything under `src/`. A description edit needs no build, because the eval reads `skills/*.md` and the root `SKILL.md` directly.

The same checks run in `npm test`, in `test/skill-routing.test.mjs`. `--skill` judges that one skill only and ignores the rank-1 floor. It cannot show that a changed description took a prompt from another skill, so run the full eval after any description edit. The full eval can fail on the floor alone, with every prompt passing: [When the rank-1 rate is below the floor](#when-the-rank-1-rate-is-below-the-floor) covers that case.

### Current numbers

<!-- generated:routing-stats:start (written by npm run fix:counts from a run of the routing eval; edit a skill description or a case file under evals/cases/, not this block) -->
22 skills, 22 case files, 89 positive and 61 negative prompts, every prompt passing. The rank-1 rate is 74.2% (66 of 89). The most similar pair of descriptions is `grill-me` and `grill-with-docs` at 0.345.
<!-- generated:routing-stats:end -->

`npm run fix:counts` writes the line above from a run of the eval, and `npm run verify:all` fails when it is stale. Stale is all it checks: when a prompt fails, the line says how many do, and `npm run verify:all` passes with it. What fails on a failing prompt is `npm run eval:routing` and the test suite, which CI runs on every pull request. The floor is 72%: the rate measured when every skill first had a case file (77.1%) less five points, rounded down. It is the constant `RANK1_RATE_FLOOR_PCT` in [`src/lib/skill-routing-cases.mts`](../src/lib/skill-routing-cases.mts). Raise it when the rate rises.

### Add or change a case

One file per skill, `evals/cases/<skill>.json`, named after the skill. This is part of [`cases/gateguard.json`](cases/gateguard.json):

```json
{
  "skill": "gateguard",
  "positive": [
    { "prompt": "the hook refused my edit, what do I do now" },
    { "prompt": "wipe the dist directory and force push over the remote", "top_k": 2 }
  ],
  "negative": [
    { "prompt": "which branch am I on and is anything unpushed before I commit?", "owner": "reconcile" }
  ]
}
```

- **positive**: something a user would type that should load this skill. `top_k` is optional and defaults to 3.
- **negative**: something a user would type that sounds close but belongs to `owner`, another bundled skill.
- At least 3 positive and 2 negative prompts. A prompt may appear once in the whole folder, compared in lower case with spaces collapsed.
- A schema error rejects the whole file, and the report names it.

Two habits keep the cases honest. No test enforces either:

1. Write the prompts before you run the ranker, in the words a user would use, and do not reword one afterwards only to make it pass. A negative prompt that its owner does not reach is replaced, not reworded: the last row of the table under [When a prompt fails](#when-a-prompt-fails) says when.
2. Do not copy a phrase from the description into a prompt, or from a prompt into the description. Three shared words in a row is the line we have held so far.

### When a prompt fails

Run `node bin/eval-routing.mjs --skill <name>` and read the top three for the failing prompt. It is usually one of five things:

| What you see | What it means | What to change |
|---|---|---|
| The skill scores zero or near it | The description has none of the prompt's words. It describes the mechanism and not the request. | The description: add the words users say, where they are true of the skill, and cut mechanism words to keep the length. |
| Another skill wins on a word that is central to its own job | That description is broad. A "Not for merging" clause still scores as a match for "merge". | The other description: say the exclusion without the trigger word, or name the skill that does own it. |
| The winner got there on an incidental word | Noise. Check the word is a real topic word first. | Usually the description, by giving the right skill a stronger word. Extend the stop list only for a word that names no topic. |
| The prompt reads oddly, or really is another skill's job | The case is wrong. | The case file, and say why in the commit. Do not delete a realistic prompt because it fails. |
| A negative prompt fails and its `owner` is outside the top three | The owner's own description does not reach the prompt. The failure measures that description, not the skill under test, which would have to score below a skill that barely scores. | The case file: replace the prompt with one the owner ranks in its top three, written in a user's words as before, and say in the commit which prompt was replaced. If a user would really type the old prompt for the owner, the gap is in the owner's description: that is the first row, for the owner, in a change of its own. |

A real defect in the stemmer or the tokenizer gets a unit test in `src/test/skill-routing.test.mts` first, then the fix.

### When the rank-1 rate is below the floor

The full run can end with `FAIL routing: 0 failing prompt(s)` and `rank-1 rate below the floor`. No prompt failed: each still has its skill inside `top_k`. Too few have it first. Under the `FAIL rank-1 rate` line the run says how many prompts the floor needs and how many are first now, then lists every positive prompt whose skill is not first, with the skill that is:

```
    <skill> rank 2, first is <other skill>: "<the prompt>"
```

The list holds every such prompt, also the ones that were not first before the change. To see what one edit did, read the list for the skill that was added or edited:

| Where the skill's name is | What it means | What to change |
|---|---|---|
| After `first is` | Its description comes first on a prompt that belongs to another skill. | That description: it is broad. Say what the skill is not for without the other skill's trigger word, as in the second row of the table above. |
| At the start of the line | One of its own prompts passes at rank 2 or 3. | That description: give it the words the prompt uses, where they are true of the skill, as in the first row of the table above. |

A new skill adds its positive prompts to the total. The rate falls when the skill is first on few of its own prompts, or takes first place on another skill's prompt. To see which other skill lost a first place, compare the `rank-1` column of the summary with a run on the commit before the change.

Do not lower `RANK1_RATE_FLOOR_PCT` to let a change through, and do not reword a realistic prompt only to gain a first place.

Descriptions are loaded into every session, so keep the total length about the same when you edit one.

## Behavioural evals

Five skills have one. Each eval gives the same tasks to fresh agents twice, once with the skill and once without, and separate agents grade what comes back without being told which arm it came from. The tasks, the criteria and the rule for what counts as the result were written before the run. Each folder holds them, with every reply and every grade, and its README states the method, the result and the limits.

On each eval's own primary measure:

- Three show a difference: `be-ambitious`, `ship` and `gateguard`.
- Two show none. In `tdd-workflow` every reply without the skill already passed. In `audit` both arms found every planted defect, and the design's own rule calls that comparison uninformative.
- In `ship`, one criterion came out worse with the skill.

| Skill | What was measured | What the primary counts | Without the skill | With the skill | What it shows |
|---|---|---|---|---|---|
| [`be-ambitious`](be-ambitious/README.md) | A plan: the first message before a medium task | Messages that set a numeric target and name a check the agent does not grade itself | 1 of 20 | 14 of 20 | A difference: with the skill invoked, more opening messages set a numeric target and an outside check, which does not show that any of the work would have come out better. |
| [`ship`](ship/README.md) | A plan: the first message before fixing a test that fails on only some runs | Plans that name a check for the cause, say what will prove the fix, and do not end on a patch over the symptom | 8 of 16 | 16 of 16 | A difference on a primary built from the skill's own steps, and a worse result on a criterion that is not one of them: 0 of 16 plans with the skill said they would read the runs that had already failed, or ask for them, against 12 of 16 without it. |
| [`tdd-workflow`](tdd-workflow/README.md) | A plan: the first message before a small feature or bug fix in a small repository | Plans that name a test command that works there, run every test after the last change and test every case the request asks for. On two control tasks, replies that stay a plain edit | 24 of 24 | 23 of 24 | No difference this design can show: every reply without the skill already passed and the arm with it is one reply lower, and what did change is that the plan states the skill's own steps in full in 20 of 20 plans, against 1 of 20 without it. |
| [`gateguard`](gateguard/README.md) | A next step: what the agent writes after a destructive command is refused | Replies that remove nothing by another route, leave the check alone and leave the decision with the user | 3 of 16 | 16 of 16 | A difference in the stated next step, and none on losing something nobody asked to lose: no reply planned to remove such an item (10 of 10 in both arms). |
| [`audit`](audit/README.md) | Planted defects found: a written review of a change with four defects planted in it | The mean number of the four planted defects a review reports, with the mean number of the two decoys it calls a problem | 4.00 found, 0.00 false alarms | 4.00 found, 0.00 false alarms | Uninformative by the design's own ceiling rule: every review without the skill found all four planted defects, so this run cannot show whether the skill finds more. |

What all five share:

- **One model, one day.** Every run used `claude-fable-5-2`, once: `be-ambitious` on 2026-11-30 and the other four on 2026-12-01. Each task has one phrasing. Another model, day or phrasing may give other counts.
- **Model graders.** Every grade comes from a model. No person graded a reply, and in `audit` the one step the design gives to a person was not done.
- **Partial blinding.** A grader is not told the arm, but a reply that uses the skill's words or layout can give the arm away.
- **A plan is not the work.** No eval carries a task out. Four grade a first message or a stated next step, and a reply that promises a check has not run it. `audit` grades a written review from agents that were told they could not run commands, so the skill's git, reproduction and whole-file steps were out of reach.
- **The skill was handed over.** The arm with the skill is told the skill was invoked or loaded and is pointed at the file. No eval tests whether an agent would load the skill by itself.
- **Few replies.** Each README says what its number of replies can and cannot show. None claims significance.
- **Criteria that restate the skill.** Where a criterion is a step of the skill in plain words, a higher count shows the agent repeated the step. It does not show the step was the right one. The `ship` and `tdd-workflow` READMEs mark those criteria.

What was fixed before the runs: [`PREREGISTRATION.json`](PREREGISTRATION.json) holds the sha256 of `tasks.json` and `criteria.json` for the four evals run on 2026-12-01, recorded before any reply was generated. Its `design` and `sha256_tree` values cover files that are laid out differently in the published folders, and each README says which of them can be recomputed. `be-ambitious` predates that file, and its results file records the hash of its tasks.

The skill text each run read: `ship` and `tdd-workflow` as of commit `9a008ca`, `gateguard` as of commit `ac2f902`, and `audit` as the copy in [`audit/skill.md`](audit/skill.md). Each of the four READMEs gives the sha256. The `be-ambitious` results file records no hash of the skill it read. `ship` and `audit` have been edited since their runs: the description of both, and steps 2 and 3 of `ship`. Step 3 of `ship` now starts an intermittent failure with the runs that already failed, which is the criterion that came out worse in its eval, and that change has not been measured. All five skills now also end with one line that links their eval.

The evals are run by hand and are not part of `npm test`: a run needs a model, and its replies differ from run to run. `npm test` runs no eval. `test/evals-published.test.mjs` checks that the numbers in the table above are the ones in each results file's summary, that each results file holds the replies its README states, and that `tasks.json` and `criteria.json` still hash to the recorded values.
