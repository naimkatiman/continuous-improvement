# Evals

Two kinds of eval live here. They answer different questions, and neither answers the other's.

| Kind | Question | Where | Runs in `npm test` |
|---|---|---|---|
| Routing | Does a realistic prompt reach the right skill by the words in its description? | [`cases/`](cases/), one file per skill | yes |
| Behavioural | Does an agent act differently with the skill than without it? | [`be-ambitious/`](be-ambitious/README.md) | no |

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
- **It does not show that a skill changes behaviour.** It never loads a skill or runs an agent. Whether the skill does anything once loaded is the behavioural eval's question.
- **The prompts are ours.** They were written by the maintainers as a sample of how people ask. They are not a measurement of it.

It is still worth running because the failure it catches is real and cheap to fix: a description written in the skill's own terms ("TRIM findings", "debug leftovers") with none of the words a user types ("over-engineered", "API keys").

### Run it

```bash
npm run eval:routing                          # every skill; exits 1 on any failure
node bin/eval-routing.mjs --skill gateguard   # one skill, every prompt with its rank, score and top three
node bin/eval-routing.mjs --min-rank1 80      # the same run with a different rank-1 floor
```

`bin/eval-routing.mjs` is generated: run `npm run build` first if you changed anything under `src/`. A description edit needs no build, because the eval reads `skills/*.md`, the root `SKILL.md` and the optional plugin's `extras/skills/*.md` directly. The optional skills are ranked beside the default ones, because an agent with both plugins installed chooses among all of them.

The same checks run in `npm test`, in `test/skill-routing.test.mjs`. `--skill` judges that one skill only and ignores the rank-1 floor.

### Measured on 2026-12-01

22 skills (19 in the default plugin and 3 in `ci-extras`), 22 case files, 89 positive and 61 negative prompts, every prompt passing. The rank-1 rate is 74.2% (66 of 89). The floor is 72%: the rate measured when every skill first had a case file (77.1%) less five points, rounded down. It is the constant `RANK1_RATE_FLOOR_PCT` in [`src/lib/skill-routing-cases.mts`](../src/lib/skill-routing-cases.mts). Raise it when the rate rises. The most similar pair of descriptions is `grill-me` and `grill-with-docs` at 0.345.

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

1. Write the prompts before you run the ranker, in the words a user would use, and do not reword one afterwards only to make it pass.
2. Do not copy a phrase from the description into a prompt, or from a prompt into the description. Three shared words in a row is the line we have held so far.

### When a prompt fails

Run `node bin/eval-routing.mjs --skill <name>` and read the top three for the failing prompt. It is usually one of four things:

| What you see | What it means | What to change |
|---|---|---|
| The skill scores zero or near it | The description has none of the prompt's words. It describes the mechanism and not the request. | The description: add the words users say, where they are true of the skill, and cut mechanism words to keep the length. |
| Another skill wins on a word that is central to its own job | That description is broad. A "Not for merging" clause still scores as a match for "merge". | The other description: say the exclusion without the trigger word, or name the skill that does own it. |
| The winner got there on an incidental word | Noise. Check the word is a real topic word first. | Usually the description, by giving the right skill a stronger word. Extend the stop list only for a word that names no topic. |
| The prompt reads oddly, or really is another skill's job | The case is wrong. | The case file, and say why in the commit. Do not delete a realistic prompt because it fails. |

A real defect in the stemmer or the tokenizer gets a unit test in `src/test/skill-routing.test.mts` first, then the fix.

Descriptions are loaded into every session, so keep the total length about the same when you edit one.

## Behavioural eval

[`be-ambitious/`](be-ambitious/README.md) holds the one with-and-without comparison measured in this repository today. It gives the same tasks to fresh agents twice, once with the skill and once without, and a separate agent grades the opening message blind. Its README states the method, the result and the limits, including that it does not show the work came out better.

It is run by hand and is not part of `npm test`: it needs a model, and its replies differ from run to run.
