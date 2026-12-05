# Search visibility for continuous-improvement.dev

Status: Built, not merged · Date: 2026-12-05

Owner's ask, 2026-12-05: "improve the visibility on the web search, AI search, SEO search". This file describes work that is already built, as two pull requests stacked on `main`, which stood one commit after release 3.32.2 when they were last rebased. The owner released three times on `main` while this was in review, and each time rewrote part of the home page. Where the owner wrote something, the owner's text stays (D7):

1. `ci/indexnow-at-release`: section C below, the release workflow's new step. It ships alone because `CONTRIBUTING.md` keeps CI changes out of product pull requests.
2. `feat/search-visibility-pages`: sections A and B, on top of it. Section D adds no file.

Every path named below as built exists on the branch that carries its section. A third pull request, the `/setup` command, is stacked on these two and has its own plan, `docs/plans/2026-12-05-setup-command.md`.

## Terms

- **The owner** owns the repository and its accounts (GitHub `naimkatiman`). **The lead** is the agent session the owner has open when a step is due.
- **The site**: `https://continuous-improvement.dev`, the static files in `docs/landing/`, served by Cloudflare Pages. A merge to `main` does not publish it. A release does, on its tag push ([docs/RELEASING.md](../RELEASING.md), "Landing page"). `docs/landing/hooks.html` is served at `/hooks`.
- **The release**: the first release tagged after `feat/search-visibility-pages` merges. The lead cuts it (runbook, section 2).
- **The zone**: the owner's Cloudflare configuration for the domain, where bot rules live.
- **The runbook**: [2026-12-05-rollout.md](2026-12-05-rollout.md), every step of merging, releasing and reading the outcome. **The review log**: [2026-12-05-search-visibility.review.md](2026-12-05-search-visibility.review.md), the test results and the review rounds. **The issue**: the GitHub issue "Search visibility reading", whose body is in the runbook, section 4.
- **The hook**: `hooks/gateguard.mjs`, which refuses a destructive shell command, or an edit of a file the session has not read, before it runs. **The support table**: the coding agents in `src/lib/agent-support.mts`. For 16 of its 19 the hook can refuse a tool call. **A skill** is an instruction file an agent loads by name, and `be-ambitious` is one of the project's.
- **The no-third-party rule**: no page of the site asks another host for a file, and the seven generated pages carry no script. It guards against a change to a doc that looks harmless where it is reviewed and is not harmless on the site: GitHub's view of a Markdown file strips active HTML, and a page rendered from that file would carry it. It is not a defence against someone who can commit to `main`.
- **IndexNow**: a protocol that tells Bing, Yandex, Seznam, Naver, Yep and the Internet Archive which addresses a site serves. It needs a key file at the site root. Google and Brave do not take part.
- **Live test**: the "live test of a URL" in Google Search Console or Bing Webmaster Tools, which fetches a page from that engine's own network. Only the owner can run one.

## Problem

AI search answers from web indexes. Three matter here: Bing's, which Microsoft's Copilot answers from, Google's, which Gemini and AI Overviews answer from, and Brave Search's, which Claude's web search answers from (Anthropic lists Brave Search among its subprocessors). Measured between 2026-12-01 and 2026-12-05, before any of this work was deployed:

| # | Probe | Result |
|---|---|---|
| P1 | 15 searches with Claude's web search tool, 7 naming the project and 8 by what the product does | The site, the repository and the npm page appear in none |
| P2 | `site:continuous-improvement.dev` on Brave Search, opened with the Playwright browser tool | No results |
| P3 | One search for "7 laws of AI agent discipline" with Claude's web search tool | A June copy at `naimkatiman.github.io/continuous-improvement` is the second result, under a retired title |
| P4 | The same `site:` query on Bing's index, read through Yahoo Search, which serves it | One result: `/`, under an old title. bing.com itself answered with a bot challenge, which the lead does not answer |
| P5 | The same on Google | Not read. google.com answered with a bot challenge |
| P6 | Fetches of `/` that might be turned away: with seven crawler user-agent names from a home connection, from GitHub's runners in five workflow runs, from Anthropic's network, and by Google's public Rich Results Test | None was turned away. Google's test reported "Crawled successfully", crawl allowed, indexing allowed, and listed `offers` as a missing optional field of the page's structured data |

The review log's section "The probes" has each probe's command and date. The causes, where **presence** means an index holds some address of the site and **ranking** means where a held address appears for a search:

| # | Cause | Acts on | Fixed by |
|---|---|---|---|
| 0 | The zone may turn crawlers away. No probe saw it. A fetch from Bing's or Brave's own network was not tested | Presence | Only the owner, in the zone |
| 1 | The site was one URL. No page was written to answer any one search | Ranking | A |
| 2 | The title named no agent and no kind of product. The description was 379 characters and named neither | Ranking | B, for the title. The description is the owner's (D7) |
| 3 | The first screen showed a headline and interface labels. Nothing in view said what the product is | Ranking | The owner, in release 3.32.2: a paragraph under the headline now says it |
| 4 | Nothing told Bing's side that the site exists or changed | Presence on Bing | C, and the owner's sitemap submission |
| 5 | Cloudflare rewrote one code sample into `[email protected]` with a dead link | What a crawler reads | B |
| 6 | A stale copy on GitHub Pages outranks the site (P3) | Ranking | D |
| 7 | The project is in none of the five curated lists the runbook names, and the site was never submitted to Google or Bing | Presence | Pull requests to those lists, and the owner's submissions |

Where the site is absent, the likeliest reason is that no crawler was led to it (causes 4 and 7). The code here can only act on Bing and Google. Nothing in it tells Brave anything, so for Brave, and for Claude's web search, the levers are the list pull requests and the redirect of the June copy, the one address of the project Brave is known to hold. Both wait on someone else: a list's maintainer, and the owner's word.

Section A is a bet that was not measured first (D2): no probe shows that a rendered copy of an existing doc ranks for its search.

## How we will know

One reading, written as one comment on the issue, in the first session the owner opens on or after the due date. The due date is 14 days after the day check S1 passed: `/`, the seven pages, `/sitemap.xml` and the key file all returned 200 to the lead's `curl`. If the zone refuses the lead's `curl`, it is 14 days after the day the release's deploy step succeeded. It is written into the issue once and not moved. A reading made late is still the reading.

The comment records, for Bing (through Yahoo Search) and Brave, read by the lead, and for Google, read by the owner:

1. Which addresses the engine's `site:continuous-improvement.dev` query lists.
2. For each of the seven pages, whether its search in the table under A returns the page among the first 20 organic results, and whether a github.com or npmjs.com address of the project is among them.
3. Once, with Claude's web search tool: whether "continuous-improvement claude code plugin" returns any address on the domain.

An engine nobody could read, or whose page was a bot challenge, is written as not read. The comment also says what had been done by then: the two sitemap submissions, the list pull requests merged, the redirect, and what the owner's live tests showed.

The reading feeds one decision, the owner's: which of the seven pages stay. Nothing in it reopens this plan. What it shows as missing becomes one `docs/deferred.md` entry.

## Goals / Non-goals

- Goal: a crawler that fetches the site finds a plain statement of what the product is, a page for each search in the table under A, and a sitemap that lists them.
- Goal: the owner has what submitting the site to Google and Bing needs: one sitemap of all eight addresses and a checklist in the issue.
- Goal: each release that deploys the site tells the IndexNow engines its addresses.
- Goal: the stale GitHub Pages copy can be pointed at the site when the owner says so.
- Non-goal: showing before the build that the seven pages will rank, or reading any AI engine but Claude's web search.
- Non-goal: changing the zone. The issue asks the owner three questions about its bot settings. The answers stay out of the public issue.
- Non-goal: the README and the npm description, which are the owner's, and `/llms.txt`, which pull request #404 already answers.
- Non-goal: `FAQPage` or `HowTo` markup, a date on each page, paid listings, and posts to forums or social sites.

## Journeys

1. **Someone searches for a guard.** Given the site is released, when a crawler fetches `/hooks`, then it gets a page whose title and `h1` are "Hooks that block destructive commands in Claude Code, Codex and Cursor", with the tables of `docs/discipline.md` as text, a link to `/` and a nav to the seven pages. The page is in `sitemap.xml`.
2. **A crawler reads the home page.** When a crawler loads `/`, then the title names the kind of product and three agents, and the footer links the seven pages.
3. **A doc changes and nobody re-renders the pages.** Given a contributor edits `QUICKSTART.md` and does nothing else, when the tests run, then the test `site-pages` fails with the list of stale files and the command that re-renders them.

## Design

### A. Site pages from the docs that already exist

`src/bin/render-site-pages.mts` renders seven Markdown files into `docs/landing/<slug>.html`, copies the six images they show into `docs/landing/img/`, and writes `docs/landing/sitemap.xml` with eight addresses.

| Slug | Source | The search it is for, used at the reading |
|---|---|---|
| `start` | `docs/start.md` (new) | continuous-improvement install claude code |
| `faq` | `docs/faq.md` (new) | what is continuous-improvement claude code |
| `quickstart` | `QUICKSTART.md` | continuous-improvement install codex cursor |
| `hooks` | `docs/discipline.md` | claude code hook block destructive commands |
| `agents` | `docs/AGENT-SUPPORT.md` | continuous-improvement supported coding agents |
| `claude-code` | `docs/claude-code.md` | continuous-improvement claude code plugin |
| `be-ambitious` | `docs/ambition.md` | be-ambitious skill claude code |

The searches are the lead's choice. None was measured for how often it is made. `docs/start.md` is an install guide for a Claude Code user who is not a developer, and `docs/faq.md` answers ten questions. The repository's lint of claims about agents now reads both.

The header comment of the generator is the full statement of what it accepts and rewrites. The decisions behind it:

- **Each row of `SITE_PAGES` sets its page's title and description by hand.** The title is the page's `<title>` and its one `h1`.
- **Check by default, write on request.** `node bin/render-site-pages.mjs` exits 1 with the list of stale files. `--write` re-renders them. A test asserts the list is empty, so CI needs no workflow change. `npm run fix:counts` ends with the re-render, because one file it rewrites is a page source.
- **The pages are committed**, like the repository's other generated files. A page's diff is then reviewed like any other change, and the release, or the by-hand deploy that stands in for it, publishes `docs/landing/` as it is. The cost is accepted: two branches that each pass can leave `main` with a stale page, and the failing test names the fix.
- **`marked` renders the Markdown**, a dev dependency pinned at 15.0.12, because marked 18 needs Node 20 and CI builds on Node 18. The published package excludes the generator, and a test asserts it.
- **A broken link stops the generator.** A link to another page's source becomes `/<slug>#anchor`, and any other relative link becomes the file's address on GitHub. A link to a missing file, or to a missing anchor on one of the seven pages, is an error. Tests assert that the home page's footer links all seven slugs and that every page `404.html` links to is one of the seven. A removed or renamed slug needs a `301` line in `docs/landing/_redirects`. The contribution checklist says so, and nothing enforces it.
- **The no-third-party rule is enforced on the output.** A source may write raw HTML only with the six tags and four attributes the sources use today. The generator writes each such tag again from what it parsed, then reads the finished article tag by tag and stops on anything outside what it and the Markdown library write. A test also reads each generated page whole for known bad cases, which covers the template around the article. The home page and `404.html` are written by hand, carry their own scripts and are read in review.
- **The template wraps each article in Cloudflare's `<!--email_off-->` pair**, which section B explains.

### B. The home page says what it is

These parts of `docs/landing/index.html` are typed by hand:

- The title is `continuous-improvement: hooks and skills for Claude Code, Codex, Cursor and more · Aim high, stay in control`.
- The footer links all seven pages. It is the home page's only link to them.
- The JSON-LD line gains `offers`, `author` and `image`, and a second block declares `WebSite`. No reading measures their effect.
- A `<!--email_off-->` comment pair around one code sample stops Cloudflare rewriting the string `user@example.invalid` in it (cause 5).

Each branch also writes the suite's own test count into the page's two places for it. Everything else on the page is the owner's and is not changed (D7): the meta description, the link-preview descriptions, the paragraph under the headline that release 3.32.2 added, the animated scene and its script, and the README. Through review round 21 this branch had its own two sentences under the headline. The owner's paragraph replaced them. `package.json` gains seven search keywords, which act on npm's own search and were not measured.

### C. IndexNow, in its own pull request

`docs/landing/3247fb04d126c785f7c66e401c4fed00.txt` is the key file. A key is public by design. `.github/scripts/indexnow.sh` reads the key from that file's name, posts every address in the sitemap to `https://api.indexnow.org/indexnow` and prints the status. It needs no secret.

`release.yml` runs it as the step "Tell IndexNow the site changed", after the deploy and the live check. It runs only when the Cloudflare secrets are set, is skipped when the deploy or the live check fails, and has `continue-on-error: true`, so a search engine never fails a release. IndexNow's documentation gives 200 as accepted, 202 as "key validation pending" and 403 as "key not valid (e.g. key not found…)". Every release sends all eight addresses, changed or not, and a 429 would be written into the issue like any other status.

### D. The stale GitHub Pages copy

GitHub Pages for this repository last deployed on 2026-06-08, from commit `3f0866ee`: one page, at `https://naimkatiman.github.io/continuous-improvement/`. It is the one address of the project that ranks for a search (P3).

The redirect is the custom-domain field of the repository's GitHub Pages settings, set to `continuous-improvement.dev`, and **it is turned on only on the owner's word** (runbook, section 2, step 9, which has the command, the check and the way back). GitHub then answers a project site's `github.io` addresses with a 301 to the same path on that domain. Its documentation does not say so. It is what GitHub does for Bootstrap's project site, observed with `curl` on 2026-12-05. Two things differ here and were not tried: this domain points at Cloudflare, not GitHub, and this site's deploying workflow no longer exists. While the field is set the June copy is not served, so its rank either passes to the site or is lost.

## Alternatives

- **Run the generator inside `npm run build`, or in the release workflow.** The first needs two workflow edits. The second leaves the by-hand deploy without the pages.
- **Hand-write every page.** It makes second copies of five docs.
- **Enforce the no-third-party rule with the output test alone, or on the source alone.** A list of bad cases passes what it did not think of: eight inputs written as an outside pull request might write them passed it. A check of the source misses what the Markdown library writes into the page.
- **Write the six images as Markdown and allow no raw HTML.** It lost because the raw form is how the repository writes every diagram, and rewriting other docs to suit the site is outside this work. Raised in most review rounds and rejected each time (review log).
- **A `Content-Security-Policy` header.** The zone adds its own script to served pages, and the effect could not be tested before a deploy.
- **Cloudflare's Crawler Hints** in place of the script. It is the owner's switch, and whether it covers a directly uploaded Pages project was not checked. The script needs no owner action. The issue names the switch as optional.
- **Unpublish GitHub Pages, or keep the June copy with a link to the site.** The first throws away the one address that ranks. The second leaves it outranking the site.
- **Redirect with a workflow that publishes two `meta refresh` pages.** Built and tested in review, then removed for the setting: a search engine could follow only the root address, and publishing replaces the June build for good. It is the next thing to try if the setting does not redirect.
- **Turn the redirect on at the release, or hold the merge until the owner has made a live test from Bing.** The first changes a setting of the owner's repository untried. The second lost because Google's network was tested (P6), Bing already holds the home page (P4), and the owner said "go full" (D1).
- **One pull request for everything, or B before A.** The first breaks the repository's rule that CI changes ship alone. The second lost because B's footer links to A's pages.

## Risks

- **The reading may show nothing in two weeks, or ever.** Indexing is outside the repository.
- **Until the redirect is on, cause 6 stays** and Brave is told nothing except through the list pull requests.
- **Bing's and Brave's own networks were not tested.** If the owner's live test from Bing is blocked, nothing here can show on Bing until the zone changes. The lead tells the owner. No release is held for it.
- **The seven pages copy docs that are public on github.com**, five of which were there before. An engine may list the GitHub address in place of the site's. The reading notes it.
- **The zone changes pages as it serves them.** It adds a bot-detection script. So the no-third-party rule holds for the files as committed.
- **The reading depends on the owner opening a session** on or after the due date.
- **A rollback takes seven submitted addresses away.** The runbook's rollback adds a redirect for each (section 6).

## Decisions & Assumptions

| ID | Decision or assumption | Why | By |
|----|------------------------|-----|----|
| D1 | The lead may merge on green CI, cut the release that deploys the site, and open pull requests to public lists. No forum or social post is written or sent | Owner, 2026-12-05: "go full, merge deploy and submit, open the list PRs" | human |
| D2 | The pages were built before Bing's and Google's indexes had been read | Owner, 2026-12-05: "go full", said to a plan that listed the seven pages | human |
| D3 | `marked` as a dev dependency, and a redirect in place of unpublishing | Owner agreed to each, 2026-12-05. The owner also agreed to a sentence under the headline, and then wrote their own there in 3.32.2, which is the one that ships | human |
| D4 | `/agents` renders the whole support table, including the three agents the hook cannot refuse for | It is the support table | agent |
| D5 | Search Console, Bing Webmaster Tools and the zone are the owner's | The lead has no signed-in browser, and the zone holds the owner's security settings | agent |
| D6 | The site pages are one pull request, over the contribution checklist's size budget of 15 files or 500 lines | The generator, its tests and the pages it renders cannot ship apart | agent |
| D7 | Where the owner rewrote something on `main` on 2026-12-05, the owner's text stays | This branch was rebased onto that work three times. The owner's copy is newer, and tests on `main` hold it | agent |
| D8 | The repository description and topics change only on the owner's yes to the text in the runbook | It is public text on the owner's repository | agent |

## Open questions

None blocks. Two are the owner's, each with a default that stands until the owner says otherwise. The lead asks them in the message that reports the release, and the issue's checklist carries them.

1. When to turn the redirect on. Default: not yet.
2. Whether the meta description should name the agents. The owner's is 131 characters and names none. Default: it stays.

## Implementation plan

**What was built.**

| Branch | Files | What |
|---|---|---|
| `ci/indexnow-at-release` | `.github/scripts/indexnow.sh`, `.github/workflows/release.yml`, `docs/landing/3247fb04d126c785f7c66e401c4fed00.txt`, `src/test/release-workflow.test.mts`, `docs/RELEASING.md`, `CHANGELOG.md`, and the test count stated in `docs/landing/index.html` | Section C |
| `feat/search-visibility-pages` | `src/bin/render-site-pages.mts`, `src/test/site-pages.test.mts`, `docs/start.md`, `docs/faq.md`, `docs/landing/site.css`, `docs/landing/404.html` | Section A, by hand |
| | `docs/landing/{start,faq,quickstart,hooks,agents,claude-code,be-ambitious}.html`, `docs/landing/img/*`, `docs/landing/sitemap.xml` | Section A, by the generator |
| | `docs/landing/index.html`, with the test count stated in it, `package.json`, `package-lock.json` | Section B and the dependency |
| | `src/bin/check-agent-matrix.mts` and its test, `src/test/distribution-artifacts.test.mts`, `CONTRIBUTING.md`, `docs/RELEASING.md`, `CHANGELOG.md` | The lint that reads the two new docs, the pack test, and the docs of the change |
| | `docs/deferred.md`, `CLAUDE.md`, `AGENTS.md` | The reading's entry and its mention |
| | Under `docs/plans/`: this file, the runbook and two review logs | By hand |
| Both | `test/*.mjs`, and on the second branch `bin/*.mjs` | By `npm run build` |

**Merge, release and reading.** The runbook.

## Verification

Commands, from the repository root of `feat/search-visibility-pages`:

```bash
npm ci
npm run build
npm run verify:all
npm run verify:generated       # after a commit: the committed built files match what the build writes
node bin/render-site-pages.mjs # exits 1 and lists the stale files if a page is stale
node --test test/site-pages.test.mjs test/loop-stages.test.mjs test/landing-scene.test.mjs test/check-agent-matrix.test.mjs test/distribution-artifacts.test.mjs test/release-workflow.test.mjs test/rules-files-sync.test.mjs
npm test
```

`npm test` can fail an elapsed-time budget on a loaded machine. The runbook, section 1, says which tests and how to tell. CI is the gate for a merge. Results are in the review log.

Checks after the merge, each written into the issue with what was seen, and none of which undoes the release:

- S1 The release deployed the pages: `/`, the seven pages, `/sitemap.xml` and the key file return 200 to the lead's `curl`, retried for up to 90 seconds. That day starts the 14 days.
- S2 What is served is what was committed: the sitemap lists eight addresses, no served page carries `data-cfemail` or `/cdn-cgi/l/email-protection`, the marks of Cloudflare's rewrite, and `/robots.txt` is identical to the committed file.
- S3 The IndexNow status of the release's send.
- S4 When the redirect has been turned on: `curl -sIL` of the June copy's address shows a first answer of 301 to the domain and a last answer of 200. If not, the field is cleared again.

Not verified until CI and the release run: Node 18, Linux and the deployed site.
