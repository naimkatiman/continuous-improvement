import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const packageDir = resolve(process.argv[2]);
const manifest = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8"));
const cli = join(packageDir, manifest.bin["continuous-improvement"]);
const temp = realpathSync(tmpdir());
const scratch = mkdtempSync(join(temp, "ci-packed-installer-"));
const original = Buffer.from("Keep the team's own rule.\r\n", "utf8");

try {
  for (const [target, file] of [
    ["cursor", ".cursor/rules/continuous-improvement.mdc"],
    ["windsurf", ".windsurf/rules/continuous-improvement.md"],
  ]) {
    const project = join(scratch, target, "project");
    const userDir = join(scratch, target, "user");
    mkdirSync(project, { recursive: true });
    mkdirSync(userDir, { recursive: true });
    const env = {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, ComSpec: process.env.ComSpec,
      PATHEXT: process.env.PATHEXT, TEMP: scratch, TMP: scratch,
      HOME: userDir, USERPROFILE: userDir, APPDATA: join(userDir, "AppData", "Roaming"),
      CI_INSTINCTS_HOME: join(userDir, "instincts"), GIT_CONFIG_NOSYSTEM: "1",
    };
    function run(command, args, expected = 0) {
      const result = spawnSync(command, args, { cwd: project, env, encoding: "utf8", timeout: 60_000 });
      if (result.error) throw result.error;
      assert.equal(result.status, expected, [command, ...args, result.stdout, result.stderr].join("\n"));
    }
    run("git", ["init", "--quiet"]);
    const rule = join(project, file);
    mkdirSync(dirname(rule), { recursive: true });
    const neighbor = join(dirname(rule), "team.md");
    writeFileSync(neighbor, original);
    const install = ["install", "--target", target];
    const uninstall = ["install", "--uninstall", "--target", target];

    run(process.execPath, [cli, ...install, "--hooks"]);
    assert.ok(readFileSync(rule).length > 0, target + " installed an empty rule");
    run(process.execPath, [cli, ...uninstall]);
    assert.equal(existsSync(rule), false, target + " left its own rule behind");
    assert.deepEqual(readFileSync(neighbor), original);

    writeFileSync(rule, original);
    for (const flags of [[], ["--hooks"]]) {
      run(process.execPath, [cli, ...install, ...flags], 1);
      assert.deepEqual(readFileSync(rule), original);
      run(process.execPath, [cli, ...uninstall]);
      assert.deepEqual(readFileSync(rule), original);
    }
    console.log(target + " passed packed install, removal, and both existing-rule checks");
  }
} finally {
  assert.equal(dirname(realpathSync(scratch)), temp);
  rmSync(scratch, { recursive: true, force: true });
}
