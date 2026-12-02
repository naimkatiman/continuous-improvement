import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix, relative, sep } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  BUNDLES,
  CORE_BUNDLE,
  EXTRAS_BUNDLE,
  EXTRAS_PLUGIN_NAME,
  EXTRAS_SOURCE_DIR,
  PACKAGE_NAME,
  VERSION,
  getExtrasHooksConfig,
  getExtrasPluginManifest,
  getPluginHooksConfig,
} from "../lib/plugin-metadata.mjs";
import { installRuntime } from "../lib/install-runtime.mjs";
import { readExtrasCatalog, readSkillCatalog } from "../lib/skill-export.mjs";

// The optional plugin, as the build wrote it into this repository. Every list
// here is exact, so a skill or command that moves in (or a file the build
// leaves behind) fails until the list says so.

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE_ROOT = join(REPO_ROOT, EXTRAS_SOURCE_DIR);
const EXTRAS_ROOT = join(REPO_ROOT, "plugins", EXTRAS_PLUGIN_NAME);
const CORE_ROOT = join(REPO_ROOT, "plugins", PACKAGE_NAME);

const EXTRAS_SKILLS = ["model-forward", "proceed-with-the-recommendation", "superpowers", "wild-risa-balance"];
const EXTRAS_COMMANDS = ["companion-preference", "model-forward", "proceed-with-the-recommendation", "superpowers"];
// The one hook the optional plugin registers, and the lib files it imports,
// directly or through another of them. The script is built to hooks/ at the
// repository root like every hook; the bundle carries a copy and its own
// hooks.json. A missing import ends the hook when it loads.
const EXTRAS_HOOK = "companion-preference.mjs";
const EXTRAS_HOOK_LIBS = [
  "agent-paths.mjs",
  "agent-profiles.mjs",
  "gateguard-state.mjs",
  "hook-io.mjs",
  "patch-paths.mjs",
];
// scripts/README.md is the inventory verify:scripts-citation-drift reads; the
// other three are what proceed-with-the-recommendation runs.
const EXTRAS_SCRIPTS = [
  "README.md",
  "route-recommendation.mjs",
  "route-recommendation.routes.json",
  "scan-past-mistakes.mjs",
];
const EXTRAS_FILES = [
  ".claude-plugin/plugin.json",
  "LICENSE",
  "README.md",
  ...EXTRAS_COMMANDS.map((name) => `commands/${name}.md`),
  `hooks/${EXTRAS_HOOK}`,
  "hooks/hooks.json",
  ...EXTRAS_HOOK_LIBS.map((name) => `lib/${name}`),
  ...EXTRAS_SCRIPTS.map((name) => `scripts/${name}`),
  "skills/README.md",
  ...EXTRAS_SKILLS.map((name) => `skills/${name}/SKILL.md`),
].sort();

const tempDirs: string[] = [];
after(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
});

/** The `scripts/<file>` paths a text names under `${CLAUDE_PLUGIN_ROOT}`. */
function pluginRootScripts(text: string): string[] {
  return [...text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/(scripts\/[\w.-]+)/g)].map((match) => match[1]!);
}

const RESTORE_COMMANDS = [
  `/plugin install ${EXTRAS_PLUGIN_NAME}@${PACKAGE_NAME}`,
  `npx ${PACKAGE_NAME} install --extras`,
  `npx ${PACKAGE_NAME} install --target <agent> --hooks --extras`,
];

function toPosix(filePath: string): string {
  return filePath.split(sep).join("/");
}

function listFiles(root: string): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push(toPosix(relative(root, full)));
    }
  };
  if (existsSync(root)) walk(root);
  return files.sort();
}

/** `<dir>/*.md` without README.md, as names. A missing directory has none. */
function markdownNames(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((file) => file.endsWith(".md") && file !== "README.md")
    .map((file) => file.slice(0, -3))
    .sort();
}

function skillDirs(pluginRoot: string): string[] {
  return readdirSync(join(pluginRoot, "skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

function readJson<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

/** The relative specifiers a compiled module imports, statically or by `import()`. */
function relativeImports(source: string): string[] {
  return [...source.matchAll(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)["'](\.{1,2}\/[^"']+)["']/g)].map(
    (match) => match[1]!,
  );
}

describe("ci-extras: the build list", () => {
  it("has the default bundle first, then ci-extras with its sources under extras/", () => {
    assert.deepEqual(BUNDLES, [CORE_BUNDLE, EXTRAS_BUNDLE]);
    assert.deepEqual(EXTRAS_BUNDLE, {
      name: "ci-extras",
      pluginRoot: "plugins/ci-extras",
      sourceRoot: "extras",
      coreSkill: null,
    });
  });
});

describe("ci-extras: what the bundle holds", () => {
  it("has exactly these skills, each from extras/skills", () => {
    assert.deepEqual(skillDirs(EXTRAS_ROOT), EXTRAS_SKILLS);
    assert.deepEqual(markdownNames(join(SOURCE_ROOT, "skills")), EXTRAS_SKILLS);
  });

  it("has exactly these commands, each from extras/commands", () => {
    assert.deepEqual(markdownNames(join(EXTRAS_ROOT, "commands")), EXTRAS_COMMANDS);
    assert.deepEqual(markdownNames(join(SOURCE_ROOT, "commands")), EXTRAS_COMMANDS);
  });

  it("has exactly these scripts, each byte for byte from extras/scripts", () => {
    assert.deepEqual(readdirSync(join(EXTRAS_ROOT, "scripts")).sort(), EXTRAS_SCRIPTS);
    assert.deepEqual(readdirSync(join(SOURCE_ROOT, "scripts")).sort(), EXTRAS_SCRIPTS);
    for (const name of EXTRAS_SCRIPTS) {
      assert.deepEqual(
        readFileSync(join(EXTRAS_ROOT, "scripts", name)),
        readFileSync(join(SOURCE_ROOT, "scripts", name)),
        `bundled script drift: ${name}`,
      );
    }
  });

  it("has no file beside the ones listed here", () => {
    assert.deepEqual(listFiles(EXTRAS_ROOT), EXTRAS_FILES);
  });

  it("shares no skill or command name with the default bundle", () => {
    const coreSkills = new Set(skillDirs(CORE_ROOT));
    const coreCommands = new Set(markdownNames(join(CORE_ROOT, "commands")));
    assert.deepEqual(EXTRAS_SKILLS.filter((name) => coreSkills.has(name)), []);
    assert.deepEqual(EXTRAS_COMMANDS.filter((name) => coreCommands.has(name)), []);
  });

  it("has no source left at the repository root for a name it carries", () => {
    const left = [
      ...EXTRAS_SKILLS.map((name) => `skills/${name}.md`),
      ...EXTRAS_COMMANDS.map((name) => `commands/${name}.md`),
      ...EXTRAS_SCRIPTS.filter((name) => name !== "README.md").map((name) => `scripts/${name}`),
    ].filter((path) => existsSync(join(REPO_ROOT, path)));
    assert.deepEqual(left, []);
  });

  it("has none of its scripts in the default bundle", () => {
    const core = new Set(readdirSync(join(CORE_ROOT, "scripts")));
    assert.deepEqual(EXTRAS_SCRIPTS.filter((name) => name !== "README.md" && core.has(name)), []);
  });

  it("is what the installers read as the optional catalog", () => {
    const extras = readExtrasCatalog(REPO_ROOT, readSkillCatalog(REPO_ROOT));
    assert.deepEqual(extras.skills.map((skill) => skill.name), EXTRAS_SKILLS);
    assert.deepEqual(extras.commands.map((command) => command.name), EXTRAS_COMMANDS);
  });

  it("says in its skill list that the sources are under extras/", () => {
    const readme = readFileSync(join(EXTRAS_ROOT, "skills", "README.md"), "utf8");
    assert.match(readme, /extras\/skills\/\*\.md/);
    assert.doesNotMatch(readme, /repo root \(SKILL\.md/);
    for (const name of EXTRAS_SKILLS) assert.ok(readme.includes(`\`${name}\``), `${name} is not listed`);
  });
});

// Claude Code sets CLAUDE_PLUGIN_ROOT to the root of the plugin a skill came
// from, so a script a skill runs has to be in that skill's own plugin.
describe("ci-extras: the scripts its skills run", () => {
  function skillsAndCommands(pluginRoot: string): Array<{ file: string; text: string }> {
    return listFiles(pluginRoot)
      .filter((file) => /^(skills|commands)\/.+\.md$/.test(file))
      .map((file) => ({ file, text: readFileSync(join(pluginRoot, file), "utf8") }));
  }

  it("proceed-with-the-recommendation names both of its scripts under the plugin root", () => {
    const text = readFileSync(join(EXTRAS_ROOT, "skills", "proceed-with-the-recommendation", "SKILL.md"), "utf8");
    assert.deepEqual([...new Set(pluginRootScripts(text))].sort(), [
      "scripts/route-recommendation.mjs",
      "scripts/scan-past-mistakes.mjs",
    ]);
  });

  it("every script a skill or command of either plugin names under its plugin root is in that plugin", () => {
    const missing: string[] = [];
    let named = 0;
    for (const pluginRoot of [CORE_ROOT, EXTRAS_ROOT]) {
      for (const { file, text } of skillsAndCommands(pluginRoot)) {
        for (const script of pluginRootScripts(text)) {
          named += 1;
          if (!existsSync(join(pluginRoot, script))) missing.push(`${toPosix(relative(REPO_ROOT, pluginRoot))}/${file} names ${script}`);
        }
      }
    }
    assert.ok(named > 2, "found no script named under a plugin root");
    assert.deepEqual(missing, []);
  });

  it("the router script runs from the bundle and reads the routes file beside it", () => {
    const routes = readJson<{ rows: unknown[] }>(join(EXTRAS_ROOT, "scripts", "route-recommendation.routes.json"));
    const listed = JSON.parse(
      execFileSync(process.execPath, [join(EXTRAS_ROOT, "scripts", "route-recommendation.mjs"), "--list", "--json"], {
        encoding: "utf8",
      }),
    ) as { rows: unknown[] };
    assert.ok(routes.rows.length > 0);
    assert.equal(listed.rows.length, routes.rows.length);
  });

  it("the past-mistakes scan runs from the bundle against a project with nothing to find", () => {
    const project = mkdtempSync(join(tmpdir(), "ci-opt-scan-"));
    tempDirs.push(project);
    const out = execFileSync(
      process.execPath,
      [join(EXTRAS_ROOT, "scripts", "scan-past-mistakes.mjs"), project, "--json"],
      { encoding: "utf8", env: { ...process.env, HOME: project, USERPROFILE: project } },
    );
    assert.equal(typeof JSON.parse(out), "object");
  });

  it("a runtime copy of this package has them beside the default scripts, for the exported copies of the skills", () => {
    const instincts = mkdtempSync(join(tmpdir(), "ci-opt-live-rt-"));
    tempDirs.push(instincts);
    const rt = installRuntime(REPO_ROOT, instincts, "9.9.9");
    const scripts = readdirSync(join(rt, "scripts")).sort();
    assert.deepEqual(
      scripts,
      [...new Set([...readdirSync(join(REPO_ROOT, "scripts")), ...EXTRAS_SCRIPTS])].sort(),
    );
    assert.deepEqual(
      readFileSync(join(rt, "scripts", "README.md")),
      readFileSync(join(REPO_ROOT, "scripts", "README.md")),
      "the runtime keeps the default plugin's index",
    );
    const extras = readExtrasCatalog(REPO_ROOT, readSkillCatalog(REPO_ROOT));
    const named = [...extras.skills, ...extras.commands].flatMap((source) => pluginRootScripts(source.text));
    assert.ok(named.length >= 2);
    for (const script of named) assert.ok(existsSync(join(rt, script)), `the runtime is missing ${script}`);
  });
});

// Claude Code starts a plugin's hook as
//   node "${CLAUDE_PLUGIN_ROOT}/hooks/<script>"
// with the plugin root set to the folder it keeps that plugin in. For
// ci-extras that folder holds this tree and nothing else, so the script and
// everything it imports have to be inside it.
describe("ci-extras: the hook it registers", () => {
  interface HooksFile {
    hooks: Record<string, Array<{ matcher?: string; hooks: Array<{ type: string; command: string; timeout: number }> }>>;
  }
  const HOOK_COMMAND = 'node "${CLAUDE_PLUGIN_ROOT}/hooks/companion-preference.mjs"';
  const hooksFile = (pluginRoot: string): HooksFile => readJson<HooksFile>(join(pluginRoot, "hooks", "hooks.json"));
  const groupsOf = (file: HooksFile): HooksFile["hooks"][string] => Object.values(file.hooks).flat();
  const commandsOf = (file: HooksFile): string[] => groupsOf(file).flatMap((group) => group.hooks.map((hook) => hook.command));
  const hookScripts = (dir: string): string[] => readdirSync(dir).filter((file) => file.endsWith(".mjs")).sort();

  // What a Claude Code session with companion_preference set to
  // strict-companions sends when the agent calls the tdd-workflow skill. The
  // hook answers with a deny and writes one telemetry row, so a run that got
  // that far loaded every module it imports. The child sees none of the
  // developer's own CI_* or CLAUDE_* settings.
  const INHERITED_ENV = new Set(["path", "pathext", "systemroot", "systemdrive", "windir", "comspec", "temp", "tmp", "tmpdir"]);
  function runSkillCall(script: string): { status: number | null; stdout: string; stderr: string; rows: Array<Record<string, unknown>> } {
    const root = mkdtempSync(join(tmpdir(), "ci-opt-hook-"));
    tempDirs.push(root);
    const home = join(root, "home");
    const project = join(root, "project");
    mkdirSync(join(home, ".claude"), { recursive: true });
    mkdirSync(project, { recursive: true });
    writeFileSync(
      join(home, ".claude", "settings.json"),
      JSON.stringify({ continuous_improvement: { companion_preference: "strict-companions" } }),
    );
    const env: NodeJS.ProcessEnv = { HOME: home, USERPROFILE: home, CLAUDE_PROJECT_DIR: project };
    for (const [name, value] of Object.entries(process.env)) {
      if (INHERITED_ENV.has(name.toLowerCase())) env[name] = value;
    }
    const result = spawnSync(process.execPath, [script], {
      input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Skill", tool_input: { skill: "tdd-workflow" } }),
      encoding: "utf8",
      env,
      timeout: 60_000,
    });
    if (result.error) throw result.error;
    const instincts = join(home, ".claude", "instincts");
    const rows = (existsSync(instincts) ? readdirSync(instincts) : [])
      .map((bucket) => join(instincts, bucket, "companion-preference.jsonl"))
      .filter((file) => existsSync(file))
      .flatMap((file) => readFileSync(file, "utf8").trim().split("\n"))
      .map((line) => JSON.parse(line) as Record<string, unknown>);
    return { status: result.status, stdout: result.stdout, stderr: result.stderr, rows };
  }

  function assertDenied(run: ReturnType<typeof runSkillCall>): void {
    assert.equal(run.stderr, "", "the hook printed to stderr, as it does when a module fails to load");
    assert.equal(run.status, 0);
    const out = JSON.parse(run.stdout) as {
      hookSpecificOutput: { hookEventName: string; permissionDecision: string; permissionDecisionReason: string };
    };
    assert.equal(out.hookSpecificOutput.hookEventName, "PreToolUse");
    assert.equal(out.hookSpecificOutput.permissionDecision, "deny");
    assert.match(out.hookSpecificOutput.permissionDecisionReason, /strict-companions/);
    assert.equal(run.rows.length, 1, "one telemetry row for one call");
    assert.equal(run.rows[0]!.hook, "companion-preference");
    assert.equal(run.rows[0]!.ci_skill, "tdd-workflow");
    assert.equal(run.rows[0]!.action, "block-not-installed");
  }

  it("its hooks.json registers companion-preference on a Skill call and nothing else", () => {
    const file = hooksFile(EXTRAS_ROOT);
    assert.deepEqual(file, getExtrasHooksConfig());
    assert.deepEqual(Object.keys(file.hooks), ["PreToolUse"]);
    assert.deepEqual(file.hooks.PreToolUse!.map((group) => group.matcher), ["Skill"]);
    assert.deepEqual(commandsOf(file), [HOOK_COMMAND]);
    assert.ok(file.hooks.PreToolUse![0]!.hooks[0]!.timeout >= 15, "too short for a cold Node start on a loaded Windows host");
  });

  it("the default plugin neither ships the script nor registers it", () => {
    assert.ok(!existsSync(join(CORE_ROOT, "hooks", EXTRAS_HOOK)), "the default bundle still carries the script");
    for (const file of [hooksFile(CORE_ROOT), getPluginHooksConfig() as HooksFile]) {
      assert.deepEqual(commandsOf(file).filter((command) => command.includes("companion-preference")), []);
      const onSkill = groupsOf(file).filter((group) => (group.matcher ?? "").split("|").includes("Skill"));
      assert.deepEqual(onSkill, [], "the default plugin starts a process on a Skill call");
    }
  });

  it("no script is registered by both plugins, which would run it twice when both are installed", () => {
    const core = new Set(commandsOf(hooksFile(CORE_ROOT)));
    assert.deepEqual(commandsOf(hooksFile(EXTRAS_ROOT)).filter((command) => core.has(command)), []);
  });

  it("the script is still built to hooks/ at the repository root, and the default bundle carries every other hook", () => {
    assert.ok(existsSync(join(REPO_ROOT, "src", "hooks", "companion-preference.mts")));
    const built = hookScripts(join(REPO_ROOT, "hooks"));
    assert.ok(built.includes(EXTRAS_HOOK));
    assert.deepEqual(hookScripts(join(CORE_ROOT, "hooks")), built.filter((file) => file !== EXTRAS_HOOK));
    assert.deepEqual(hookScripts(join(EXTRAS_ROOT, "hooks")), [EXTRAS_HOOK]);
  });

  it("the bundled script and lib files are byte for byte the built ones", () => {
    for (const file of [`hooks/${EXTRAS_HOOK}`, ...EXTRAS_HOOK_LIBS.map((name) => `lib/${name}`)]) {
      assert.deepEqual(readFileSync(join(EXTRAS_ROOT, file)), readFileSync(join(REPO_ROOT, file)), `bundle drift: ${file}`);
    }
  });

  it("lib/ holds exactly the files the hook imports, directly or through another of them", () => {
    const closure = new Set<string>();
    const queue = [`hooks/${EXTRAS_HOOK}`];
    while (queue.length > 0) {
      const file = queue.pop()!;
      for (const specifier of relativeImports(readFileSync(join(REPO_ROOT, file), "utf8"))) {
        const target = posix.normalize(posix.join(posix.dirname(file), specifier));
        if (closure.has(target)) continue;
        closure.add(target);
        queue.push(target);
      }
    }
    assert.deepEqual([...closure].sort(), EXTRAS_HOOK_LIBS.map((name) => `lib/${name}`));
    assert.deepEqual(readdirSync(join(EXTRAS_ROOT, "lib")).sort(), EXTRAS_HOOK_LIBS);
  });

  it("runs from inside plugins/ci-extras: a Skill call it refuses is denied and logged", () => {
    assertDenied(runSkillCall(join(EXTRAS_ROOT, "hooks", EXTRAS_HOOK)));
  });

  it("runs from a copy of the bundle alone, as an installed plugin is kept", () => {
    const installed = mkdtempSync(join(tmpdir(), "ci-opt-plugin-"));
    tempDirs.push(installed);
    cpSync(EXTRAS_ROOT, installed, { recursive: true });
    assertDenied(runSkillCall(join(installed, "hooks", EXTRAS_HOOK)));
  });

  it("the bundle's own text says it registers a hook", () => {
    const readme = readFileSync(join(EXTRAS_ROOT, "README.md"), "utf8");
    assert.ok(readme.includes("hooks/hooks.json"), "README.md does not list hooks/hooks.json");
    assert.ok(readme.includes(`hooks/${EXTRAS_HOOK}`), `README.md does not name hooks/${EXTRAS_HOOK}`);
    assert.doesNotMatch(readme, /registers no hook/);
  });
});

describe("ci-extras: the manifests", () => {
  interface Manifest {
    name: string;
    version: string;
    description: string;
    dependencies?: string[];
  }
  interface Marketplace {
    plugins: Array<{ name: string; source: string; version: string; description: string }>;
  }

  it("the plugin manifest depends on the default plugin and takes the package version", () => {
    const manifest = readJson<Manifest>(join(EXTRAS_ROOT, ".claude-plugin", "plugin.json"));
    assert.deepEqual(manifest, getExtrasPluginManifest());
    assert.equal(manifest.name, "ci-extras");
    assert.deepEqual(manifest.dependencies, ["continuous-improvement"]);
    assert.equal(manifest.version, VERSION);
    assert.equal(manifest.version, readJson<{ version: string }>(join(REPO_ROOT, "package.json")).version);
  });

  it("the description names every skill the bundle holds and says it is optional", () => {
    const { description } = getExtrasPluginManifest();
    for (const name of EXTRAS_SKILLS) assert.ok(description.includes(name), `${name} is not in the description`);
    assert.match(description, /Optional/);
    assert.match(description, /[Nn]ot installed by default/);
  });

  it("the marketplace lists it second, from ./plugins/ci-extras, before the vendored companions", () => {
    const { plugins } = readJson<Marketplace>(join(REPO_ROOT, ".claude-plugin", "marketplace.json"));
    assert.equal(plugins[0]!.name, PACKAGE_NAME);
    const entry = plugins[1]!;
    assert.equal(entry.name, "ci-extras");
    assert.equal(entry.source, "./plugins/ci-extras");
    assert.equal(entry.version, VERSION);
    assert.equal(entry.description, getExtrasPluginManifest().description);
    assert.equal(plugins.length, 6);
    assert.deepEqual(
      plugins.slice(2).filter((plugin) => !plugin.source.startsWith("./third-party/")),
      [],
    );
  });

  it("its description never states a bundled-skill count, which verify:skill-count reads", () => {
    assert.doesNotMatch(getExtrasPluginManifest().description, /\d+ bundled skills/);
  });
});

describe("ci-extras: the source root", () => {
  it("extras/README.md says it is optional and carries the three restore commands", () => {
    const readme = readFileSync(join(SOURCE_ROOT, "README.md"), "utf8");
    assert.ok(readme.includes("Optional. Not installed by default."));
    for (const command of RESTORE_COMMANDS) assert.ok(readme.includes(command), `missing: ${command}`);
  });

  it("no script name is in both scripts/ and extras/scripts/", () => {
    const names = (dir: string): string[] => (existsSync(dir) ? readdirSync(dir) : []);
    const core = new Set(names(join(REPO_ROOT, "scripts")).filter((name) => name !== "README.md"));
    assert.deepEqual(names(join(SOURCE_ROOT, "scripts")).filter((name) => core.has(name)), []);
  });
});

describe("ci-extras: what a checkout on another machine gets", () => {
  it("every relative import of a bundled .mjs is a file in the bundle", () => {
    const missing = listFiles(EXTRAS_ROOT)
      .filter((file) => file.endsWith(".mjs"))
      .flatMap((file) =>
        relativeImports(readFileSync(join(EXTRAS_ROOT, file), "utf8"))
          .filter((specifier) => !existsSync(join(EXTRAS_ROOT, dirname(file), specifier)))
          .map((specifier) => `${file} imports ${specifier}`),
      );
    assert.deepEqual(missing, []);
  });

  it("every .mjs and .sh in both bundles is 100755 in the git index", () => {
    const listed = execFileSync(
      "git",
      ["ls-files", "-s", "--", ...BUNDLES.map((bundle) => bundle.pluginRoot)],
      { cwd: REPO_ROOT, encoding: "utf8" },
    )
      .split("\n")
      .filter((line) => /\.(mjs|sh)$/.test(line));
    assert.ok(listed.length > 0, "git listed no bundled .mjs or .sh");
    assert.deepEqual(listed.filter((line) => !line.startsWith("100755 ")), []);
  });
});
