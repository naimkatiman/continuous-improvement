import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
const workflowPath = join(process.cwd(), ".github", "workflows", "release.yml");
const INDEXNOW_SCRIPT = ".github/scripts/indexnow.sh";
const INDEXNOW_RUN = `bash ${INDEXNOW_SCRIPT}`;
const landing = join(process.cwd(), "docs", "landing");
const keyFiles = (dir) => readdirSync(dir).filter((name) => /^[0-9a-f]{32}\.txt$/.test(name));
const readIfThere = (...parts) => {
    const file = join(process.cwd(), ...parts);
    return existsSync(file) ? readFileSync(file, "utf8") : "";
};
describe("release workflow", () => {
    // The IndexNow step never fails the release, so a key that does not match
    // its file would be rejected by every engine with nobody noticing.
    it("submits to IndexNow with the key the site serves, after the live check, without failing the release", () => {
        const workflow = readFileSync(workflowPath, "utf8");
        const found = keyFiles(landing);
        assert.equal(found.length, 1, "docs/landing holds exactly one IndexNow key file");
        const key = found[0].slice(0, -".txt".length);
        assert.equal(readFileSync(join(landing, found[0]), "utf8"), key, "the key file's content is its own name");
        const start = workflow.indexOf("- name: Tell IndexNow the site changed");
        assert.notEqual(start, -1);
        assert.ok(start > workflow.indexOf("Verify the deployed page serves this version"), "after the live check");
        const step = workflow.slice(start);
        assert.match(step, /if: steps\.cf\.outputs\.configured == 'true'\n\s+continue-on-error: true\n\s+run: bash \.github\/scripts\/indexnow\.sh\n/);
        // The script reads the key from the key file, so the workflow states it nowhere and sends nothing itself.
        assert.doesNotMatch(step, /INDEXNOW_KEY|curl/);
        assert.ok(!workflow.includes(key), "the key is written in one place, the key file");
    });
    it("keeps the IndexNow request in a script that never fails on what an engine answers and does not fetch the site", () => {
        const script = readIfThere(".github", "scripts", "indexnow.sh");
        assert.ok(script.startsWith("#!/usr/bin/env bash\n"), `${INDEXNOW_SCRIPT} is a bash script`);
        assert.doesNotMatch(script, /\r/, "LF line endings, or bash on a Linux runner stops on the first line");
        assert.match(script, /\^\[0-9a-f\]\{32\}\\\.txt\$/, "the key is the one file in docs/landing named 32 hex characters and .txt");
        assert.match(script, /https:\/\/api\.indexnow\.org\/indexnow/);
        assert.match(script, /docs\/landing\/sitemap\.xml/);
        // One request, the submission, with a time limit. The script does not fetch
        // the site: the zone has refused runners, so a wait for the key file there
        // would slow every release and warn about a file that is live.
        const requests = script.split("\n").filter((line) => /\bcurl /.test(line) && !line.trimStart().startsWith("#"));
        assert.equal(requests.length, 1, requests.join("\n"));
        assert.match(requests[0], /curl -sS --max-time 20 [^\n]*-X POST 'https:\/\/api\.indexnow\.org\/indexnow'/);
        assert.doesNotMatch(script, /\bsleep\b/);
        assert.match(script, /::warning::IndexNow did not accept the submission/);
        // 202 means received with the key file not yet checked: reported, not treated as done.
        // The notice names no release: the script also runs by hand, between releases.
        assert.match(script, /if \[ "\$status" = "202" \]; then\n\s+echo "::notice::IndexNow received the addresses and has not yet checked the key file \(202\)\. A later submission should return 200\."/);
        assert.doesNotMatch(script, /next release/);
        // Only a missing or repeated key file ends the script with a failure.
        const exits = (script.match(/^\s*exit \d+$/gm) ?? []).map((line) => line.trim());
        assert.deepEqual(exits.filter((line) => line !== "exit 0"), ["exit 1"]);
        assert.match(script, /::warning::IndexNow needs exactly one key file[^\n]*\n\s+exit 1\n/);
        assert.doesNotMatch(script, /set -[a-z]*e|pipefail/, "a failed request must not end the script");
        // DRY_RUN=1 prints the request body and ends before the first request, so a test can run the script.
        const dryRun = script.indexOf('if [ "${DRY_RUN:-}" = "1" ]; then');
        assert.ok(dryRun !== -1 && dryRun < script.indexOf("curl -sS"), "the dry run ends before any request");
    });
    // Sending the request again is one command on a checkout, and the release
    // doc says so. No second workflow carries it.
    it("is run by one workflow, and the release doc says how to send the request again", () => {
        assert.equal(existsSync(join(process.cwd(), ".github", "workflows", "indexnow.yml")), false);
        const releasing = readIfThere("docs", "RELEASING.md");
        assert.ok(releasing.includes(INDEXNOW_RUN), "docs/RELEASING.md names the command");
    });
    it("installs the pinned publisher before using it directly", () => {
        const workflow = readFileSync(workflowPath, "utf8");
        const publishJobMarker = "\n  publish:\n";
        const publishJobStart = workflow.indexOf(publishJobMarker);
        assert.notEqual(publishJobStart, -1, "release workflow must define the publish job");
        const afterPublishJob = workflow.slice(publishJobStart + publishJobMarker.length);
        const nextJobOffset = afterPublishJob.search(/\n  [a-zA-Z0-9_-]+:\n/);
        const publishJob = nextJobOffset === -1 ? afterPublishJob : afterPublishJob.slice(0, nextJobOffset);
        const upgradeIndex = publishJob.indexOf("run: npm install -g npm@11.18.0");
        const publishIndex = publishJob.indexOf("npm publish --access public --provenance");
        assert.notEqual(upgradeIndex, -1, "publish job must install pinned npm 11.18.0");
        assert.ok(publishIndex > upgradeIndex, "publish job must upgrade npm before publishing");
        assert.doesNotMatch(publishJob, /\bnpx\b[^\n]*npm[^\n]*publish/);
    });
    it("gates on CI having passed on the tagged commit instead of re-running the suite", () => {
        const workflow = readFileSync(workflowPath, "utf8");
        const gateIndex = workflow.indexOf("actions/workflows/ci.yml/runs?head_sha=$GITHUB_SHA&event=push");
        const publishIndex = workflow.indexOf("npm publish --access public --provenance");
        assert.notEqual(gateIndex, -1, "release must look up ci.yml's push run for the tagged SHA");
        assert.ok(publishIndex > gateIndex, "the CI gate must run before npm publish");
        assert.match(workflow, /^      actions: read$/m, "the job needs actions: read to query workflow runs");
        assert.doesNotMatch(workflow, /run: node --test test\/\*\.test\.mjs/, "release must not re-run the suite CI already ran");
    });
});
const BASH_SKIP = (() => {
    const probe = spawnSync("bash", ["-c", "exit 0"], { stdio: "ignore" });
    return probe.status !== 0 || probe.error ? "bash not available on PATH" : false;
})();
// DRY_RUN=1 ends the script before its first request, so these runs reach no other host.
describe("the IndexNow script on a dry run", { skip: BASH_SKIP }, () => {
    const scriptPath = join(process.cwd(), ".github", "scripts", "indexnow.sh").replace(/\\/g, "/");
    const dryRun = (cwd) => {
        const result = spawnSync("bash", [scriptPath], { cwd, encoding: "utf8", env: { ...process.env, DRY_RUN: "1" } });
        return { status: result.status, stdout: result.stdout ?? "", stderr: result.stderr ?? "" };
    };
    it("prints a request body with the host, the key, the key file's address and every address in the sitemap", () => {
        const result = dryRun(process.cwd());
        assert.equal(result.status, 0, result.stderr);
        assert.equal(result.stdout.trim().split("\n").length, 1, "the body and nothing else");
        const body = JSON.parse(result.stdout);
        const key = keyFiles(landing)[0].slice(0, -".txt".length);
        assert.deepEqual(Object.keys(body), ["host", "key", "keyLocation", "urlList"]);
        assert.equal(body.host, "continuous-improvement.dev");
        assert.equal(body.key, key);
        assert.equal(body.keyLocation, `https://continuous-improvement.dev/${key}.txt`);
        const addresses = [...readFileSync(join(landing, "sitemap.xml"), "utf8").matchAll(/<loc>([^<]*)<\/loc>/g)].map((match) => match[1]);
        assert.ok(addresses.length >= 1 && addresses[0] === "https://continuous-improvement.dev/", "the sitemap lists the home page first");
        assert.deepEqual(body.urlList, addresses);
    });
    it("stops with a warning and a failure when docs/landing holds no key file, or more than one", () => {
        const root = mkdtempSync(join(tmpdir(), "indexnow-"));
        const inLanding = (name) => join(root, "docs", "landing", name);
        try {
            mkdirSync(join(root, "docs", "landing"), { recursive: true });
            writeFileSync(inLanding("sitemap.xml"), "<urlset>\n  <url>\n    <loc>https://continuous-improvement.dev/</loc>\n  </url>\n</urlset>\n");
            // Names that are close to a key and are not one: any other .txt, 31 characters, upper case.
            for (const name of ["robots.txt", `${"a".repeat(31)}.txt`, `${"A".repeat(32)}.txt`])
                writeFileSync(inLanding(name), "x");
            const none = dryRun(root);
            assert.equal(none.status, 1);
            assert.match(none.stdout, /^::warning::IndexNow needs exactly one key file[^\n]*found 0\b/);
            assert.doesNotMatch(none.stdout, /urlList/);
            const first = "0123456789abcdef".repeat(2);
            writeFileSync(inLanding(`${first}.txt`), first);
            const one = dryRun(root);
            assert.equal(one.status, 0, one.stderr);
            assert.deepEqual(JSON.parse(one.stdout), {
                host: "continuous-improvement.dev",
                key: first,
                keyLocation: `https://continuous-improvement.dev/${first}.txt`,
                urlList: ["https://continuous-improvement.dev/"],
            });
            writeFileSync(inLanding(`${"f".repeat(32)}.txt`), "f".repeat(32));
            const two = dryRun(root);
            assert.equal(two.status, 1);
            assert.match(two.stdout, /^::warning::IndexNow needs exactly one key file[^\n]*found 2\b/);
        }
        finally {
            rmSync(root, { recursive: true, force: true, maxRetries: 3 });
        }
    });
});
describe("ci workflow", () => {
    const ciPath = join(process.cwd(), ".github", "workflows", "ci.yml");
    it("cancels stale PR runs but never cancels a push-to-main run the release gate depends on", () => {
        const workflow = readFileSync(ciPath, "utf8");
        assert.match(workflow, /^concurrency:\n  group: ci-\$\{\{ github\.event_name == 'pull_request' && github\.ref \|\| github\.sha \}\}\n  cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}$/m);
    });
    it("splits the suite into shards, after the explicit build step", () => {
        const workflow = readFileSync(ciPath, "utf8");
        assert.match(workflow, /node --test --test-shard=\$\{\{ matrix\.shard \}\}\/2 test\/\*\.test\.mjs 2>&1 \| tee test-run\.log/);
        assert.doesNotMatch(workflow, /npm test 2>&1/, "npm test rebuilds; the build step already ran");
    });
    it("keeps the required test (N) checks, and they fail rather than skip when a shard fails", () => {
        const workflow = readFileSync(ciPath, "utf8");
        const start = workflow.indexOf("\n  test:\n");
        assert.notEqual(start, -1, "the test job must keep its id so its checks stay named test (N)");
        const job = workflow.slice(start, workflow.indexOf("\n  lint-transcript:\n"));
        assert.match(job, /needs: shard/);
        // A job skipped because a dependency failed reports "skipped", which GitHub
        // counts as passing for a required check. !cancelled() + an explicit result
        // check turns a failed shard into a failed required check.
        assert.match(job, /if: \$\{\{ !cancelled\(\) \}\}/);
        assert.match(job, /needs\.shard\.result/);
        assert.match(job, /--actual-from shard-1\/test-run\.log --actual-from shard-2\/test-run\.log/);
    });
    // On 2026-12-08 shard (22, 2/2) hung for 36 minutes on main. With no cap a
    // job runs for GitHub's six-hour default, and the release gate gave up after
    // its 15 minutes with only "did not finish". A shard that stops inside the
    // gate's wait fails CI instead, and the gate reports that run with its link.
    it("stops a hung shard before the release gate stops waiting for CI", () => {
        const workflow = readFileSync(ciPath, "utf8");
        const job = workflow.slice(workflow.indexOf("\n  shard:\n"), workflow.indexOf("\n  test:\n"));
        const cap = /^    timeout-minutes: (\d+)$/m.exec(job);
        assert.ok(cap, "the shard job must set timeout-minutes");
        const release = readFileSync(workflowPath, "utf8");
        const polls = /for attempt in \$\(seq 1 (\d+)\)/.exec(release);
        const pause = /^            sleep (\d+)$/m.exec(release);
        assert.ok(polls && pause, "the release gate's wait loop was not found");
        const gateMinutes = (Number(polls[1]) * Number(pause[1])) / 60;
        assert.ok(Number(cap[1]) < gateMinutes, `a shard may run ${cap[1]} minutes and the gate waits ${gateMinutes}`);
    });
});
