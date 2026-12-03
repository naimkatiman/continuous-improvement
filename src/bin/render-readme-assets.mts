#!/usr/bin/env node

/**
 * README images
 *
 * Draws the README's images under assets/readme/ as SVG: the terminal cards
 * from the real runs in demo/captures/demos.json (written by
 * bin/capture-readme-demos.mjs), the two diagrams, and the two pillars with
 * the loop from lib/loop-stages.mjs. Every line a card shows
 * as output is looked up in the capture first, and drawing fails when it is
 * not there, so a card cannot show output nobody ran. Monospace is kept for
 * commands, paths and captured output. The agents map is drawn
 * by bin/check-agent-matrix.mjs from the support table instead.
 *
 * The landing page shows the same force-push capture as markup: the panel
 * between the demo-force-push markers in docs/landing/index.html is written
 * from the capture here, under the same rule.
 *
 * The dry-run picture shows the installer's line "would write N skills". Its
 * caption states N, and so does its alt text in README.md. Both are written
 * from that line of the capture (dryRunSkillCount), so a new skill moves the
 * card, the caption and the alt text together once the capture is recorded
 * again. bin/check-generated-docs.mjs reads the same number for its pin of
 * README.md, which `npm run verify:all` checks.
 *
 * `--write` writes only the files that changed and prints one `wrote <file>`
 * line for each: `npm run fix:counts` runs it every time, after
 * bin/capture-readme-demos.mjs.
 *
 * Usage:
 *   node bin/render-readme-assets.mjs            # exit 1 when a committed image, the landing panel or the alt-text count differs
 *   node bin/render-readme-assets.mjs --write    # redraw what differs: the images, the landing panel, the count in the alt text
 *
 * GitHub and npm load these files by relative path from the default branch, so
 * an image must be merged before the release that references it.
 */

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { argv, cwd, exit } from "node:process";
import { pathToFileURL } from "node:url";

import { CAPTURE_FILE, type Capture, type Demo, type Step } from "./capture-readme-demos.mjs";
import { spliceBlock } from "./check-agent-matrix.mjs";
import { rewritePin } from "../lib/count-pins.mjs";
import { LOOP_STAGES, PILLARS, type LoopMark, type LoopStage, markCounts } from "../lib/loop-stages.mjs";
import { IMAGE_WIDTH, PAD, type Span, arrow, charsFit, rect, richText, svgDocument, text, wrap, wrapRanges } from "../lib/readme-svg.mjs";

export const ASSET_DIR = "assets/readme";
export const LANDING_PAGE = "docs/landing/index.html";
export const LANDING_DEMO_START = "<!-- demo-force-push:start -->";
export const LANDING_DEMO_END = "<!-- demo-force-push:end -->";
export const README_FILE = "README.md";

type Tone = "tx" | "mute" | "deny" | "ok" | "accent" | "warn";

/** One drawn line. `text` is output from the capture and is checked against it; `prefix` and `suffix` are labels. */
export interface CardLine {
  text: string;
  tone: Tone;
  mono: boolean;
  evidence: boolean;
  prefix?: string;
  suffix?: string;
  bold?: boolean;
  /** The line is Markdown from the capture: draw `**x**` bold and a heading without its `#`. */
  md?: boolean;
}

export interface Asset {
  file: string;
  svg: string;
  /** The captures the image shows output from. */
  demos: string[];
  /** Every output string the image shows; each must be in the capture. */
  evidence: string[];
}

/** Every string a demo holds, raw and with each JSON line's string values decoded. */
export function demoCorpus(demo: Demo): string {
  const parts: string[] = [];
  const strings = (value: unknown): void => {
    if (typeof value === "string") parts.push(value);
    else if (Array.isArray(value)) value.forEach(strings);
    else if (value !== null && typeof value === "object") Object.values(value).forEach(strings);
  };
  for (const step of demo.steps) {
    parts.push(step.label, step.run, `exit ${step.exit}`, ...(step.files ?? []));
    for (const field of [step.stdin ?? "", step.stdout, step.stderr]) {
      parts.push(field);
      for (const line of field.split("\n")) {
        try {
          strings(JSON.parse(line));
        } catch {
          // a plain text line is already in the corpus
        }
      }
    }
  }
  return parts.join("\n");
}

function demoById(capture: Capture, id: string): Demo {
  const demo = capture.demos.find((d) => d.id === id);
  if (!demo) throw new Error(`${CAPTURE_FILE} has no demo "${id}"; run \`node bin/capture-readme-demos.mjs\``);
  return demo;
}

function stepOf(demo: Demo, label: string): Step {
  const step = demo.steps.find((s) => s.label === label);
  if (!step) throw new Error(`demo ${demo.id} has no step "${label}"`);
  return step;
}

/** The string value at `key` in the first JSON line of the output. */
function jsonField(output: string, ...keys: string[]): string {
  for (const line of output.split("\n")) {
    let at: unknown;
    try {
      at = JSON.parse(line);
    } catch {
      continue;
    }
    for (const key of keys) at = at !== null && typeof at === "object" ? (at as Record<string, unknown>)[key] : undefined;
    if (typeof at === "string") return at;
  }
  throw new Error(`no ${keys.join(".")} in ${output.slice(0, 80)}`);
}

/** The `"key":"deny"` pair an agent's reply carries, exactly as printed. */
function decision(output: string): string {
  const match = /"(?:permissionDecision|decision|permission)":"deny"/.exec(output);
  if (!match) throw new Error(`no deny decision in ${output.slice(0, 80)}`);
  return match[0];
}

function firstLine(text: string, starting: string): string {
  const line = text.split("\n").find((l) => l.startsWith(starting));
  if (line === undefined) throw new Error(`no line starting "${starting}"`);
  return line;
}

const isQuietAllow = (step: Step): boolean => step.exit === 0 && step.stdout === "" && step.stderr === "";

/** How one agent got its deny: the decision pair it printed, or its exit code when the reason went to stderr, and the rule line of the reason. */
function denyOf(step: Step): { reply: string; rule: string } {
  const reply = step.stdout !== "" ? decision(step.stdout) : `exit ${step.exit}`;
  const reason = step.stdout !== "" ? jsonField(step.stdout, ...(step.stdout.includes("hookSpecificOutput") ? ["hookSpecificOutput", "permissionDecisionReason"] : step.stdout.includes("user_message") ? ["user_message"] : step.stdout.includes('"reason"') ? ["reason"] : ["permissionDecisionReason"])) : step.stderr;
  return { reply, rule: firstLine(reason, "Matched rule:") };
}

const out = (t: string, tone: Tone = "tx", extra: Partial<CardLine> = {}): CardLine => ({ text: t, tone, mono: true, evidence: true, ...extra });
const label = (t: string, tone: Tone = "tx", extra: Partial<CardLine> = {}): CardLine => ({ text: t, tone, mono: false, evidence: false, ...extra });

// Monospace is for commands, paths and captured output; explanations are in the sans face.
const LINE = { mono: 18, sans: 18, height: 26 } as const;
const TITLE = 22;
const INNER = IMAGE_WIDTH - 2 * PAD - 32;

/**
 * A captured line as plain text plus its bold ranges. With `md`, a Markdown
 * heading loses its `#` marks and is bold, and each `**x**` is drawn bold
 * without the asterisks. The evidence check reads the raw line, not this.
 */
function plainOf(line: CardLine): { plain: string; bold: Array<[number, number]> } {
  if (!line.md) return { plain: line.text, bold: line.bold ? [[0, line.text.length]] : [] };
  const heading = /^#+\s+(.*)$/.exec(line.text);
  if (heading) return { plain: heading[1]!, bold: [[0, heading[1]!.length]] };
  const parts = line.text.split("**");
  if (parts.length % 2 === 0) return { plain: line.text, bold: line.bold ? [[0, line.text.length]] : [] };
  let plain = "";
  const bold: Array<[number, number]> = [];
  parts.forEach((part, i) => {
    if (i % 2 === 1 || line.bold) bold.push([plain.length, plain.length + part.length]);
    plain += part;
  });
  return { plain, bold };
}

function spansIn(plain: string, bold: ReadonlyArray<readonly [number, number]>, from: number, to: number): Span[] {
  const cuts = new Set([from, to]);
  for (const [a, b] of bold) for (const at of [a, b]) if (at > from && at < to) cuts.add(at);
  const points = [...cuts].sort((x, y) => x - y);
  const spans: Span[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const isBold = bold.some(([s, e]) => a >= s && b <= e);
    spans.push({ text: plain.slice(a, b), bold: isBold });
  }
  return spans;
}

interface Laid {
  spans: Span[];
  tone: Tone;
  mono: boolean;
}

/**
 * Wrap a line to the card. The prefix stays on the first piece and the suffix
 * on the last; a continuation is indented under the text after the line's
 * indent and bullet, and by at least two spaces.
 */
function layout(lines: readonly CardLine[]): Laid[] {
  return lines.flatMap((line) => {
    const { plain, bold } = plainOf(line);
    const size = line.mono ? LINE.mono : LINE.sans;
    const max = charsFit(INNER, size, line.mono ? "mono" : line.bold ? "bold" : "sans");
    const prefix = line.prefix ?? "";
    const lead = /^\s*(?:[-·ℹ•]\s+)?/.exec(plain)?.[0].length ?? 0;
    const hang = " ".repeat(Math.max(2, prefix.length + lead));
    const ranges = plain === "" ? [[0, 0] as [number, number]] : wrapRanges(plain, Math.max(8, max - prefix.length), Math.max(8, max - hang.length));
    return ranges.map(([a, b], i) => {
      const spans: Span[] = [];
      if (i === 0 && prefix !== "") spans.push({ text: prefix, bold: line.bold });
      if (i > 0) spans.push({ text: hang });
      spans.push(...spansIn(plain, bold, a, b));
      if (i === ranges.length - 1 && line.suffix) spans.push({ text: line.suffix });
      return { spans, tone: line.tone, mono: line.mono };
    });
  });
}

function drawLine(x: number, y: number, line: Laid): string {
  return richText(x, y, line.mono ? LINE.mono : LINE.sans, `${line.tone}${line.mono ? " mono" : ""}`, line.spans);
}

interface Section {
  heading?: string;
  lines: CardLine[];
}

/** A terminal card: a title, then sections of lines on a panel. */
function card(file: string, demo: Demo, title: string, desc: string, sections: readonly Section[]): Asset {
  const body: string[] = [];
  let y = PAD + TITLE;
  body.push(text(PAD, y, TITLE, "tx b", title));
  y += 16;
  const evidence = sections.flatMap((s) => s.lines.filter((l) => l.evidence && l.text.trim() !== "").map((l) => l.text.trim()));
  const laid = sections.map((s) => ({ heading: s.heading, lines: layout(s.lines) }));
  const panelTop = y;
  const panelH = laid.reduce((h, s) => h + (s.heading === undefined ? 0 : LINE.height + 6) + s.lines.length * LINE.height + 18, 14);
  body.push(rect(PAD, panelTop, IMAGE_WIDTH - 2 * PAD, panelH, "panel"));
  y += 14;
  laid.forEach((s, i) => {
    if (i > 0) body.push(`<line x1="${PAD + 16}" y1="${y - 4}" x2="${IMAGE_WIDTH - PAD - 16}" y2="${y - 4}" class="rule" stroke-width="1"/>`);
    if (s.heading !== undefined) {
      y += LINE.height;
      body.push(text(PAD + 16, y, LINE.sans, "tx b", s.heading));
      y += 6;
    }
    for (const line of s.lines) {
      y += LINE.height;
      body.push(drawLine(PAD + 16, y, line));
    }
    y += 18;
  });
  y = panelTop + panelH + PAD;
  return { file, demos: [demo.id], evidence, svg: svgDocument({ height: y, title, desc, body }) };
}

/** One force push, six agents' replies from one hook file, and git status allowed on all six. */
function forcePushCard(capture: Capture): Asset {
  const deny = demoById(capture, "force-push");
  const allow = demoById(capture, "git-status");
  const command = jsonField(deny.steps[0]!.stdin ?? "", "tool_input", "command");
  if (!allow.steps.every(isQuietAllow)) throw new Error("git-status: a step printed something or exited non-zero");
  const evidence: string[] = [command];
  const body: string[] = [];
  const title = "One hook file, six agents, the same refusal";
  const right = IMAGE_WIDTH - PAD - 16;
  let y = PAD + TITLE;
  body.push(text(PAD, y, TITLE, "tx b", title));
  y += 16;
  body.push(rect(PAD, y, IMAGE_WIDTH - 2 * PAD, 48, "panel"));
  body.push(richText(PAD + 16, y + 31, 20, "tx mono", [{ text: "$ " }, { text: command, bold: true }]));
  y += 48 + 30;
  body.push(text(PAD + 16, y, LINE.sans, "mute", "Agent"));
  body.push(text(right, y, LINE.sans, "mute", "How the agent gets the deny", "end"));
  y += 12;
  for (const step of deny.steps) {
    const { reply, rule } = denyOf(step);
    evidence.push(reply, rule);
    const h = 66;
    body.push(rect(PAD, y, IMAGE_WIDTH - 2 * PAD, h, "deny-bg"));
    body.push(text(PAD + 16, y + 28, 20, "tx b", step.label));
    body.push(text(right, y + 28, LINE.mono, "deny mono b", reply + (step.stdout === "" ? ", reason on stderr" : ""), "end"));
    body.push(text(PAD + 16, y + 54, LINE.mono, "tx mono", rule));
    y += h + 8;
  }
  y += 4;
  const status = jsonField(allow.steps[0]!.stdin ?? "", "tool_input", "command");
  evidence.push(status);
  body.push(rect(PAD, y, IMAGE_WIDTH - 2 * PAD, 52, "ok-bg"));
  body.push(text(PAD + 16, y + 33, 20, "ok mono b", `$ ${status}`));
  body.push(text(right, y + 33, LINE.sans, "tx", `allowed on all ${allow.steps.length}: exit 0, no output`, "end"));
  y += 52 + PAD;
  return {
    file: `${ASSET_DIR}/demo-force-push.svg`,
    demos: ["force-push", "git-status"],
    evidence,
    svg: svgDocument({
      height: y,
      title,
      desc: `${command} sent through hooks/gateguard.mjs as ${deny.steps.map((s) => s.label).join(", ")}. Each reply is a deny in that agent's own format naming the rule git-push-force; git status is allowed on all six with no output.`,
      body,
    }),
  };
}

/** The words that state how many skills the dry-run picture shows, wherever a file states them: one match is the whole string. */
export const DRY_RUN_COUNT = /(?<![\w.,-])\d+ skills it would write/g;

/** Those words for a count: the caption of the picture and its alt text in README.md both hold this string. */
export function dryRunCountText(skills: number): string {
  return `${skills} skills it would write`;
}

/**
 * How many skills the captured dry run of the installer says it would write:
 * the N of its line "would write N skills". Null when the capture holds no
 * such line, whatever else it holds.
 */
export function findDryRunSkillCount(capture: Capture): number | null {
  const demos = (capture as Partial<Capture> | null)?.demos;
  const step = Array.isArray(demos) ? demos.find((demo) => demo?.id === "install-dry-run")?.steps?.find((s) => s?.label === "dry run") : undefined;
  const match = /would write (\d+) skills\b/.exec(typeof step?.stdout === "string" ? step.stdout : "");
  return match ? Number(match[1]) : null;
}

/** That count, for drawing. Throws when the capture holds no such line, so the picture never states a number nobody ran. */
export function dryRunSkillCount(capture: Capture): number {
  const skills = findDryRunSkillCount(capture);
  if (skills === null) {
    throw new Error(`the install-dry-run demo in ${CAPTURE_FILE} prints no "would write N skills" line; run \`npm run build && node bin/capture-readme-demos.mjs\``);
  }
  return skills;
}

function installCard(capture: Capture): Asset {
  const demo = demoById(capture, "install-dry-run");
  const step = stepOf(demo, "dry run");
  const lines = step.stdout.split("\n").filter((l) => l.trim() !== "");
  return card(`${ASSET_DIR}/demo-install-dry-run.svg`, demo, "What --dry-run prints for Gemini CLI", `The installer's dry run for --target gemini --hooks, run through npx: the runtime copy, settings.json, GEMINI.md and ${dryRunCountText(dryRunSkillCount(capture))}, two notes on Gemini CLI, and nothing written.`, [
    { lines: [out(step.run, "tx", { prefix: "$ ", bold: true })] },
    { lines: lines.map((l) => out(l, l.includes("would") ? "tx" : l.startsWith("Dry run") ? "ok" : "mute")) },
    { lines: [label("Files in the project afterwards:", "mute"), out((step.files ?? []).join(", "), "ok")] },
  ]);
}

function blindEditCard(capture: Capture): Asset {
  const demo = demoById(capture, "blind-edit-codex");
  const [first, edit, read, again] = demo.steps;
  if (!first || !edit || !read || !again) throw new Error("blind-edit-codex: expected four steps");
  for (const s of [first, read, again]) if (!isQuietAllow(s)) throw new Error(`blind-edit-codex: "${s.label}" printed something`);
  const reason = jsonField(edit.stdout, "hookSpecificOutput", "permissionDecisionReason");
  const quiet = (script: string): CardLine => label(`${script}: exit 0, no output`, "mute", { mono: true });
  return card(`${ASSET_DIR}/demo-blind-edit.svg`, demo, "Codex CLI: an edit before a read is refused", "Codex CLI sends an apply_patch of src/app.ts before reading it and the guard denies it; after a logged read the same patch is allowed.", [
    { heading: `1. ${first.label}`, lines: [quiet("bin/observe.mjs")] },
    { heading: `2. ${edit.label}`, lines: [out(jsonField(edit.stdin ?? "", "tool_name"), "tx", { prefix: "tool call: " }), out(decision(edit.stdout), "deny", { bold: true }), out(firstLine(reason, "This session's"), "tx")] },
    { heading: `3. ${read.label}`, lines: [out(jsonField(read.stdin ?? "", "tool_input", "command"), "tx", { prefix: "$ " }), quiet("bin/observe.mjs")] },
    { heading: `4. ${again.label}`, lines: [label("hooks/gateguard.mjs: exit 0, no output", "ok", { mono: true, bold: true }), label("so the patch goes through", "ok")] },
  ]);
}

function sessionCard(capture: Capture): Asset {
  const demo = demoById(capture, "session-lesson");
  const save = stepOf(demo, "ci_create_instinct over MCP");
  const start = stepOf(demo, "Gemini CLI starts a session");
  const created = jsonField(save.stdout, "result", "content", "0", "text");
  const context = jsonField(start.stdout, "hookSpecificOutput", "additionalContext");
  const head = firstLine(context, "Notes from");
  const sentence = head.slice(0, head.indexOf(".") + 1);
  const lesson = firstLine(context, "- ");
  return card(`${ASSET_DIR}/demo-session-lesson.svg`, demo, "A saved lesson reaches the next session", "A lesson saved with the ci_create_instinct MCP tool is printed into Gemini CLI's context by hooks/session.mjs when the next session starts.", [
    { heading: "1. Save a lesson with the MCP tool ci_create_instinct", lines: [out(created, "tx", { md: true }), out((save.files ?? []).join(", "), "mute")] },
    { heading: "2. Gemini CLI starts a session; hooks/session.mjs answers", lines: [out(sentence, "mute", { suffix: " ..." }), out(lesson, "accent", { bold: true })] },
  ]);
}

function lintCard(capture: Capture): Asset {
  const demo = demoById(capture, "lint-transcript");
  const step = stepOf(demo, "lint");
  const report = step.stdout.split("\n").filter((l) => l.trim() !== "" && !l.startsWith("---") && !l.startsWith("*Generated"));
  return card(`${ASSET_DIR}/demo-lint-transcript.svg`, demo, "The transcript linter on an unchecked edit", "ci-lint-transcript scores a two-event session, an edit with no lookup and a commit with no test run, at 43 of 100 with two HIGH violations, each named after one of the 7 Laws.", [
    { lines: [out(step.run.replace(/^npx -p continuous-improvement /, ""), "tx", { prefix: "$ ", bold: true }), label("session.jsonl: an Edit of src/app.ts, then a git commit", "mute")] },
    { lines: report.map((l) => out(l, l.includes("[HIGH]") ? "deny" : l.startsWith("**Score") ? "tx" : "mute", { md: true, bold: l.includes("[HIGH]") })) },
  ]);
}

/** The push gate switched on: one push to main, and the deny hooks/hook-pack.mjs answers with. */
function pushGateCard(capture: Capture): Asset {
  const demo = demoById(capture, "push-gate");
  const step = demo.steps[0];
  if (!step) throw new Error("push-gate: expected one step");
  const reason = jsonField(step.stdout, "hookSpecificOutput", "permissionDecisionReason");
  return card(`${ASSET_DIR}/demo-push-gate.svg`, demo, "A push to main with the push gate on", `With CI_HOOKPACK_GATE=block set, ${step.label} sends a push to main to hooks/hook-pack.mjs and gets a deny whose reason names the protected branch.`, [
    { heading: `1. ${step.label} asks to run`, lines: [out(jsonField(step.stdin ?? "", "tool_input", "command"), "tx", { prefix: "$ ", bold: true })] },
    { heading: "2. The hook, with the switch set, answers", lines: [out(step.run, "mute"), out(decision(step.stdout), "deny", { bold: true }), out(reason, "tx")] },
  ]);
}

/** The goal check: one goal, a log that left it and a log that follows it. */
function goalCheckCard(capture: Capture): Asset {
  const demo = demoById(capture, "goal-check");
  const [init, drift, onGoal] = demo.steps;
  if (!init || !drift || !onGoal) throw new Error("goal-check: expected three steps");
  const reply = (step: Step): string => jsonField(step.stdout, "result", "content", "0", "text");
  const verdict = (step: Step, want: string, tone: Tone): CardLine[] => {
    const status = firstLine(reply(step), "**Status:**");
    if (!status.endsWith(` ${want}`)) throw new Error(`goal-check: "${step.label}" answered ${status}, not ${want}`);
    return [out(status, tone, { md: true, bold: true }), out(firstLine(reply(step), "**Score:**"), "tx", { md: true })];
  };
  const name = (step: Step): string => step.label.slice(step.label.indexOf(", ") + 2);
  return card(`${ASSET_DIR}/demo-goal-check.svg`, demo, "The goal check on two tool-call logs", "The ci_plan_init MCP tool writes a goal into task_plan.md. The ci_goal_check MCP tool then answers DRIFT for four logged calls that share no keyword with the goal, and ON GOAL for four that do.", [
    { heading: "1. ci_plan_init writes task_plan.md", lines: [out(firstLine(reply(init), "**Goal:**"), "tx", { md: true })] },
    { heading: `2. ci_goal_check: ${name(drift)}`, lines: [...verdict(drift, "DRIFT", "deny"), out(firstLine(reply(drift), "**Goal keywords:**"), "mute", { md: true })] },
    { heading: `3. ci_goal_check: ${name(onGoal)}`, lines: verdict(onGoal, "ON GOAL", "ok") },
  ]);
}

/** A line in a diagram box: a path or command in monospace, an explanation in the sans face. */
interface BoxLine {
  t: string;
  mono?: boolean;
}

interface Box {
  x: number;
  y: number;
  w: number;
  cls: string;
  title: string;
  titleTone: Tone;
  lines: BoxLine[];
  /** The tone of the lines under the title. On a tinted fill it is the text color. */
  lineTone?: Tone;
}

const BOX = { title: 20, line: 18, step: 25 } as const;

/** A box's lines after wrapping to its width. */
function boxLines(b: Box): BoxLine[] {
  return b.lines.flatMap((line) => wrap(line.t, charsFit(b.w - 32, BOX.line, line.mono ? "mono" : "sans")).map((t) => ({ t, mono: line.mono })));
}

function boxHeight(b: Box): number {
  return 44 + boxLines(b).length * BOX.step;
}

function drawBox(b: Box): string[] {
  if (b.title.length > charsFit(b.w - 32, BOX.title, "bold")) throw new Error(`box title too long for its width: ${b.title}`);
  const lines = boxLines(b);
  const drawn: string[] = [rect(b.x, b.y, b.w, boxHeight(b), b.cls)];
  drawn.push(text(b.x + 16, b.y + 30, BOX.title, `${b.titleTone} b`, b.title));
  lines.forEach((line, i) => drawn.push(text(b.x + 16, b.y + 57 + i * BOX.step, BOX.line, `${b.lineTone ?? "mute"}${line.mono ? " mono" : ""}`, line.t)));
  return drawn;
}

/** How a tool call goes through: the guard decides, an allowed call is logged, saved lessons load at the next start. */
function heroFlow(): Asset {
  const body: string[] = [];
  const left = PAD + 28;
  const full = IMAGE_WIDTH - PAD - left;
  const half = (full - 16) / 2;
  const gap = 36;
  let y = PAD;
  const ask: Box = { x: left, y, w: full, cls: "panel", title: "1. The agent asks to run a tool call", titleTone: "tx", lines: [{ t: "a shell command, an edit, a write" }] };
  y += boxHeight(ask) + gap;
  const guard: Box = { x: left, y, w: full, cls: "accent-bg", title: "2. The guard hook decides first", titleTone: "accent", lines: [{ t: "hooks/gateguard.mjs", mono: true }, { t: "answers in the format the agent reads" }] };
  y += boxHeight(guard) + gap;
  const refused: Box = { x: left, y, w: half, cls: "deny-bg", title: "Refused", titleTone: "deny", lines: [{ t: "the reply names the rule" }, { t: "the call does not run" }] };
  const allowed: Box = { x: left + half + 16, y, w: half, cls: "ok-bg", title: "Allowed", titleTone: "ok", lines: [{ t: "the hook prints nothing" }, { t: "and the call runs" }] };
  y += Math.max(boxHeight(refused), boxHeight(allowed)) + gap;
  const log: Box = { x: left, y, w: full, cls: "panel", title: "3. The call gets one log row", titleTone: "tx", lines: [{ t: "bin/observe.mjs", mono: true }, { t: "redacted, on your own disk" }] };
  y += boxHeight(log) + gap;
  const next: Box = { x: left, y, w: full, cls: "panel", title: "4. Lessons load at the next session", titleTone: "tx", lines: [{ t: "hooks/session.mjs", mono: true }, { t: "at most 10 lines" }] };
  y += boxHeight(next);
  for (const b of [ask, guard, refused, allowed, log, next]) body.push(...drawBox(b));
  const down = (x: number, from: Box, to: Box): string => arrow(x, from.y + boxHeight(from) + 2, x, to.y - 2);
  const mid = left + full / 2;
  const allowedMid = allowed.x + half / 2;
  body.push(down(mid, ask, guard));
  body.push(down(left + half / 2, guard, refused));
  body.push(down(allowedMid, guard, allowed));
  body.push(down(allowedMid, allowed, log));
  body.push(down(allowedMid, log, next));
  // The loop back to the agent, in the lane at the left.
  const lane = PAD + 10;
  const from = next.y + boxHeight(next) / 2;
  const to = ask.y + boxHeight(ask) / 2;
  body.push(`<path d="M ${left} ${from} H ${lane} V ${to} H ${left - 9}" class="arrow" stroke-width="2"/>`);
  body.push(`<polygon points="${left},${to} ${left - 10},${to - 6} ${left - 10},${to + 6}" class="head"/>`);
  y += 36;
  body.push(text(IMAGE_WIDTH / 2, y, BOX.line, "mute", "The hooks make no model or network calls", "middle"));
  return {
    file: `${ASSET_DIR}/hero-flow.svg`,
    demos: [],
    evidence: [],
    svg: svgDocument({
      height: y + PAD,
      title: "How a tool call goes through",
      desc: "The agent asks to run a tool call. The guard hook, hooks/gateguard.mjs, decides before it runs: a refused call gets a reply naming the rule and does not run; an allowed call runs, and bin/observe.mjs writes one redacted log row. Saved lessons load when the next session starts. The hooks make no model or network calls.",
      body,
    }),
  };
}

// How a step's row is drawn for each mark: the row's fill, and the tone of the mark's own text.
const MARK_STYLE: Readonly<Record<LoopMark, { fill: string; tone: Tone }>> = {
  "refuses by default": { fill: "deny-bg", tone: "deny" },
  "off until you switch it on": { fill: "warn-bg", tone: "warn" },
  "records and loads": { fill: "accent-bg", tone: "accent" },
  none: { fill: "panel", tone: "mute" },
};

/**
 * The two pillars over the seven steps of the loop, in order, each with its law
 * number, its mark and the hook files behind it. Drawn from lib/loop-stages.mjs.
 */
export function pillarsLoop(stages: readonly LoopStage[] = LOOP_STAGES): Asset {
  const body: string[] = [];
  const colW = (IMAGE_WIDTH - 2 * PAD - 16) / 2;
  const boxes: Box[] = PILLARS.map((pillar, i) => ({
    x: PAD + i * (colW + 16),
    y: PAD,
    w: colW,
    cls: i === 0 ? "accent-bg" : "ok-bg",
    title: pillar.name,
    titleTone: i === 0 ? "accent" : "ok",
    lines: [{ t: pillar.claim }, { t: pillar.ships, mono: pillar.shipsIsName }, { t: pillar.kind }],
    lineTone: "tx",
  }));
  for (const b of boxes) body.push(...drawBox(b));
  let y = PAD + Math.max(...boxes.map(boxHeight)) + 38;
  body.push(richText(PAD, y, 20, "tx", [{ text: "The loop", bold: true }, { text: ": seven steps, and the code behind each" }]));
  y += 16;
  const left = PAD + 28;
  const right = IMAGE_WIDTH - PAD;
  const rowW = right - left;
  const rowH = 66;
  const gap = 8;
  const top = y;
  const inner = rowW - 32;
  // On the second line the law number has its own column, wide enough for "Law 7".
  const lawW = "Law 0".length * 18 * 0.56 + 14;
  stages.forEach((stage, i) => {
    const style = MARK_STYLE[stage.mark];
    const sub = style.fill === "panel" ? "mute" : "tx";
    const name = `${i + 1}. ${stage.name}`;
    const files = stage.hooks.filter((hook) => hook.optIn !== true).map((hook) => hook.file).join(", ");
    const firstRow = name.length * 20 * 0.6 + 16 + stage.mark.length * 18 * 0.6;
    const secondRow = lawW + files.length * 18 * 0.61 + (stage.covers === "" ? 0 : 16 + stage.covers.length * 18 * 0.56);
    if (Math.max(firstRow, secondRow) > inner) throw new Error(`loop step "${stage.name}" does not fit its row`);
    body.push(rect(left, y, rowW, rowH, style.fill));
    body.push(text(left + 16, y + 28, 20, "tx b", name));
    body.push(text(right - 16, y + 28, 18, `${style.tone} b`, stage.mark, "end"));
    body.push(text(left + 16, y + 54, 18, sub, `Law ${stage.law}`));
    if (stage.hooks.length === 0) {
      body.push(text(left + 16 + lawW, y + 54, 18, sub, "a written rule, no hook"));
    } else {
      body.push(text(left + 16 + lawW, y + 54, 18, `${sub} mono`, files));
      if (stage.covers !== "") body.push(text(right - 16, y + 54, 18, sub, stage.covers, "end"));
    }
    y += rowH + gap;
  });
  y -= gap;
  // Iterate starts the next pass: the lane at the left runs from the last step back to the first.
  const lane = PAD + 10;
  const from = y - rowH / 2;
  const to = top + rowH / 2;
  body.push(`<path d="M ${left} ${from} H ${lane} V ${to} H ${left - 9}" class="arrow" stroke-width="2"/>`);
  body.push(`<polygon points="${left},${to} ${left - 10},${to - 6} ${left - 10},${to + 6}" class="head"/>`);
  y += 32;
  body.push(text(IMAGE_WIDTH / 2, y, 18, "mute", "A skill is guidance. Only a hook can refuse a call.", "middle"));
  const counts = markCounts(stages);
  const named = (mark: LoopMark): string => stages.filter((stage) => stage.mark === mark).map((stage) => stage.name).join(" and ");
  return {
    file: `${ASSET_DIR}/pillars-loop.svg`,
    demos: [],
    evidence: [],
    svg: svgDocument({
      height: y + PAD,
      title: "Two pillars and the loop that joins them",
      desc: `${PILLARS.map((p) => `${p.name}: ${p.ships}, ${p.kind}.`).join(" ")} The loop, in order: ${stages.map((stage) => `${stage.name} (Law ${stage.law})`).join(", ")}. ${counts["refuses by default"]} steps have a hook that refuses by default: ${named("refuses by default")}. ${counts["off until you switch it on"]} have a gate that is off until you switch it on: ${named("off until you switch it on")}. ${named("records and loads")} records and loads. ${named("none")} are written rules with no hook.`,
      body,
    }),
  };
}

/** The memory parts: a log with a search over it, and lessons that load at session start. Two tracks, nothing between them. */
function memoryParts(): Asset {
  const body: string[] = [];
  const colW = (IMAGE_WIDTH - 2 * PAD - 16) / 2;
  const leftX = PAD;
  const rightX = PAD + colW + 16;
  const gap = 36;
  const top = PAD;
  const log: Box = { x: leftX, y: top, w: colW, cls: "panel", title: "1. Log", titleTone: "tx", lines: [{ t: "bin/observe.mjs", mono: true }, { t: "one redacted row per tool call, on your disk" }] };
  const lessons: Box = { x: rightX, y: top, w: colW, cls: "accent-bg", title: "3. Lessons", titleTone: "accent", lines: [{ t: "ci_create_instinct", mono: true }, { t: "a YAML note that starts at 0.6; you move it with ci_reinforce" }] };
  const row2 = top + Math.max(boxHeight(log), boxHeight(lessons)) + gap;
  const search: Box = { x: leftX, y: row2, w: colW, cls: "panel", title: "2. Search", titleTone: "tx", lines: [{ t: "ci_recall", mono: true }, { t: "BM25 over the log; no shared word, no result" }] };
  const load: Box = { x: rightX, y: row2, w: colW, cls: "panel", title: "Next session start", titleTone: "tx", lines: [{ t: "hooks/session.mjs", mono: true }, { t: "prints lessons at 0.5 or higher, at most 10 lines" }] };
  for (const b of [log, lessons, search, load]) body.push(...drawBox(b));
  body.push(arrow(leftX + colW / 2, top + boxHeight(log) + 2, leftX + colW / 2, row2 - 2));
  body.push(arrow(rightX + colW / 2, top + boxHeight(lessons) + 2, rightX + colW / 2, row2 - 2));
  let y = row2 + Math.max(boxHeight(search), boxHeight(load)) + 20;
  body.push(rect(PAD, y, IMAGE_WIDTH - 2 * PAD, 44, "warn-bg"));
  body.push(text(IMAGE_WIDTH / 2, y + 28, BOX.line, "warn b", "Notes, not enforcement: nothing applies a lesson", "middle"));
  y += 44;
  return {
    file: `${ASSET_DIR}/memory-parts.svg`,
    demos: [],
    evidence: [],
    svg: svgDocument({
      height: y + PAD,
      title: "Memory: a log you can search, and lessons",
      desc: "Two separate parts. bin/observe.mjs writes one redacted row per tool call, and ci_recall searches that log with BM25. Apart from that, ci_create_instinct saves a lesson as a YAML note starting at 0.6, which ci_reinforce moves, and hooks/session.mjs prints lessons at 0.5 or higher when the next session starts. Nothing applies a lesson.",
      body,
    }),
  };
}

/** Every image this script owns, drawn from the capture. Throws when a card's output is not in the capture. */
export function renderReadmeAssets(capture: Capture): Asset[] {
  const assets = [pillarsLoop(), forcePushCard(capture), installCard(capture), blindEditCard(capture), pushGateCard(capture), goalCheckCard(capture), sessionCard(capture), lintCard(capture), heroFlow(), memoryParts()];
  for (const asset of assets) {
    const corpus = asset.demos.map((id) => demoCorpus(demoById(capture, id))).join("\n");
    for (const line of asset.evidence) {
      if (!corpus.includes(line)) throw new Error(`${asset.file} shows "${line}", which is not in the ${asset.demos.join(" or ")} capture`);
    }
  }
  return assets;
}

const escapeHtml = (t: string): string => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The landing page's cross-agent panel, the body between the demo-force-push
 * markers in docs/landing/index.html: the force push each agent sent, how each
 * one got its deny, and every payload and reply as captured, in the page's own
 * exhibit markup. Throws when a line it shows is not in the capture, when an
 * agent sent another command, or when the replies name different rules.
 */
export function renderLandingForcePush(capture: Capture): string {
  const deny = demoById(capture, "force-push");
  const allow = demoById(capture, "git-status");
  if (!allow.steps.every(isQuietAllow)) throw new Error("git-status: a step printed something or exited non-zero");
  const command = jsonField(deny.steps[0]!.stdin ?? "", "tool_input", "command");
  const status = jsonField(allow.steps[0]!.stdin ?? "", "tool_input", "command");
  const rules = new Set(deny.steps.map((step) => denyOf(step).rule));
  if (rules.size !== 1) throw new Error(`force-push: the replies name ${rules.size} rules, not one`);
  const rule = [...rules][0]!;
  const evidence: string[] = [command, status, rule];
  const rows: string[] = [];
  const tapes: string[] = [];
  for (const step of deny.steps) {
    const stdin = step.stdin ?? "";
    if (!stdin.includes(command)) throw new Error(`force-push: ${step.label} did not send "${command}"`);
    if (!step.run.includes("hooks/gateguard.mjs")) throw new Error(`force-push: ${step.label} did not run hooks/gateguard.mjs`);
    const { reply } = denyOf(step);
    const stdout = step.stdout.trimEnd();
    const stderr = step.stderr.trimEnd();
    evidence.push(step.label, step.run, stdin, stdout, stderr, reply, `exit ${step.exit}`);
    rows.push(`          <li><span>${escapeHtml(step.label)}</span> <span class="rv"><b>${escapeHtml(reply)}</b>${stdout === "" ? ", reason on stderr" : ""}</span></li>`);
    // The decision is marked where the agent reads it: in the reply it printed, or in the rule line on stderr.
    const printed = stdout === "" ? `<span class="p">(stdout empty)</span>` : escapeHtml(stdout).replace(escapeHtml(reply), escapeHtml(reply).replace(/"deny"$/, `<b>"deny"</b>`));
    const errors = stderr === "" ? [] : [`<span class="p">stderr: </span>${stdout === "" ? escapeHtml(stderr).replace(escapeHtml(rule), `<b>${escapeHtml(rule)}</b>`) : escapeHtml(stderr)}`];
    tapes.push(
      `            <p class="cap">${escapeHtml(step.label)}</p>`,
      `<pre class="tape"><span class="p">payload  ${escapeHtml(stdin)}`,
      ``,
      `$ ${escapeHtml(step.run)}</span>`,
      printed,
      ...errors,
      `<span class="p">(${stderr === "" ? "stderr empty, " : ""}exit ${step.exit})</span></pre>`,
    );
  }
  const corpus = `${demoCorpus(deny)}\n${demoCorpus(allow)}`;
  for (const line of evidence) {
    if (!corpus.includes(line)) throw new Error(`${LANDING_PAGE} shows "${line}", which is not in the force-push or git-status capture`);
  }
  return [
    `      <article class="ex" aria-labelledby="h-xagent">`,
    `        <div class="ex-head"><h3 id="h-xagent">One force push, refused in each agent's own format.</h3><p class="meta">hooks/gateguard.mjs</p></div>`,
    `        <p class="sub">${escapeHtml(deny.title)}. ${escapeHtml(deny.how)}</p>`,
    `        <p class="cap">The command in each agent's tool call</p>`,
    `<pre class="tape"><span class="p">$ </span>${escapeHtml(command)}</pre>`,
    `        <ul class="rulings">`,
    `          <li class="sep"><i class="m deny"></i>Denied: how each agent got it</li>`,
    ...rows,
    `          <li class="sep"><i class="m"></i>Allowed</li>`,
    `          <li><code>${escapeHtml(status)}</code> <span class="rv">all ${allow.steps.length}: <b>exit 0</b>, no output</span></li>`,
    `        </ul>`,
    `        <p class="cap">Every reason names the rule that matched: <code>${escapeHtml(rule)}</code></p>`,
    `        <details class="more">`,
    `          <summary>Each agent's payload and reply, as captured</summary>`,
    `          <div class="drawer">`,
    ...tapes,
    `          </div>`,
    `        </details>`,
    `      </article>`,
  ].join("\n");
}

export function readCapture(repoRoot: string): Capture {
  return JSON.parse(readFileSync(join(repoRoot, CAPTURE_FILE), "utf8")) as Capture;
}

function readText(repoRoot: string, file: string): string | null {
  try {
    return readFileSync(join(repoRoot, file), "utf8").replace(/\r\n/g, "\n");
  } catch {
    return null;
  }
}

/** The landing page with its cross-agent panel redrawn from the capture, or null when the page or its one marker pair is missing. */
function landingWithDemo(repoRoot: string, capture: Capture): string | null {
  const page = readText(repoRoot, LANDING_PAGE);
  return page === null ? null : spliceBlock(page, renderLandingForcePush(capture), LANDING_DEMO_START, LANDING_DEMO_END);
}

/**
 * README.md with the count in the alt text of the dry-run picture set to the
 * capture's. Null when the README is missing, does not state the count, or
 * states two different stale counts: a person writes the string in then, as
 * for any pinned count (lib/count-pins.mjs).
 */
function readmeWithDryRunCount(repoRoot: string, capture: Capture): string | null {
  const readme = readText(repoRoot, README_FILE);
  if (readme === null) return null;
  const expected = dryRunCountText(dryRunSkillCount(capture));
  const stated = [...readme.matchAll(DRY_RUN_COUNT)].map((match) => match[0]);
  if (stated.length === 0) return null;
  if (stated.every((text) => text === expected)) return readme;
  const rewritten = rewritePin(readme, expected, DRY_RUN_COUNT);
  return rewritten.from === null ? null : rewritten.content;
}

/**
 * Images, the landing page for its cross-agent panel, and the README for the
 * count in the alt text of the dry-run picture, whose committed file is
 * missing or differs from what the capture draws now.
 */
export function staleAssets(repoRoot: string): string[] {
  const capture = readCapture(repoRoot);
  const stale = renderReadmeAssets(capture).flatMap((asset) => (readText(repoRoot, asset.file) === asset.svg ? [] : [asset.file]));
  const page = landingWithDemo(repoRoot, capture);
  if (page === null || page !== readText(repoRoot, LANDING_PAGE)) stale.push(LANDING_PAGE);
  const readme = readmeWithDryRunCount(repoRoot, capture);
  if (readme === null || readme !== readText(repoRoot, README_FILE)) stale.push(README_FILE);
  return stale;
}

function main(): void {
  const args = argv.slice(2);
  const repoRoot = args.find((arg) => !arg.startsWith("--")) ?? cwd();
  const write = args.includes("--write");
  if (write) {
    const capture = readCapture(repoRoot);
    // A file that already holds what the capture draws is left alone and not named.
    const writeChanged = (file: string, next: string | null): void => {
      if (next === null || next === readText(repoRoot, file)) return;
      mkdirSync(dirname(join(repoRoot, file)), { recursive: true });
      writeFileSync(join(repoRoot, file), next);
      console.log(`wrote ${file}`);
    };
    for (const asset of renderReadmeAssets(capture)) writeChanged(asset.file, asset.svg);
    writeChanged(LANDING_PAGE, landingWithDemo(repoRoot, capture));
    writeChanged(README_FILE, readmeWithDryRunCount(repoRoot, capture));
  }
  const stale = staleAssets(repoRoot);
  if (stale.length === 0) {
    console.log(`OK readme-assets: every image under ${ASSET_DIR}/, the cross-agent panel in ${LANDING_PAGE} and the count in the alt text of the dry-run picture in ${README_FILE} match what ${CAPTURE_FILE} draws.`);
    exit(0);
  }
  console.error(`FAIL readme-assets: ${stale.join(", ")} differ; run \`node bin/render-readme-assets.mjs --write\`.`);
  // --write cannot place a count the README does not state, or states with two different stale values.
  if (write && stale.includes(README_FILE)) {
    console.error(`${README_FILE} must state "${dryRunCountText(dryRunSkillCount(readCapture(repoRoot)))}" in the alt text of the dry-run picture, and no other count in those words. Write it in by hand.`);
  }
  exit(1);
}

if (argv[1] !== undefined && import.meta.url === pathToFileURL(argv[1]).href) {
  main();
}
