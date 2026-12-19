/**
 * The landing page's 3D world (docs/landing/landing.js), run without a GPU.
 * The guide pairs its text and recorded examples with the same animated tour.
 * landing.js is one browser
 * script, so these tests run it in a vm against the real index.html, with a
 * stub document and a stub WebGL context that keeps the boxes each frame draws.
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { LOOP_STAGES } from "../lib/loop-stages.mjs";
import { getPluginHooksConfig } from "../lib/plugin-metadata.mjs";
const REPO_ROOT = join(fileURLToPath(new URL(".", import.meta.url)), "..");
const read = (rel) => readFileSync(join(REPO_ROOT, rel), "utf8").replace(/\r\n/g, "\n");
const html = read("docs/landing/index.html");
const script = read("docs/landing/landing.js");
const unescape = (text) => text.replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
const sectionOf = (id) => {
    const at = html.search(new RegExp(`<section[^>]* id="${id}"`));
    assert.notEqual(at, -1, `the landing page has no #${id} section`);
    return html.slice(at, html.indexOf("</section>", at));
};
it("documents the active hook registrations and the real cost of ending a turn", () => {
    const hooks = getPluginHooksConfig().hooks;
    const registered = Object.entries(hooks).flatMap(([event, groups]) => groups.flatMap(group => group.hooks.map(hook => [event, /\/(\w+\/[\w-]+\.mjs)"/.exec(hook.command)?.[1]])));
    const rows = tagsWith(html, "data-hook");
    assert.ok(rows.every(row => row.get("data-file") !== "hooks/three-section-close.mjs"));
    assert.deepEqual(rows.map(row => [row.get("data-event"), row.get("data-file")]), registered);
    assert.deepEqual(rows.map(row => Number(row.get("data-hook"))), rows.map((_, index) => index + 1));
    const stopCost = tagsWith(html, "data-cost").find(row => row.get("data-label") === "Turn end");
    assert.equal(Number(stopCost?.get("data-cost")), registered.filter(([event]) => event === "Stop").length);
});
/** The attributes of every opening tag that carries `attribute`, in document order. */
const tagsWith = (markup, attribute) => [...markup.matchAll(new RegExp(`<\\w+ ([^>]*\\b${attribute}(?:="[^"]*")?[^>]*)>`, "g"))].map((tag) => new Map([...tag[1].matchAll(/([\w-]+)(?:="([^"]*)")?/g)].map((m) => [m[1], unescape(m[2] ?? "")])));
const sectionIds = [...html.matchAll(/<section\b[^>]*\bid="([^"]+)"/g)].map((tag) => tag[1]);
const MARK_CLASS = { "refuses by default": "deny", "off until you switch it on": "off", "records and loads": "on", none: "none" };
const marks = LOOP_STAGES.map((stage) => MARK_CLASS[stage.mark]);
class El {
    attrs;
    style = Object.assign({}, { setProperty(name, value) { this[name] = value; } });
    classes = new Set();
    parts = new Map();
    listeners = new Map();
    className = "";
    textContent = "";
    innerHTML = "";
    open = false;
    presses = 0;
    width = 0;
    height = 0;
    clientWidth = 0;
    clientHeight = 0;
    top = 0;
    left = 0;
    getBoundingClientRect() {
        return { top: this.top, left: this.left, bottom: this.top + this.clientHeight, right: this.left + this.clientWidth, height: this.clientHeight, width: this.clientWidth };
    }
    constructor(attrs = new Map()) { this.attrs = attrs; }
    classList = {
        add: (name) => { this.classes.add(name); },
        remove: (name) => { this.classes.delete(name); },
        contains: (name) => this.classes.has(name),
        toggle: (name, on) => { if (on)
            this.classes.add(name);
        else
            this.classes.delete(name); },
    };
    getAttribute(name) { return this.attrs.get(name) ?? null; }
    hasAttribute(name) { return this.attrs.has(name); }
    setAttribute(name, value) { if (name === "aria-pressed" && value === "true")
        this.presses++; this.attrs.set(name, value); }
    addEventListener(type, fn) { this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]); }
    appendChild() { }
    querySelector(selector) { if (!this.parts.has(selector))
        this.parts.set(selector, new El()); return this.parts.get(selector); }
}
const VIEW = { width: 1280, height: 900 };
/** The page at a fixed viewport, driven one frame at a time. */
class Page {
    view;
    chips;
    storySteps;
    storyBeats;
    scrollCalls = [];
    byId = new Map();
    window;
    frameId = 0;
    frames = new Map();
    draws = 0;
    get scheduled() { return this.frames.size; }
    clock = 0;
    uploads = [];
    drawn = [];
    scrollListeners = [];
    wheelListeners = [];
    toggleListeners = [];
    created = [];
    constructor(reduced = false, guideOpen = false, webgl = true, view = VIEW) {
        this.view = view;
        this.chips = tagsWith(html, "data-call").map((attrs) => new El(attrs));
        this.storySteps = tagsWith(html, "data-story-step").map((attrs) => new El(attrs));
        this.storyBeats = tagsWith(html, "data-story-beat").map((attrs) => new El(attrs));
        const guide = this.el("guide");
        guide.open = guideOpen;
        const steps = (sectionOf("ambition").split('<ol class="steps">')[1] ?? "").split("<li>").length - 1;
        const tiles = [...sectionOf("discipline").matchAll(/<li[^>]*><b>/g)].length;
        const lists = {
            "[data-call]": this.chips,
            "[data-story-step]": this.storySteps,
            "[data-story-beat]": this.storyBeats,
            "tr[data-hook]": tagsWith(html, "data-hook").map((attrs) => new El(attrs)),
            "[data-cost]": tagsWith(html, "data-cost").map((attrs) => new El(attrs)),
            "li[data-loop]": tagsWith(html, "data-loop").map((attrs) => new El(attrs)),
            "#ambition .steps > li": Array.from({ length: steps }, () => new El()),
            "#discipline .tiles > li": Array.from({ length: tiles }, () => new El()),
        };
        this.el("h-top").innerHTML = '<span class="nb">Aim high.</span> <span class="nb">Stay in control.</span>';
        this.el("world").attrs.set("id", "world");
        Object.assign(this.el("world"), { getContext: () => webgl ? this.gl() : null });
        const document = {
            documentElement: new El(),
            hidden: false,
            querySelectorAll: (selector) => lists[selector] ?? [],
            querySelector: () => null,
            getElementById: (id) => this.el(id),
            createElement: () => { const el = new El(); this.created.push(el); return el; },
            addEventListener: (type, fn) => { if (type === "toggle")
                this.toggleListeners.push(fn); },
        };
        this.window = {
            document,
            location: { search: "" },
            // a frame's timestamp trails the script's own clock, as it does in a browser
            performance: { now: () => this.clock + 400 },
            innerWidth: view.width,
            innerHeight: view.height,
            devicePixelRatio: 1,
            scrollY: 0,
            scrollTo: (arg, y) => {
                if (typeof arg === "number")
                    this.scrollCalls.push({ top: y ?? 0 });
                else
                    this.scrollCalls.push({ top: arg.top ?? 0, behavior: arg.behavior });
            },
            matchMedia: (query) => ({ matches: query.includes("reduced-motion") ? reduced : query.includes("max-width") && view.width <= 860, addEventListener: () => undefined }),
            addEventListener: (type, fn) => {
                if (type === "scroll")
                    this.scrollListeners.push(fn);
                if (type === "wheel")
                    this.wheelListeners.push(fn);
            },
            requestAnimationFrame: (fn) => {
                this.frames.set(++this.frameId, fn);
                return this.frameId;
            },
            cancelAnimationFrame: (id) => this.frames.delete(id),
        };
        this.window["window"] = this.window;
        this.layout();
        vm.runInNewContext(script, this.window);
    }
    el(id) { if (!this.byId.has(id))
        this.byId.set(id, new El()); return this.byId.get(id); }
    stepScene(button) {
        this.el("scene-" + button).listeners.get("click")?.forEach((listener) => listener());
        return this.el("scene-name").textContent;
    }
    clickStep(index) {
        const step = this.storySteps[index];
        assert.ok(step, `missing story step ${index}`);
        step.listeners.get("click")?.forEach((listener) => listener());
        return this.el("scene-name").textContent;
    }
    clickStage() {
        this.el("stage-hit").listeners.get("click")?.forEach((listener) => listener());
        return this.el("scene-name").textContent;
    }
    scrollStory(beatIndex, extraOffset = 0, manualWheel = true) {
        const beatHeight = Math.round(this.view.height * 0.85);
        this.window["scrollY"] = beatIndex * beatHeight + extraOffset;
        if (manualWheel)
            this.wheelListeners.forEach((fn) => fn());
        this.layout();
        this.scrollListeners.forEach((fn) => fn());
        return this;
    }
    setGuide(open) { this.setDisclosure("guide", open); }
    setDisclosure(id, open) {
        const target = this.el(id);
        target.open = open;
        this.layout();
        target.listeners.get("toggle")?.forEach((listener) => listener());
        this.toggleListeners.forEach((fn) => fn({ target }));
    }
    // Give the renderer different canvas bounds for the full tour and the docked guide view.
    layout() {
        const canvas = this.el("world");
        const guide = this.el("guide").open;
        const narrow = this.view.width <= 860;
        canvas.clientWidth = guide && !narrow ? Math.round(this.view.width * 0.4) : this.view.width;
        canvas.clientHeight = guide ? (narrow ? 190 : this.view.height - 110) : this.view.height;
        canvas.left = guide && !narrow ? this.view.width - canvas.clientWidth : 0;
        canvas.top = guide ? 55 : 0;
        const beatHeight = Math.round(this.view.height * 0.85);
        this.storyBeats.forEach((beat, i) => {
            beat.top = i * beatHeight - Number(this.window["scrollY"]);
            beat.clientHeight = guide ? 0 : beatHeight;
        });
        for (const [i, id] of sectionIds.entries()) {
            const section = this.el(id);
            section.top = i * this.view.height - Number(this.window["scrollY"]);
            section.clientHeight = id === "top" || id === "setup-panel" || this.el("technical-reference").open ? this.view.height : 0;
        }
    }
    gl() {
        const calls = {
            drawArrays: () => { this.draws++; },
            drawArraysInstanced: () => { this.draws++; },
            getShaderParameter: () => true,
            getProgramParameter: (_program, name) => (name === "LINK_STATUS" ? true : 0),
            getParameter: () => 4,
            bufferSubData: (_target, _offset, data) => {
                const floats = Array.from(data);
                const boxes = [];
                for (let o = 0; o < floats.length; o += 16) {
                    const [x, y, z, hx, hy, hz, rot, , , , , , r, g, b] = floats.slice(o, o + 16);
                    boxes.push({ x: x, y: y, z: z, hx: hx, hy: hy, hz: hz, rot: rot, emi: [r, g, b] });
                }
                this.uploads.push(boxes);
            },
        };
        return new Proxy({}, { get: (_target, name) => (typeof name === "string" && /^[A-Z_0-9]+$/.test(name) ? name : calls[String(name)] ?? (() => ({}))) });
    }
    /** Scrolls so that `offset` pixels of the section are above the screen. */
    scrollTo(id, offset = 0) {
        const section = sectionIds.indexOf(id);
        assert.notEqual(section, -1, `missing section #${id}`);
        this.window["scrollY"] = section * this.view.height + offset;
        this.layout();
        this.scrollListeners.forEach((fn) => fn());
        return this;
    }
    /** Runs the animation loop; returns the highest verdict light seen on the gate. */
    run(seconds) {
        let peak = 0;
        for (let i = 0; i < Math.round(seconds / 0.04); i++) {
            const callbacks = [...this.frames.values()];
            this.frames.clear();
            this.uploads = [];
            this.clock += 40;
            callbacks.forEach((frame) => frame(this.clock));
            if (this.uploads[0])
                this.drawn = this.uploads[0];
            peak = Math.max(peak, this.window["__scene"].curtain ?? 0);
        }
        return peak;
    }
    /** The opaque boxes of the last drawn frame. */
    boxes() { assert.ok(this.drawn.length > 0, "a frame was drawn"); return this.drawn; }
    replays() { return this.chips.reduce((n, chip) => n + chip.presses, 0); }
    /** The world's labels that are on screen, as their text. */
    labels() { return this.created.filter((el) => el.className.startsWith("hud ") && el.classes.has("show")).map((el) => (el.textContent || el.innerHTML).replace(/<[^>]*>/g, "")); }
    verdictFloats() { return this.el("verdict").classes.has("float"); }
}
/** The gate, its rail and the log stand along the x axis at the world's origin. */
const atGate = (boxes) => boxes.filter((b) => Math.abs(b.x) < 8 && Math.abs(b.z) < 3);
describe("the hero tour", () => {
    it("waits for the visitor to select Guard and animates captured calls when motion is enabled", () => {
        const page = new Page();
        assert.equal(page.run(5), 0, "the opening chapter does not replay a refusal");
        page.stepScene("next");
        assert.ok(page.run(12) > 0.5, "Guard replays a captured refusal");
    });
    it("keeps the Guard chapter still when the visitor requests reduced motion", () => {
        const page = new Page(true);
        page.stepScene("next");
        assert.equal(page.run(10), 0);
        const draws = page.draws;
        page.run(10);
        assert.equal(page.draws, draws);
    });
    it("opens on the two pillars and seven tablets", () => {
        const page = new Page();
        page.run(1);
        assert.equal(page.el("scene-name").textContent, "Ambition & drive");
        assert.equal(atGate(page.boxes()).length, 0);
        assert.equal(page.boxes().filter((b) => b.hx < 0.05 && b.hy > 0.5).length, 14);
        assert.deepEqual(page.labels(), []);
    });
    it("selects each chapter in either direction, including with reduced motion", () => {
        const page = new Page(true);
        for (const name of ["Guard", "Hook lifecycle", "Process cost", "Ambition & drive"]) {
            const before = page.draws;
            assert.equal(page.stepScene("next"), name);
            page.run(1);
            assert.ok(page.draws > before, name);
        }
        assert.equal(page.stepScene("prev"), "Process cost");
    });
    it("draws the gate and log when the visitor selects Guard", () => {
        const page = new Page();
        page.stepScene("next");
        page.run(4);
        const boxes = page.boxes();
        assert.ok(atGate(boxes).length > 20);
        assert.ok(boxes.every((b) => b.x > -17), "the pillars have sunk");
    });
    it("stands one tablet per step in a ring, in loop order, each edged in the mark of its step", () => {
        const page = new Page(true).scrollTo("top");
        page.run(0.2);
        const edges = page.boxes().filter((b) => b.hx < 0.05 && b.hy > 0.5);
        const tablets = LOOP_STAGES.map((_, i) => [edges[2 * i], edges[2 * i + 1]]);
        const kind = ([r, g]) => (r === 0 ? "off" : r > 3 * g ? "deny" : r > 0.3 ? "on" : "none");
        assert.deepEqual(tablets.map(([a]) => kind(a.emi)), marks);
        const centre = tablets.map(([a, b]) => [(a.x + b.x) / 2, (a.z + b.z) / 2]);
        const cx = centre.reduce((s, p) => s + p[0], 0) / 7, cz = centre.reduce((s, p) => s + p[1], 0) / 7;
        const angle = centre.map(([x, z]) => Math.atan2(x - cx, z - cz));
        angle.forEach((a, i) => {
            const step = ((angle[(i + 1) % 7] - a) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
            assert.ok(Math.abs(step - (2 * Math.PI) / 7) < 0.02, `step ${i + 1} to the next: ${step}`);
        });
    });
    it("raises Ambition above Discipline, and makes Discipline the broader of the two", () => {
        const page = new Page(true).scrollTo("top");
        page.run(0.2);
        const solid = page.boxes().filter((b) => b.hx > 0.15 && Math.abs(b.hx - b.hz) < 1e-6);
        const columns = new Map();
        for (const b of solid)
            columns.set(b.x.toFixed(2), [...(columns.get(b.x.toFixed(2)) ?? []), b]);
        assert.equal(columns.size, 2, "two pillars");
        const [ambition, discipline] = [...columns.values()].map((c) => ({ top: Math.max(...c.map((b) => b.y + b.hy)), width: Math.max(...c.filter((b) => b.y > 0.3).map((b) => b.hx)) })).sort((a, b) => b.top - a.top);
        assert.ok(ambition.top > discipline.top + 1, "Ambition reaches higher");
        assert.ok(discipline.width > ambition.width * 1.4, "Discipline is broader");
    });
    it("runs a pulse round the ring in loop order, and with reduced motion draws none and stands still", () => {
        const moving = new Page().scrollTo("top"), still = new Page(true).scrollTo("top");
        moving.run(1);
        still.run(1);
        const first = still.boxes();
        const before = still.draws;
        still.run(1);
        assert.equal(still.draws, before, "the idle reduced-motion tour does not redraw");
        assert.equal(moving.boxes().length - first.length, 4, "the pulse and its tail");
        const pulse = () => moving.boxes().filter((b) => Math.abs(b.hx - 0.17) < 1e-6)[0];
        const edges = first.filter((b) => b.hx < 0.05 && b.hy > 0.5);
        const centre = (i) => [(edges[2 * i].x + edges[2 * i + 1].x) / 2, (edges[2 * i].z + edges[2 * i + 1].z) / 2];
        const nearest = [];
        for (let i = 0; i < 300; i++) {
            moving.run(0.04);
            const p = pulse();
            const d = LOOP_STAGES.map((_, k) => Math.hypot(centre(k)[0] - p.x, centre(k)[1] - p.z));
            const at = d.indexOf(Math.min(...d));
            if (nearest[nearest.length - 1] !== at)
                nearest.push(at);
        }
        assert.ok(nearest.length >= 8, "more than one lap in 12 s");
        nearest.slice(1).forEach((at, i) => assert.equal(at, (nearest[i] + 1) % 7, `after ${LOOP_STAGES[nearest[i]].name}`));
    });
    it("follows scroll through all four story beats with synced simple explanations and More details targets", () => {
        const page = new Page();
        assert.equal(page.storySteps.length, 4, "four side-rail chapter steps");
        assert.equal(page.storyBeats.length, 4, "four scroll beats");
        const expected = [
            { name: "Ambition & drive", step: "01 / 04", more: "#setup" },
            { name: "Guard", step: "02 / 04", more: "#discipline" },
            { name: "Hook lifecycle", step: "03 / 04", more: "#installs" },
            { name: "Process cost", step: "04 / 04", more: "#cost" },
        ];
        for (const [i, item] of expected.entries()) {
            page.scrollStory(i).run(1);
            assert.equal(page.el("scene-name").textContent, item.name, `beat ${i} scene`);
            assert.equal(page.el("story-step").textContent, item.step, `beat ${i} counter`);
            assert.ok(page.el("story-body").textContent.length > 25, `beat ${i} explanation`);
            assert.ok(page.el("story-visual").textContent.length > 15, `beat ${i} visual caption`);
            assert.equal(page.el("story-more").getAttribute("href"), item.more, `beat ${i} More details target`);
            const targetId = item.more.slice(1);
            assert.match(html, new RegExp(`id="${targetId}"`), `target #${targetId} exists in index.html`);
            page.storySteps.forEach((btn, j) => {
                assert.equal(btn.getAttribute("aria-current"), j === i ? "step" : "false", `rail step ${j} at beat ${i}`);
            });
        }
        assert.ok(page.scrollStory(1).run(4) > 0.5, "scrolling to Guard replays a captured refusal");
    });
    it("advances via side-rail buttons and stage clicks, syncing scroll cleanly including under reduced motion", () => {
        const moving = new Page();
        assert.equal(moving.clickStage(), "Guard");
        assert.equal(moving.scrollCalls.at(-1)?.behavior, "smooth");
        // Intermediate scroll events during a smooth jump to beat 3 do not bounce back to beat 1.
        assert.equal(moving.clickStep(3), "Process cost");
        moving.scrollStory(1, 0, false).run(0.2);
        assert.equal(moving.el("scene-name").textContent, "Process cost", "smooth jump lock holds against mid-scroll beat 1");
        // A manual wheel scroll immediately releases the lock and follows the visitor.
        moving.scrollStory(2, 0, true).run(0.2);
        assert.equal(moving.el("scene-name").textContent, "Hook lifecycle", "manual scroll overrides immediately");
        const still = new Page(true);
        const before = still.draws;
        assert.equal(still.clickStep(2), "Hook lifecycle");
        assert.equal(still.scrollCalls.at(-1)?.behavior, "auto", "reduced motion jumps without smooth scrolling");
        still.run(1);
        assert.ok(still.draws > before, "reduced motion redraws once after selecting a step");
        const settled = still.draws;
        still.run(2);
        assert.equal(still.draws, settled, "reduced motion stays still after redrawing");
    });
});
// SITE-01: the world canvas is fixed at z-index 0 inside <main>, so a bar that
// is not positioned paints under it: a click on "Read the guide" hit the canvas
// at every viewport. The bar sits on a layer of its own above the canvas.
describe("the guide bar", () => {
    it("is positioned above the fixed world canvas", () => {
        const html = readFileSync(join(REPO_ROOT, "docs", "landing", "index.html"), "utf8");
        const rule = /^\.guide-toggle \{([^}]*)\}/m.exec(html)?.[1] ?? "";
        assert.match(rule, /position: relative;/);
        assert.match(rule, /z-index: [1-9]/);
        assert.match(/^#world \{([^}]*)\}/m.exec(html)?.[1] ?? "", /z-index: 0;/);
    });
});
describe("reading the guide", () => {
    for (const reduced of [false, true]) {
        it(`renders an interactive companion at the panel size with reduced motion ${reduced ? "on" : "off"}`, () => {
            for (const view of [VIEW, { width: 390, height: 844 }]) {
                const page = new Page(reduced, false, true, view);
                const canvas = page.el("world");
                page.run(1);
                assert.deepEqual([canvas.width, canvas.height], [view.width, view.height]);
                assert.equal(page.stepScene("next"), "Guard");
                page.run(1);
                const before = page.draws;
                page.setGuide(true);
                page.run(1);
                assert.ok(page.draws > before, "opening the guide should draw the companion animation");
                assert.deepEqual([canvas.width, canvas.height], [canvas.clientWidth, canvas.clientHeight]);
                assert.notDeepEqual([canvas.width, canvas.height], [view.width, view.height]);
                assert.equal(page.el("scene-name").textContent, "Guard", "setup keeps the selected chapter");
                assert.equal(page.stepScene("next"), "Hook lifecycle", "tour controls work in the guide");
                page.run(1);
                const settled = page.draws;
                page.run(2);
                if (reduced)
                    assert.equal(page.draws, settled, "a reduced-motion scene stays still until changed");
                else
                    assert.ok(page.draws > settled, "the companion continues animating during reading");
                page.setGuide(false);
                page.run(1);
                assert.deepEqual([canvas.width, canvas.height], [view.width, view.height]);
                assert.equal(page.el("scene-name").textContent, "Guard", "return restores the original full-tour chapter");
            }
        });
        it(`follows bookmarked guide topics and keeps manual choices within a topic with reduced motion ${reduced ? "on" : "off"}`, () => {
            const page = new Page(reduced, true);
            page.setDisclosure("technical-reference", true);
            page.scrollTo("installs").run(2);
            const title = () => page.el("scene-name").textContent;
            assert.ok(page.draws > 0, "the bookmarked guide draws without a prior hero visit");
            assert.equal(title(), "Hook lifecycle");
            assert.equal(page.stepScene("next"), "Process cost");
            page.scrollTo("installs", 100).run(1);
            assert.equal(title(), "Process cost", "scrolling within a topic respects a manual choice");
            page.scrollTo("limits").run(2);
            assert.equal(title(), "Guard");
            assert.ok(atGate(page.boxes()).length > 20);
            page.scrollTo("why").run(2);
            assert.equal(title(), "Ambition & drive");
            page.setGuide(false);
            page.run(2);
            assert.equal(title(), "Ambition & drive", "a direct bookmark returns to the first tour chapter");
        });
    }
    it("keeps a single render loop across repeated guide toggles", () => {
        const page = new Page();
        page.run(1);
        for (let i = 0; i < 3; i++) {
            page.setGuide(true);
            page.run(0.2);
            assert.equal(page.scheduled, 1);
            page.setGuide(false);
            page.run(0.2);
            assert.equal(page.scheduled, 1);
        }
    });
    it("leaves the chosen guide example selected when the Guard tour chapter replays", () => {
        const page = new Page(false, true);
        const chosen = page.chips[1];
        chosen.listeners.get("click").forEach((listener) => listener());
        const verdict = page.el("verdict").querySelector(".vc-cmd");
        assert.equal(verdict.textContent, chosen.getAttribute("data-call"));
        page.setGuide(false);
        page.stepScene("next");
        assert.ok(page.run(12) > 0.5);
        page.setGuide(true);
        assert.equal(chosen.getAttribute("aria-pressed"), "true");
        assert.equal(verdict.textContent, chosen.getAttribute("data-call"));
    });
    it("updates the inline switch while the companion is visible", () => {
        const page = new Page(false, true);
        const toggle = page.el("power");
        toggle.setAttribute("aria-checked", "true");
        for (const enabled of [false, true]) {
            toggle.listeners.get("click").forEach((listener) => listener());
            assert.equal(toggle.getAttribute("aria-checked"), String(enabled));
            assert.equal(page.el("power-state").textContent, enabled ? "Enabled" : "Disabled");
            page.run(0.2);
            assert.equal(page.scheduled, 1);
        }
    });
    for (const webgl of [false, true]) {
        it(`shows each chosen example inline ${webgl ? "with" : "without"} WebGL`, () => {
            const page = new Page(false, true, webgl);
            for (const chip of page.chips) {
                chip.listeners.get("click")?.forEach((listener) => listener());
                const card = page.el("verdict");
                assert.ok(card.classes.has("on"));
                assert.equal(card.querySelector(".vc-cmd").textContent, chip.getAttribute("data-call"));
                assert.equal(card.querySelector(".vc-verdict").textContent, chip.getAttribute("data-verdict"));
                assert.equal(chip.getAttribute("aria-pressed"), "true");
                assert.equal(page.verdictFloats(), false);
            }
            page.run(3);
            if (webgl)
                assert.ok(page.draws > 0);
            else
                assert.equal(page.draws, 0);
        });
    }
});
describe("the stills that stand in for the world", () => {
    const hero = sectionOf("top");
    it("the hero's still is the two pillars and the seven tablets in their marks, and no gate", () => {
        const tablets = [...hero.matchAll(/<rect class="t (\w+)" data-step="(\d)"/g)].sort((a, b) => Number(a[2]) - Number(b[2]));
        assert.deepEqual(tablets.map((m) => Number(m[2])), LOOP_STAGES.map((_, i) => i + 1));
        assert.deepEqual(tablets.map((m) => m[1]), marks);
        assert.deepEqual([...hero.matchAll(/<text [^>]*>([^<]+)<\/text>/g)].map((m) => m[1]), ["Ambition", "Drive"]);
        assert.doesNotMatch(hero, /class="still"/);
        assert.ok(sectionOf("discipline").includes('class="still"'), "the flat gate is under Discipline");
    });
    it("is shown without WebGL and without scripting, and hidden otherwise", () => {
        assert.match(html, /^\.still-loop \{ display: none;/m);
        assert.match(html, /^\.nogl \.still-loop \{ display: block; \}/m);
        assert.match(html, /<noscript><style>\.still-loop \{ display: block; \}<\/style><\/noscript>\n<\/head>/);
    });
});
describe("the landing page's switch names", () => {
    it("every Switch cell names the CI_ variable, the one name every agent's user is given", () => {
        const cells = [...html.matchAll(/<td data-l="Switch">(.*?)<\/td>/g), ...html.matchAll(/<dt>Switch<\/dt><dd>(.*?)<\/dd>/g)].map((m) => m[1]);
        assert.ok(cells.length > 20, "the cells were read");
        for (const cell of cells)
            assert.doesNotMatch(cell, /\bCLAUDE_/, cell);
    });
    it("distinguishes removing starter instructions from disabling or removing hooks", () => {
        const off = sectionOf("off").replace(/<[^>]+>/g, "");
        assert.match(off, /npx continuous-improvement start --undo/);
        assert.match(off, /npx continuous-improvement install --uninstall --target &lt;agent&gt;/);
        assert.match(off, /claude plugin disable continuous-improvement@continuous-improvement/);
        assert.match(sectionOf("off"), /role="switch" id="power"|id="power"[^>]*role="switch"/);
    });
});
