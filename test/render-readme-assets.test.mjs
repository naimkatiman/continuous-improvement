/**
 * The README images are drawn from data: the terminal cards from the real runs
 * in demo/captures/demos.json, the agents map from lib/agent-support.mjs, the
 * two pillars and the loop from lib/loop-stages.mjs. These
 * tests fail when a committed image differs from what the data draws now, when
 * a card shows output the capture does not hold, and when the capture no
 * longer matches what this checkout's hooks print. The dry-run picture states
 * how many skills the installer would write: its caption and its alt text in
 * the README read that number from the capture.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { AGENT_MAP_SVG } from "../bin/check-agent-matrix.mjs";
import { CAPTURE_FILE, CaptureRefused, capture, writeCapture } from "../bin/capture-readme-demos.mjs";
import { ASSET_DIR, LANDING_DEMO_END, LANDING_DEMO_START, LANDING_PAGE, README_FILE, demoCorpus, dryRunSkillCount, readCapture, renderLandingForcePush, renderReadmeAssets, staleAssets } from "../bin/render-readme-assets.mjs";
import { DARK, IMAGE_WIDTH, LIGHT, MIN_PHONE_PX, smallestPhonePx } from "../lib/readme-svg.mjs";
const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const RENDERER = join(REPO_ROOT, "bin", "render-readme-assets.mjs");
const committed = readCapture(REPO_ROOT);
describe("README images", () => {
    it("match what the capture draws now, byte for byte", () => {
        assert.deepEqual(staleAssets(REPO_ROOT), [], "run `node bin/render-readme-assets.mjs --write`");
    });
    it("show only output lines that are in the capture", () => {
        for (const asset of renderReadmeAssets(committed)) {
            const corpus = asset.demos.map((id) => demoCorpus(committed.demos.find((d) => d.id === id))).join("\n");
            for (const line of asset.evidence)
                assert.ok(corpus.includes(line), `${asset.file}: "${line}"`);
            if (asset.file.includes("/demo-"))
                assert.ok(asset.evidence.length > 0, `${asset.file} shows no captured output`);
        }
    });
    it("refuse to draw a refusal, or a quiet allow, that the capture does not show", () => {
        const copy = () => JSON.parse(JSON.stringify(committed));
        const allowed = copy();
        const push = allowed.demos.find((d) => d.id === "force-push");
        push.steps[0].stdout = push.steps[0].stdout.replace('"permissionDecision":"deny"', '"permissionDecision":"allow"');
        assert.throws(() => renderReadmeAssets(allowed), /no deny decision/);
        const noisy = copy();
        noisy.demos.find((d) => d.id === "git-status").steps[2].stdout = "{}";
        assert.throws(() => renderReadmeAssets(noisy), /git-status/);
        const drifted = copy();
        const check = drifted.demos.find((d) => d.id === "goal-check").steps[1];
        check.stdout = check.stdout.replace("**Status:** DRIFT", "**Status:** ON GOAL");
        assert.throws(() => renderReadmeAssets(drifted), /goal-check/);
        const ruleless = copy();
        const kiro = ruleless.demos.find((d) => d.id === "force-push").steps.find((s) => s.label === "Kiro CLI");
        kiro.stderr = kiro.stderr.replace("Matched rule:", "Rule:");
        assert.throws(() => renderReadmeAssets(ruleless), /Matched rule/);
    });
    it("are every file under assets/readme, each one an image GitHub and npm can show", () => {
        const drawn = [...renderReadmeAssets(committed).map((a) => a.file), AGENT_MAP_SVG].sort();
        const onDisk = readdirSync(join(REPO_ROOT, ASSET_DIR)).map((f) => `${ASSET_DIR}/${f}`).sort();
        assert.deepEqual(onDisk, drawn);
        for (const file of drawn) {
            const svg = readFileSync(join(REPO_ROOT, file), "utf8");
            assert.match(svg, /<title id="title">[^<]+<\/title>/, file);
            assert.match(svg, /<desc id="desc">[^<]+<\/desc>/, file);
            assert.match(svg, /@media \(prefers-color-scheme:dark\)/, file);
            assert.doesNotMatch(svg, /<script|@import|@font-face|href=|url\(|<foreignObject/i, file);
        }
    });
    it("keep every line readable on a 390px phone: no text under 10px once scaled down", () => {
        for (const file of [...renderReadmeAssets(committed).map((a) => a.file), AGENT_MAP_SVG]) {
            const px = smallestPhonePx(readFileSync(join(REPO_ROOT, file), "utf8"));
            assert.ok(px >= MIN_PHONE_PX, `${file}: smallest text is ${px.toFixed(1)}px on a phone`);
        }
    });
    it("show no raw Markdown marks and no capture version inside a card", () => {
        for (const asset of renderReadmeAssets(committed)) {
            assert.doesNotMatch(asset.svg, />[^<]*\*\*[^<]*</, asset.file);
            assert.doesNotMatch(asset.svg, />#+ /, asset.file);
            assert.doesNotMatch(asset.svg, /Captured on/, asset.file);
        }
    });
    it("use a palette whose text colors reach 4.5:1 on their backgrounds, light and dark", () => {
        const lum = (hex) => {
            const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
            return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
        for (const [scheme, p] of [["light", LIGHT], ["dark", DARK]]) {
            // Each tone on the page, on a panel, and on its own tinted fill; body text on every fill.
            for (const tone of ["tx", "mute", "deny", "ok", "accent", "warn"]) {
                const own = `${tone}Bg`;
                const fills = ["bg", "panel", ...(own in p ? [own] : [])];
                for (const bg of fills)
                    assert.ok(ratio(p[tone], p[bg]) >= 4.5, `${scheme} ${tone} on ${bg}: ${ratio(p[tone], p[bg]).toFixed(2)}`);
            }
            for (const bg of ["denyBg", "okBg", "accentBg", "warnBg"])
                assert.ok(ratio(p.tx, p[bg]) >= 4.5, `${scheme} tx on ${bg}`);
        }
    });
});
// The README keeps three of the images. The others moved with their sections
// to pages under docs/ on 2026-12-01, where the path to an image gains "../".
const IMAGE_PAGES = ["README.md", "docs/ambition.md", "docs/discipline.md", "docs/memory.md"];
describe("the README's and the docs pages' use of the images", () => {
    const pages = IMAGE_PAGES.map((file) => ({ file, text: readFileSync(join(REPO_ROOT, file), "utf8") }));
    const readme = pages[0].text;
    const tags = pages.flatMap((page) => [...page.text.matchAll(/<img\b[^>]*\bsrc="((?:\.\.\/)?assets\/readme\/[^"]+)"[^>]*>/g)].map((match) => ({ page: page.file, tag: match[0], src: match[1] })));
    it("shows every image under assets/readme, each once, through an HTML img with alt text", () => {
        const drawn = [...renderReadmeAssets(committed).map((a) => a.file), AGENT_MAP_SVG].sort();
        assert.deepEqual(tags.map((t) => t.src.replace(/^\.\.\//, "")).sort(), drawn);
        for (const { page, tag, src } of tags) {
            assert.equal(src.startsWith("../"), page.startsWith("docs/"), `${page}: ${src} must resolve from the page's own directory`);
            assert.match(tag, /\balt="[^"]{40,}"/, tag);
            assert.ok(tag.includes(` width="${IMAGE_WIDTH}"`), `${tag} is shown at the width it is drawn at`);
        }
        for (const page of pages) {
            assert.doesNotMatch(page.text, /!\[[^\]]*\]\((?:\.\.\/)?assets\/readme\//, `${page.file}: a Markdown image's alt text is read by the claim scan; use <img>`);
        }
    });
    // The owner's direction of 2026-11-25: the two pillars and the loop lead, and
    // the destructive-command guard is one proof under Discipline.
    it("opens with the two pillars and the loop, between the badges and the first section", () => {
        const first = readme.indexOf("\n## ");
        const hero = readme.indexOf("assets/readme/pillars-loop.svg");
        assert.ok(hero > readme.indexOf("img.shields.io") && hero < first, "the pillars image sits above the first section");
        assert.equal(tags[0].src, "assets/readme/pillars-loop.svg", "it is the first image");
    });
    it("shows the six-agent demo on the Discipline page under What it refuses, never in the README", () => {
        const page = pages.find((p) => p.file === "docs/discipline.md").text;
        const demo = page.indexOf("assets/readme/demo-force-push.svg");
        const refuses = page.indexOf("\n## What it refuses\n");
        const next = page.indexOf("\n## ", refuses + 1);
        assert.ok(refuses !== -1 && demo > refuses && demo < next, "the six-agent demo sits under What it refuses");
        assert.ok(!readme.includes("demo-force-push.svg"), "and the README does not show it");
    });
});
// The landing page shows the force-push capture as markup, in its own exhibit
// components. The panel is written from the capture like the images are.
describe("the landing page's cross-agent panel", () => {
    const html = renderLandingForcePush(committed);
    const push = committed.demos.find((d) => d.id === "force-push");
    const status = committed.demos.find((d) => d.id === "git-status");
    const corpus = `${demoCorpus(push)}\n${demoCorpus(status)}`;
    const unescape = (t) => t.replace(/<[^>]*>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
    const page = readFileSync(join(REPO_ROOT, LANDING_PAGE), "utf8").replace(/\r\n/g, "\n");
    it("is in the page between its one marker pair, as the capture draws it now", () => {
        assert.ok(page.includes(`${LANDING_DEMO_START}\n${html}\n${LANDING_DEMO_END}`), "run `node bin/render-readme-assets.mjs --write`");
        assert.equal(page.split(LANDING_DEMO_START).length, 2);
        assert.equal(page.split(LANDING_DEMO_END).length, 2);
    });
    // The owner's direction of 2026-11-25: the guard is one proof under Discipline, not the first thing the page shows.
    it("sits in the Discipline section, below the hero, the loop and Ambition", () => {
        const section = page.lastIndexOf("<section", page.indexOf(LANDING_DEMO_START));
        assert.match(page.slice(section, page.indexOf(">", section)), /id="discipline"/);
        for (const id of ["top", "loop", "ambition"]) {
            const at = page.search(new RegExp(`<section[^>]* id="${id}"`));
            assert.ok(at !== -1 && at < section, `#${id} comes first`);
        }
    });
    it("gives each agent one row with the decision pair or exit code it got, and one tape with its payload and command line", () => {
        assert.equal(push.steps.length, 6);
        const rows = [...html.matchAll(/<li><span>([^<]+)<\/span> <span class="rv"><b>([^<]+)<\/b>([^<]*)<\/span><\/li>/g)];
        assert.deepEqual(rows.map((r) => r[1]), push.steps.map((s) => s.label));
        for (const [i, step] of push.steps.entries()) {
            const [, , reply, note] = rows[i];
            if (step.stdout === "") {
                assert.equal(reply, `exit ${step.exit}`);
                assert.equal(note, ", reason on stderr");
                assert.ok(step.stderr.includes("Matched rule: git-push-force"));
            }
            else {
                assert.ok(step.stdout.includes(reply), `${step.label}: ${reply}`);
                assert.match(reply, /:"deny"$/);
                assert.equal(note, "");
            }
            assert.equal(html.split(`<p class="cap">${step.label}</p>`).length, 2, `${step.label} tape`);
            assert.ok(unescape(html).includes(`payload  ${step.stdin}\n\n$ ${step.run}\n`), `${step.label} payload and command line`);
        }
        assert.match(html, /<code>git status<\/code> <span class="rv">all 6: <b>exit 0<\/b>, no output<\/span>/);
    });
    it("shows no line in a tape that the capture does not hold", () => {
        const tapes = [...html.matchAll(/<pre class="tape">([\s\S]*?)<\/pre>/g)].map((m) => unescape(m[1]));
        assert.equal(tapes.length, 1 + push.steps.length);
        for (const tape of tapes) {
            for (const line of tape.split("\n")) {
                if (line.trim() === "" || /^\((?:stdout empty|(?:stderr empty, )?exit \d+)\)$/.test(line))
                    continue;
                const shown = line.replace(/^(?:payload {2}|\$ |stderr: )/, "");
                assert.ok(corpus.includes(shown), `not in the capture: "${shown.slice(0, 80)}"`);
            }
        }
        for (const step of push.steps)
            assert.ok(tapes.some((t) => t.includes(step.stdout === "" ? step.stderr.trimEnd() : step.stdout.trimEnd())), `${step.label} reply`);
    });
    it("names the hook file every agent ran, and the capture's own title", () => {
        assert.match(html, /<p class="meta">hooks\/gateguard\.mjs<\/p>/);
        for (const step of push.steps)
            assert.ok(step.run.includes("hooks/gateguard.mjs"), step.label);
        assert.ok(unescape(html).includes(`${push.title}. ${push.how}`));
    });
    it("refuses to draw when an agent sent another command, a reply names another rule, or git status was not a quiet allow", () => {
        const copy = () => JSON.parse(JSON.stringify(committed));
        const other = copy();
        const gemini = other.demos.find((d) => d.id === "force-push").steps.find((s) => s.label === "Gemini CLI");
        gemini.stdin = gemini.stdin.replace("git push --force origin main", "git push origin main");
        assert.throws(() => renderLandingForcePush(other), /Gemini CLI did not send/);
        const ruled = copy();
        const cursor = ruled.demos.find((d) => d.id === "force-push").steps.find((s) => s.label === "Cursor");
        cursor.stdout = cursor.stdout.replaceAll("Matched rule: git-push-force", "Matched rule: substring:git push");
        assert.throws(() => renderLandingForcePush(ruled), /name 2 rules/);
        const noisy = copy();
        noisy.demos.find((d) => d.id === "git-status").steps[0].stdout = "{}";
        assert.throws(() => renderLandingForcePush(noisy), /git-status/);
    });
    it("is covered by the drift check: a page whose panel differs, or has lost a marker, is reported stale", () => {
        const root = mkdtempSync(join(tmpdir(), "landing-panel-"));
        try {
            for (const dir of [ASSET_DIR, dirname(CAPTURE_FILE), dirname(LANDING_PAGE)])
                mkdirSync(join(root, dir), { recursive: true });
            for (const file of readdirSync(join(REPO_ROOT, ASSET_DIR)))
                copyFileSync(join(REPO_ROOT, ASSET_DIR, file), join(root, ASSET_DIR, file));
            copyFileSync(join(REPO_ROOT, CAPTURE_FILE), join(root, CAPTURE_FILE));
            copyFileSync(join(REPO_ROOT, README_FILE), join(root, README_FILE));
            writeFileSync(join(root, LANDING_PAGE), page);
            assert.deepEqual(staleAssets(root), []);
            const edited = page.replace('"decision":<b>"deny"</b>', '"decision":<b>"allow"</b>');
            assert.notEqual(edited, page);
            writeFileSync(join(root, LANDING_PAGE), edited);
            assert.deepEqual(staleAssets(root), [LANDING_PAGE]);
            writeFileSync(join(root, LANDING_PAGE), page.replace(LANDING_DEMO_END, ""));
            assert.deepEqual(staleAssets(root), [LANDING_PAGE]);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
});
// The dry-run picture shows the installer's own line "would write N skills".
// The caption of the image and the alt text in the README state N in words of
// their own, and both read it from the capture, so a new skill changes all
// three when the capture is recorded again.
describe("the count the dry-run picture states", () => {
    const DRY_RUN_SVG = `${ASSET_DIR}/demo-install-dry-run.svg`;
    const live = dryRunSkillCount(committed);
    const withCount = (skills) => {
        const copy = JSON.parse(JSON.stringify(committed));
        const step = copy.demos.find((d) => d.id === "install-dry-run").steps[0];
        assert.match(step.stdout, /would write \d+ skills to/);
        step.stdout = step.stdout.replace(/would write \d+ skills to/, skills === null ? "would write the skills to" : `would write ${skills} skills to`);
        return copy;
    };
    const caption = (from) => /<desc id="desc">([^<]+)<\/desc>/.exec(renderReadmeAssets(from).find((a) => a.file === DRY_RUN_SVG).svg)[1];
    const wroteLines = (stdout) => stdout.split("\n").filter((line) => line.startsWith("wrote "));
    const render = (root) => {
        const result = spawnSync(process.execPath, [RENDERER, "--write", root], { encoding: "utf8" });
        return { status: result.status, stdout: result.stdout, stderr: result.stderr };
    };
    /** A folder with what the renderer reads and writes: the images, the capture, the landing page and the README. */
    const pictureRoot = () => {
        const root = mkdtempSync(join(tmpdir(), "dry-run-picture-"));
        for (const dir of [ASSET_DIR, dirname(CAPTURE_FILE), dirname(LANDING_PAGE)])
            mkdirSync(join(root, dir), { recursive: true });
        for (const file of readdirSync(join(REPO_ROOT, ASSET_DIR)))
            copyFileSync(join(REPO_ROOT, ASSET_DIR, file), join(root, ASSET_DIR, file));
        for (const file of [CAPTURE_FILE, LANDING_PAGE, README_FILE])
            copyFileSync(join(REPO_ROOT, file), join(root, file));
        return root;
    };
    it("is the number in the line the installer printed, and the caption of the image states it", () => {
        assert.ok(readFileSync(join(REPO_ROOT, CAPTURE_FILE), "utf8").includes(`would write ${live} skills to`));
        assert.ok(caption(committed).includes(`GEMINI.md and ${live} skills it would write`), caption(committed));
        const more = withCount(live + 9);
        assert.equal(dryRunSkillCount(more), live + 9);
        assert.ok(caption(more).includes(`GEMINI.md and ${live + 9} skills it would write`), caption(more));
        assert.ok(!caption(more).includes(`${live} skills`), "the caption states no other count");
    });
    it("refuses to draw the picture when the captured dry run prints no such line, and --write then writes no file", () => {
        assert.throws(() => dryRunSkillCount(withCount(null)), /would write N skills/);
        assert.throws(() => renderReadmeAssets(withCount(null)), /capture-readme-demos\.mjs/);
        const root = pictureRoot();
        try {
            writeFileSync(join(root, CAPTURE_FILE), JSON.stringify(withCount(null)));
            const svg = readFileSync(join(root, DRY_RUN_SVG), "utf8");
            const write = render(root);
            assert.notEqual(write.status, 0);
            assert.deepEqual(wroteLines(write.stdout), []);
            assert.match(write.stderr, /prints no "would write N skills" line; run `npm run build && node bin\/capture-readme-demos\.mjs`/);
            assert.equal(readFileSync(join(root, DRY_RUN_SVG), "utf8"), svg);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
    it("is the number the README states once, in the alt text of the picture", () => {
        const readme = readFileSync(join(REPO_ROOT, README_FILE), "utf8");
        const tag = /<img\b[^>]*demo-install-dry-run\.svg[^>]*>/.exec(readme)[0];
        assert.ok(tag.includes(`the ${live} skills it would write`), tag);
        assert.equal(readme.split("skills it would write").length, 2);
    });
    it("the drift check reports a README whose alt text states another count, and --write puts the count back and names only the file it changed", () => {
        const root = pictureRoot();
        try {
            assert.deepEqual(staleAssets(root), []);
            const readme = readFileSync(join(root, README_FILE), "utf8");
            writeFileSync(join(root, README_FILE), readme.replace(`${live} skills it would write`, `${live + 9} skills it would write`));
            assert.deepEqual(staleAssets(root), [README_FILE]);
            const write = render(root);
            assert.equal(write.status, 0, write.stderr);
            assert.deepEqual(wroteLines(write.stdout), [`wrote ${README_FILE}`]);
            assert.equal(readFileSync(join(root, README_FILE), "utf8"), readme);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
    it("a capture that would write more skills moves the image and the README together in one --write, and a second --write names no file", () => {
        const root = pictureRoot();
        try {
            writeFileSync(join(root, CAPTURE_FILE), JSON.stringify(withCount(live + 9)));
            assert.deepEqual(staleAssets(root), [DRY_RUN_SVG, README_FILE]);
            const write = render(root);
            assert.equal(write.status, 0, write.stderr);
            assert.deepEqual(wroteLines(write.stdout), [`wrote ${DRY_RUN_SVG}`, `wrote ${README_FILE}`]);
            const svg = readFileSync(join(root, DRY_RUN_SVG), "utf8");
            assert.ok(svg.includes(`would write ${live + 9} skills to`), "the line of the card");
            assert.ok(svg.includes(`GEMINI.md and ${live + 9} skills it would write`), "the caption");
            assert.ok(readFileSync(join(root, README_FILE), "utf8").includes(`the ${live + 9} skills it would write`), "the alt text");
            const again = render(root);
            assert.equal(again.status, 0, again.stderr);
            assert.deepEqual(wroteLines(again.stdout), []);
            assert.match(again.stdout, /^OK readme-assets: /);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
    it("a README that does not state the count fails, and --write says what the README must state", () => {
        const root = pictureRoot();
        try {
            const readme = readFileSync(join(root, README_FILE), "utf8").replace(`the ${live} skills it would write`, "the skills it would write");
            writeFileSync(join(root, README_FILE), readme);
            assert.deepEqual(staleAssets(root), [README_FILE]);
            const write = render(root);
            assert.equal(write.status, 1);
            assert.deepEqual(wroteLines(write.stdout), []);
            assert.ok(write.stderr.includes(`${README_FILE} must state "${live} skills it would write"`), write.stderr);
            assert.equal(readFileSync(join(root, README_FILE), "utf8"), readme);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
});
// `npm run fix:counts` records the demos on every run. On a tree whose hooks
// print what the capture holds it must write nothing and name no file.
describe("writing the capture", () => {
    it("writes the file when it is missing or holds something else, and leaves a file that holds the capture alone", () => {
        const root = mkdtempSync(join(tmpdir(), "capture-write-"));
        try {
            assert.equal(writeCapture(root, committed), true);
            const written = readFileSync(join(root, CAPTURE_FILE), "utf8");
            assert.equal(written, readFileSync(join(REPO_ROOT, CAPTURE_FILE), "utf8").replace(/\r\n/g, "\n"), "the committed file is what the writer writes");
            assert.equal(writeCapture(root, committed), false);
            writeFileSync(join(root, CAPTURE_FILE), written.replace(/\n/g, "\r\n"));
            assert.equal(writeCapture(root, committed), false, "a checkout with CRLF line ends holds the same capture");
            assert.equal(writeCapture(root, { ...committed, unreleased: !committed.unreleased }), true);
            assert.equal(JSON.parse(readFileSync(join(root, CAPTURE_FILE), "utf8")).unreleased, !committed.unreleased);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
    // A skill file the installer cannot read makes its dry run exit 1 with nothing on stdout. Written
    // to the file, that run left no "would write N skills" line, and `npm run fix:counts` then stopped
    // at its second step on every later run, also after the skill file was corrected.
    it("refuses to record an installer dry run that did not exit 0, says what the installer printed, and leaves the file as it was", () => {
        const root = mkdtempSync(join(tmpdir(), "capture-refuse-"));
        try {
            assert.equal(writeCapture(root, committed), true);
            const before = readFileSync(join(root, CAPTURE_FILE), "utf8");
            const failed = JSON.parse(JSON.stringify(committed));
            const step = failed.demos.find((d) => d.id === "install-dry-run").steps[0];
            step.stdout = "";
            step.stderr = '  ✗ The package\'s skills cannot be read: alpha: its frontmatter name is not "alpha".\nNothing was written.\n';
            for (const exit of [1, null]) {
                step.exit = exit;
                assert.throws(() => writeCapture(root, failed), (error) => {
                    assert.ok(error instanceof CaptureRefused, String(error));
                    assert.ok(error.message.startsWith(`${CAPTURE_FILE} was not written: the installer's dry run`), error.message);
                    assert.ok(error.message.includes(exit === null ? "did not finish" : "exited 1"), error.message);
                    assert.ok(error.message.includes('The package\'s skills cannot be read: alpha: its frontmatter name is not "alpha".'), error.message);
                    assert.ok(error.message.endsWith("then run: npm run fix:counts"), error.message);
                    assert.ok(!error.message.includes("\n"), "one line");
                    return true;
                });
                assert.equal(readFileSync(join(root, CAPTURE_FILE), "utf8"), before);
            }
            const empty = mkdtempSync(join(tmpdir(), "capture-refuse-empty-"));
            try {
                assert.throws(() => writeCapture(empty, failed), CaptureRefused);
                assert.deepEqual(readdirSync(empty), [], "no file where there was none");
            }
            finally {
                rmSync(empty, { recursive: true, force: true, maxRetries: 3 });
            }
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
});
describe("the demo capture", () => {
    it("ran on this package version, so a release cannot ship the last version's demos", () => {
        const pkg = JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8"));
        assert.equal(committed.version, pkg.version, "run `node bin/capture-readme-demos.mjs`, then `node bin/render-readme-assets.mjs --write` (docs/RELEASING.md, step 1)");
    });
    it("holds no path from the machine it ran on", () => {
        const text = readFileSync(join(REPO_ROOT, CAPTURE_FILE), "utf8");
        assert.doesNotMatch(text, /[A-Za-z]:[\\/](?!\/)|\/Users\/|\/home\/|AppData/);
    });
    it("is what this checkout's hooks and tools print now", async () => {
        const fresh = await capture(REPO_ROOT);
        assert.deepEqual(fresh.demos, committed.demos, "run `npm run build && node bin/capture-readme-demos.mjs`, then `node bin/render-readme-assets.mjs --write`");
    });
});
