"use client";

import { useEffect, useState } from "react";
import ColorWheel, { type WheelPoint } from "./ColorWheel";

// Dev-only palette generator: searches for a palette from your feedback; not shown in production.

type Vars = Record<string, string>;

/* ---------- colour maths: OKLCH → sRGB, gamut and contrast ---------- */

type Rgb = [number, number, number]; // linear sRGB, 0..1 when in gamut

function oklchToLinear(l: number, c: number, h: number): Rgb {
  const rad = (h * Math.PI) / 180;
  const a = c * Math.cos(rad);
  const b = c * Math.sin(rad);
  const l_ = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m_ = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s_ = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
    -1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
    -0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_,
  ];
}

const inGamut = (rgb: Rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);
const luminance = ([r, g, b]: Rgb) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const contrast = (y1: number, y2: number) => (Math.max(y1, y2) + 0.05) / (Math.min(y1, y2) + 0.05);

function toHex(rgb: Rgb) {
  return (
    "#" +
    rgb
      .map((v) => {
        const x = Math.min(1, Math.max(0, v));
        const srgb = x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055;
        return Math.round(srgb * 255).toString(16).padStart(2, "0");
      })
      .join("")
  );
}

/** The most saturated version of (l, c, h) a normal screen can show: chroma is cut until it fits sRGB. */
function fit(l: number, c: number, h: number): Rgb {
  let lo = 0;
  let hi = c;
  if (inGamut(oklchToLinear(l, c, h))) return oklchToLinear(l, c, h);
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut(oklchToLinear(l, mid, h))) lo = mid;
    else hi = mid;
  }
  return oklchToLinear(l, lo, h);
}

/**
 * The lightest colour of this hue and chroma that still reaches `ratio` contrast against `background`
 * (lighter = more colourful, so we want the lightest that passes). Contrast falls as lightness rises,
 * so a binary search on lightness finds it.
 */
function darkEnough(c: number, h: number, ratio: number, background: Rgb): Rgb {
  const bg = luminance(background);
  const target = ratio * 1.03; // margin so rounding to hex can't drop the result under the target
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (contrast(luminance(fit(mid, c, h)), bg) >= target) lo = mid;
    else hi = mid;
  }
  return fit(lo, c, h);
}

/* ---------- colour theory: where on the wheel the second hue may land ---------- */

const rand = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)];
const wrap = (h: number) => ((h % 360) + 360) % 360;

// Each harmony is a set of allowed offsets from the base hue; a little jitter keeps results from repeating.
// "free" is the escape hatch: any second hue, any base hue (muddy band included). Colour theory is a
// heuristic, not a law, so the search tries rule-breaking palettes too and your votes decide if they stay.
const HARMONIES = {
  complementary: [180],
  "split-complementary": [150, 210],
  triadic: [120, 240],
  analogous: [30, -30, 45, -45],
  monochrome: [0],
  free: [],
} as const;
type Harmony = keyof typeof HARMONIES;

// Yellows and olives (~75°–115°) turn muddy brown when darkened enough to read as text, so the base
// hue (titles, links, navbar) never lands there. The second hue may, since it can stay lighter.
const MUDDY: [number, number] = [75, 115];

function baseHue() {
  let h = rand(0, 360);
  while (h > MUDDY[0] && h < MUDDY[1]) h = rand(0, 360);
  return h;
}

const WHITE: Rgb = [1, 1, 1];

/** The few numbers a palette is built from; feedback is learned over these, not over the output colours. */
// navbar + titles: "same" follows the link hue, "second" takes the highlight hue, "neutral" is near-black charcoal.
type Frame = "same" | "second" | "neutral";
const FRAMES: Frame[] = ["same", "second", "neutral"];
type Params = { harmony: Harmony; h: number; offset: number; chroma: number; chroma2: number; tint: number; frame: Frame };

/** The colours you can like or dislike one by one: which CSS token each is and where it shows on the page. */
const ROLES = [
  { token: "--grad-to", label: "Navbar" },
  { token: "--heading", label: "Titles" },
  { token: "--accent", label: "Links" },
  { token: "--accent-2", label: "Highlight" },
  { token: "--line", label: "Lines" },
  { token: "--letter", label: "Box" },
  { token: "--paper", label: "Page" },
] as const;
type Role = (typeof ROLES)[number]["token"];

type Phase = "explore" | "suggest";
export type Generated = {
  vars: Vars;
  params: Params;
  hues: [number, number];
  score: number;
  candidates: number;
  phase: Phase;
  /** How many palettes had been shown before this one (drives the "Exploring n/10" counter). */
  shown: number;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5; // roughly normal, -1..1
const hue2 = (p: Params) => wrap(p.h + p.offset);
const hueDistance = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
const inMuddy = (h: number) => h > MUDDY[0] && h < MUDDY[1];

type Lab = [number, number, number];

/** Hex → OKLab, the space where straight-line distance matches how different two colours look. */
function hexToLab(hex: string): Lab {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const l = Math.cbrt(0.4122214708 * r + 0.5363288632 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
const labDistance = (a: Lab, b: Lab) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// ~0.02 is a just-visible difference; at 0.05 two colours read as "the same kind of colour".
const SIMILAR = 0.07;
const kernel = (d: number) => Math.exp(-((d / SIMILAR) ** 2) / 2);

/** A fresh sample anywhere inside the colour-theory constraints. */
/** Second-hue offset for a harmony: one of its allowed angles ± jitter, or anywhere at all when "free". */
const harmonyOffset = (harmony: Harmony) =>
  harmony === "free" ? rand(0, 360) : pick(HARMONIES[harmony] as readonly number[]) + rand(-10, 10);

function explore(): Params {
  const harmony = pick(Object.keys(HARMONIES) as Harmony[]);
  const chroma = rand(0.1, 0.19);
  return {
    harmony,
    h: harmony === "free" ? rand(0, 360) : baseHue(),
    offset: harmonyOffset(harmony),
    chroma,
    chroma2: harmony === "monochrome" ? clamp(chroma * 1.2, 0.08, 0.22) : rand(0.1, 0.19),
    tint: rand(0.004, 0.012),
    frame: pick(FRAMES),
  };
}

/** A small mutation of a palette: nudge hue, saturation and tint, and now and then switch harmony. */
function refine(from: Params): Params {
  const switchHarmony = Math.random() < 0.25;
  const harmony = switchHarmony ? pick(Object.keys(HARMONIES) as Harmony[]) : from.harmony;
  return {
    harmony,
    h: wrap(from.h + gauss() * 18),
    offset: switchHarmony ? harmonyOffset(harmony) : from.offset + gauss() * (harmony === "free" ? 20 : 8),
    chroma: clamp(from.chroma + gauss() * 0.025, 0.08, 0.2),
    chroma2: clamp(from.chroma2 + gauss() * 0.025, 0.08, 0.22),
    tint: clamp(from.tint + gauss() * 0.003, 0.002, 0.014),
    frame: Math.random() < 0.3 ? pick(FRAMES) : (from.frame ?? "same"),
  };
}

/* ---------- feedback ---------- */

type Votes = { up: string[]; down: string[] }; // hex colours
/** Non-colour aspects of a palette you can vote on, and how alike two palettes are in each (0..1). */
const ASPECTS = {
  scheme: {
    label: "Scheme",
    describe: (p: Params) => p.harmony,
    similarity: (a: Params, b: Params) => (a.harmony === b.harmony ? 1 : 0),
  },
  navbar: {
    label: "Navbar style",
    describe: (p: Params) => ({ same: "matches links", second: "matches highlight", neutral: "charcoal" })[p.frame ?? "same"],
    similarity: (a: Params, b: Params) => ((a.frame ?? "same") === (b.frame ?? "same") ? 1 : 0),
  },
  saturation: {
    label: "Saturation",
    describe: (p: Params) => {
      const c = (p.chroma + p.chroma2) / 2;
      return c > 0.16 ? "vivid" : c < 0.125 ? "muted" : "medium";
    },
    similarity: (a: Params, b: Params) => Math.exp(-(((a.chroma + a.chroma2 - b.chroma - b.chroma2) / 2 / 0.025) ** 2) / 2),
  },
  tint: {
    label: "Background",
    describe: (p: Params) => (p.tint > 0.009 ? "tinted" : p.tint < 0.006 ? "near-white" : "slightly tinted"),
    similarity: (a: Params, b: Params) => Math.exp(-(((a.tint - b.tint) / 0.0025) ** 2) / 2),
  },
} as const;
type Aspect = keyof typeof ASPECTS;
const ASPECT_NAMES = Object.keys(ASPECTS) as Aspect[];

type PaletteVotes = { up: Params[]; down: Params[] };
type Feedback = {
  colors: Record<Role, Votes>;
  aspects: Record<Aspect, PaletteVotes>;
  palettes: PaletteVotes;
  seen: Params[];
};
const emptyFeedback = (): Feedback => ({
  colors: Object.fromEntries(ROLES.map((r) => [r.token, { up: [], down: [] }])) as unknown as Record<Role, Votes>,
  aspects: Object.fromEntries(ASPECT_NAMES.map((a) => [a, { up: [], down: [] }])) as unknown as Record<Aspect, PaletteVotes>,
  palettes: { up: [], down: [] },
  seen: [],
});

const countVotes = (fb: Feedback) =>
  ROLES.reduce((sum, { token }) => sum + fb.colors[token].up.length + fb.colors[token].down.length, 0) +
  ASPECT_NAMES.reduce((sum, a) => sum + fb.aspects[a].up.length + fb.aspects[a].down.length, 0) +
  fb.palettes.up.length +
  fb.palettes.down.length;

const SEEN_LIMIT = 60;
const NOVELTY = 0.5; // how much an unexplored area is worth at the start; fades as votes come in

/** Rough distance between two palettes' recipes, for the novelty bonus. */
const paramsDistance = (a: Params, b: Params) =>
  (hueDistance(a.h, b.h) / 25 +
    hueDistance(hue2(a), hue2(b)) / 25 +
    Math.abs(a.chroma - b.chroma) / 0.035 +
    (a.frame === b.frame ? 0 : 1)) /
  4;

/**
 * Predicted appeal of a candidate: for every colour role, closeness (in OKLab) to colours you liked in that
 * role minus closeness to colours you disliked there, plus a novelty bonus for being far from palettes
 * already shown, so the search keeps exploring where it knows little.
 */
function score(p: Params, vars: Vars, fb: Feedback, model: Model) {
  let total = model.examples > 0 ? predict(model, p) : 0;
  for (const { token } of ROLES) {
    const { up, down } = fb.colors[token];
    if (up.length === 0 && down.length === 0) continue;
    const lab = hexToLab(vars[token]);
    for (const hex of up) total += kernel(labDistance(lab, hexToLab(hex)));
    for (const hex of down) total -= 1.2 * kernel(labDistance(lab, hexToLab(hex)));
  }
  for (const aspect of ASPECT_NAMES) {
    const { up, down } = fb.aspects[aspect];
    for (const q of up) total += ASPECTS[aspect].similarity(p, q);
    for (const q of down) total -= 1.2 * ASPECTS[aspect].similarity(p, q);
  }
  // Exploration bonus: strong with no votes, fading as feedback accumulates (exploit what you've told it).
  const votes = countVotes(fb);
  if (fb.seen.length > 0) {
    const nearest = Math.min(...fb.seen.map((q) => paramsDistance(p, q)));
    total += ((NOVELTY / (1 + votes / 3)) * Math.min(nearest, 2)) / 2;
  }
  return total;
}

/* ---------- preference model: which features of a whole palette you like ---------- */

// Rough OKLCH hue names, one per 30° from 0°.
const HUE_NAMES = ["rose", "red", "orange", "gold", "olive", "green", "teal", "cyan", "sky blue", "blue", "purple", "magenta"];
const HARMONY_NAMES = Object.keys(HARMONIES) as Harmony[];
const FRAME_NAMES: Record<Frame, string> = { same: "navbar matching links", second: "navbar matching highlight", neutral: "charcoal navbar" };

const FEATURE_NAMES = [
  ...HUE_NAMES.map((n) => `${n} links`),
  ...HUE_NAMES.map((n) => `${n} highlight`),
  ...FRAMES.map((f) => FRAME_NAMES[f]),
  ...HARMONY_NAMES.map((h) => `${h} scheme`),
  "saturated links",
  "saturated highlight",
  "tinted background",
];

/** Soft hue bins: a hue lights up its own bin fully and its neighbours partly (cos⁶ falloff, ~0.4 at 30°). */
const hueBins = (h: number) => HUE_NAMES.map((_, i) => Math.max(0, Math.cos(((h - i * 30) * Math.PI) / 180)) ** 6);

/** A palette described as features the model can weigh: hues per role, navbar style, scheme, saturation, tint. */
function features(p: Params): number[] {
  const frame = p.frame ?? "same";
  return [
    ...hueBins(p.h),
    ...hueBins(hue2(p)),
    ...FRAMES.map((f) => (f === frame ? 1 : 0)),
    ...HARMONY_NAMES.map((h) => (h === p.harmony ? 1 : 0)),
    // Continuous features scaled to about ±0.5 so they can't outweigh the 0..1 hue and category features.
    (p.chroma - 0.145) / 0.09,
    (p.chroma2 - 0.15) / 0.14,
    (p.tint - 0.008) / 0.008,
  ];
}

type Model = { weights: number[]; examples: number };

/**
 * Logistic regression on whole-palette votes (Like = 1, Nope = 0) with L2 regularisation. This is the credit
 * assignment: a Nope doesn't say what was wrong, but across votes the weights settle on the features your
 * Nopes share and your Likes don't. With few votes the regulariser keeps every weight small.
 */
function train(fb: Feedback): Model {
  const data = [
    ...fb.palettes.up.map((p) => ({ x: features(p), y: 1 })),
    ...fb.palettes.down.map((p) => ({ x: features(p), y: 0 })),
  ];
  const weights = new Array(FEATURE_NAMES.length).fill(0);
  if (data.length === 0) return { weights, examples: 0 };
  let bias = 0;
  const lr = 0.3;
  const l2 = 0.05;
  for (let epoch = 0; epoch < 300; epoch++) {
    const grad = new Array(weights.length).fill(0);
    let gradBias = 0;
    for (const { x, y } of data) {
      const z = bias + x.reduce((sum, v, i) => sum + v * weights[i], 0);
      const error = 1 / (1 + Math.exp(-z)) - y;
      x.forEach((v, i) => (grad[i] += error * v));
      gradBias += error;
    }
    weights.forEach((w, i) => (weights[i] -= lr * (grad[i] / data.length + l2 * w)));
    bias -= (lr * gradBias) / data.length;
  }
  return { weights, examples: data.length };
}

/** The model's verdict on a palette, as a logit: positive = likely to be liked. */
const predict = (model: Model, p: Params) => features(p).reduce((sum, v, i) => sum + v * model.weights[i], 0);

/** Plain-words summary of the strongest learned weights. */
function explain(model: Model) {
  const ranked = model.weights.map((w, i) => ({ w, name: FEATURE_NAMES[i] })).filter((f) => Math.abs(f.w) > 0.25);
  const avoid = ranked.filter((f) => f.w < 0).sort((a, b) => a.w - b.w).slice(0, 3).map((f) => f.name);
  const prefer = ranked.filter((f) => f.w > 0).sort((a, b) => b.w - a.w).slice(0, 3).map((f) => f.name);
  return { avoid, prefer };
}

const CANDIDATES = 300;
const SHORTLIST = 8;

/**
 * Generate many candidates (half fresh, half mutations of palettes that held a liked colour), build each
 * one's real colours, score them, then pick one of the best few with softmax weights: your taste, no repeats.
 */
/** Palettes shown before the search starts using your votes. */
const WARMUP = 10;
const SPREAD_CANDIDATES = 80;

/**
 * Exploration phase: a by-the-rules palette (no "free" scheme) chosen to be as different as possible from
 * everything shown so far (farthest-point sampling), so the first palettes cover the wheel and every vote
 * teaches the model something new. No scoring, no learning yet.
 */
function spread(fb: Feedback): { params: Params; vars: Vars; score: number } {
  let best: Params | null = null;
  let bestDistance = -1;
  for (let i = 0; i < SPREAD_CANDIDATES; i++) {
    const params = explore();
    if (params.harmony === "free") continue;
    const distance = fb.seen.length === 0 ? Math.random() : Math.min(...fb.seen.map((q) => paramsDistance(params, q)));
    if (distance > bestDistance) {
      best = params;
      bestDistance = distance;
    }
  }
  const params = best ?? explore();
  return { params, vars: build(params), score: 0 };
}

/** Explore until WARMUP palettes have been shown and you've voted at least once; then suggest. */
const phaseFor = (fb: Feedback): Phase => (fb.seen.length < WARMUP || countVotes(fb) === 0 ? "explore" : "suggest");

function search(fb: Feedback, favourites: Params[]): { params: Params; vars: Vars; score: number } {
  const model = train(fb);
  const scored: { params: Params; vars: Vars; score: number }[] = [];
  for (let i = 0; i < CANDIDATES * 2 && scored.length < CANDIDATES; i++) {
    const params = favourites.length > 0 && Math.random() < 0.65 ? refine(pick(favourites)) : explore();
    if (params.harmony !== "free" && inMuddy(params.h)) continue;
    const vars = build(params);
    scored.push({ params, vars, score: score(params, vars, fb, model) });
  }
  scored.sort((a, b) => b.score - a.score);
  const shortlist = scored.slice(0, SHORTLIST);
  const weights = shortlist.map((c) => Math.exp((c.score - shortlist[0].score) / 0.4));
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < shortlist.length; i++) if ((r -= weights[i]) <= 0) return shortlist[i];
  return shortlist[0];
}

/** Turn Params into colours: every colour is solved for its contrast target (see darkEnough). */
function build(params: Params): Vars {
  const { h, chroma, chroma2, tint } = params;
  const paper = fit(0.985, tint * 0.6, h);
  const accent = darkEnough(chroma, h, 4.5, WHITE);
  const frame = params.frame ?? "same";
  const frameHue = frame === "second" ? hue2(params) : h;
  const frameChroma = frame === "neutral" ? 0.015 : (frame === "second" ? chroma2 : chroma) * 0.6;
  return {
    "--paper": toHex(paper),
    "--surface": "#ffffff",
    "--ink": toHex(fit(0.22, tint * 1.5, h)),
    "--heading": toHex(darkEnough(frameChroma * 0.92, frameHue, 10, paper)),
    "--accent": toHex(accent),
    "--accent-2": toHex(darkEnough(chroma2, hue2(params), 3.5, WHITE)),
    "--line": toHex(fit(0.9, tint * 2, h)),
    "--letter": toHex(fit(0.965, tint * 1.6, h)),
    "--grad-from": toHex(darkEnough(frameChroma, frameHue, 7, WHITE)),
    "--grad-to": toHex(darkEnough(frameChroma, frameHue, 9, WHITE)),
    "--walk": toHex(accent),
    "--skyline": toHex(darkEnough(chroma * 0.7, h, 2.5, WHITE)),
  };
}

function generatePalette(fb: Feedback, favourites: Params[]): Generated {
  const phase = phaseFor(fb);
  const best = phase === "explore" ? spread(fb) : search(fb, favourites);
  return {
    vars: best.vars,
    params: best.params,
    hues: [Math.round(best.params.h), Math.round(hue2(best.params))],
    score: best.score,
    candidates: phase === "explore" ? SPREAD_CANDIDATES : CANDIDATES,
    phase,
    shown: fb.seen.length,
  };
}

/* ---------- feedback memory (localStorage, so votes survive reloads) ---------- */

const STORAGE_KEY = "palette-feedback-v3";
const FAVOURITES_KEY = "palette-favourites-v3";

function loadFeedback(): Feedback {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "");
    if (saved?.colors && saved?.palettes && Array.isArray(saved?.seen)) return { ...emptyFeedback(), ...saved };
  } catch {}
  return emptyFeedback();
}

/* ---------- saved palettes ---------- */

const SAVED_KEY = "palette-saved-v1";
type SavedPalette = { id: string; name: string; vars: Vars; names: Record<string, string> };

function loadSaved(): SavedPalette[] {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED_KEY) ?? "");
    if (Array.isArray(saved)) return saved;
  } catch {}
  return [];
}

const slugify = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom";

/** Hex → hue (degrees), chroma and lightness, for plotting on the wheel. */
function hexToLch(hex: string) {
  const [l, a, b] = hexToLab(hex);
  return { lightness: l, chroma: Math.hypot(a, b), hue: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

function loadFavourites(): Params[] {
  try {
    const saved = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? "");
    if (Array.isArray(saved)) return saved;
  } catch {}
  return [];
}

/** A CSS palette block, ready to paste into app/globals.css; colour names ride along as comments. */
function toCss(vars: Vars, slug = "random", names: Partial<Record<string, string>> = {}) {
  const body = Object.entries(vars)
    .map(([token, value]) => `  ${token}: ${value};${names[token] ? ` /* ${names[token]} */` : ""}`)
    .join("\n");
  return `[data-palette="${slug}"] {\n  color-scheme: light;\n${body}\n  --heading-glow: none;\n  --grad-angle: to bottom;\n  --walk-opacity: 0.3;\n  --line-width: 1px;\n  --heading-weight: 400;\n  --heading-tracking: -0.01em;\n}`;
}

export default function PaletteGenerator() {
  const [generated, setGenerated] = useState<Generated | null>(null);
  const random = generated?.vars ?? null;
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(emptyFeedback);
  // Recipes of palettes that held something you liked: the search mutates these as well as exploring.
  const [favourites, setFavourites] = useState<Params[]>([]);
  const [saved, setSaved] = useState<SavedPalette[]>([]);
  // The save form: open while naming the palette and its colours.
  const [draft, setDraft] = useState<{ name: string; names: Record<string, string> } | null>(null);

  // Saved votes are read after mount (localStorage doesn't exist on the server).
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-off restore from browser storage
    setFeedback(loadFeedback());
    setFavourites(loadFavourites());
    setSaved(loadSaved());
  }, []);

  const root = () => document.documentElement;

  function clearRandom() {
    if (random) Object.keys(random).forEach((name) => root().style.removeProperty(name));
  }

  function saveFeedback(next: Feedback) {
    setFeedback(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return next;
  }

  function addFavourite(params: Params) {
    const next = [...favourites, params].slice(-30);
    setFavourites(next);
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(next));
    return next;
  }

  // Inline styles on <html> beat the palette blocks, so the generated values win over whatever palette is set.
  function generate(fb: Feedback = feedback, favs: Params[] = favourites) {
    const next = generatePalette(fb, favs);
    clearRandom();
    Object.entries(next.vars).forEach(([name, value]) => root().style.setProperty(name, value));
    setGenerated(next);
    setCopied(false);
    // Remember what was shown, for the novelty bonus.
    saveFeedback({ ...fb, seen: [...fb.seen, next.params].slice(-SEEN_LIMIT) });
  }

  const voteOf = (token: Role): "up" | "down" | null => {
    if (!generated) return null;
    const hex = generated.vars[token];
    if (feedback.colors[token].up.includes(hex)) return "up";
    if (feedback.colors[token].down.includes(hex)) return "down";
    return null;
  };

  /** Like or dislike one colour of the current palette. Clicking the same vote again takes it back. */
  function voteColor(token: Role, direction: "up" | "down") {
    if (!generated) return;
    const hex = generated.vars[token];
    const current = feedback.colors[token];
    const undo = current[direction].includes(hex);
    const votes: Votes = {
      up: current.up.filter((c) => c !== hex),
      down: current.down.filter((c) => c !== hex),
    };
    if (!undo) votes[direction] = [...votes[direction], hex];
    const fb = saveFeedback({ ...feedback, colors: { ...feedback.colors, [token]: votes } });
    // A liked colour marks this palette's recipe as worth exploring around. Votes don't move on by themselves:
    // mark everything you have an opinion on, then Next uses all of it at once.
    if (!undo && direction === "up") addFavourite(generated.params);
    return fb;
  }

  const aspectVoteOf = (aspect: Aspect): "up" | "down" | null => {
    if (!generated) return null;
    if (feedback.aspects[aspect].up.includes(generated.params)) return "up";
    if (feedback.aspects[aspect].down.includes(generated.params)) return "down";
    return null;
  };

  /** Like or dislike one aspect (scheme, navbar style, saturation, background) of the current palette. */
  function voteAspect(aspect: Aspect, direction: "up" | "down") {
    if (!generated) return;
    const current = feedback.aspects[aspect];
    const undo = current[direction].includes(generated.params);
    const votes: PaletteVotes = {
      up: current.up.filter((p) => p !== generated.params),
      down: current.down.filter((p) => p !== generated.params),
    };
    if (!undo) votes[direction] = [...votes[direction], generated.params];
    saveFeedback({ ...feedback, aspects: { ...feedback.aspects, [aspect]: votes } });
  }

  /** Like or Nope the palette as a whole; the preference model works out what it was about it. */
  function votePalette(direction: "up" | "down") {
    if (!generated) return;
    const fb = saveFeedback({
      ...feedback,
      palettes: { ...feedback.palettes, [direction]: [...feedback.palettes[direction], generated.params] },
    });
    const favs = direction === "up" ? addFavourite(generated.params) : favourites;
    generate(fb, favs);
  }

  function reset() {
    saveFeedback(emptyFeedback());
    setFavourites([]);
    localStorage.removeItem(FAVOURITES_KEY);
  }

  function storeSaved(next: SavedPalette[]) {
    setSaved(next);
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  }

  function startSave() {
    setDraft({ name: `Palette ${saved.length + 1}`, names: Object.fromEntries(ROLES.map((r) => [r.token, r.label])) });
  }

  function confirmSave() {
    if (!generated || !draft) return;
    storeSaved([...saved, { id: `${Date.now()}`, name: draft.name.trim() || "Untitled", vars: generated.vars, names: draft.names }]);
    setDraft(null);
  }

  /** Show a saved palette on the site again. */
  function apply(palette: SavedPalette) {
    clearRandom();
    Object.entries(palette.vars).forEach(([name, value]) => root().style.setProperty(name, value));
    setGenerated((g) => (g ? { ...g, vars: palette.vars } : g));
  }

  function rename(id: string, name: string) {
    storeSaved(saved.map((p) => (p.id === id ? { ...p, name } : p)));
  }

  function remove(id: string) {
    storeSaved(saved.filter((p) => p.id !== id));
  }

  async function copySaved(palette: SavedPalette) {
    await navigator.clipboard.writeText(toCss(palette.vars, slugify(palette.name), palette.names));
  }

  async function copy() {
    if (!random) return;
    await navigator.clipboard.writeText(toCss(random));
    setCopied(true);
  }

  const button = "border border-line bg-surface px-2 py-0.5 transition-colors hover:border-accent hover:bg-accent hover:text-white";
  const votes = countVotes(feedback);
  // Votes given on the palette on screen; Next takes them all into account.
  const pending = generated
    ? ROLES.filter(({ token }) => voteOf(token) !== null).length + ASPECT_NAMES.filter((a) => aspectVoteOf(a) !== null).length
    : 0;
  const learned = explain(train(feedback));
  const wheelPoints: WheelPoint[] = generated
    ? ROLES.map(({ token, label }) => ({ label: draft?.names[token] || label, hex: generated.vars[token], ...hexToLch(generated.vars[token]) }))
    : [];
  const voteButton = (active: boolean) =>
    cnJoin("w-full py-0.5 text-[10px] transition-colors", active ? "bg-ink text-white" : "text-gray-500 hover:bg-gray-100 hover:text-gray-900");

  return (
    <div className="fixed bottom-4 right-4 z-50 flex max-h-[calc(100vh-2rem)] items-start gap-4 overflow-y-auto border border-line bg-surface px-3 py-2 text-xs text-gray-700 shadow-lg">
      {generated && <ColorWheel points={wheelPoints} />}
    <div className="flex w-[27rem] flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="mr-auto">Palette generator (dev only)</span>
        <button type="button" onClick={() => generate()} className={button}>
          {generated ? (pending > 0 ? `Next (using ${pending} vote${pending === 1 ? "" : "s"})` : "Next") : "Generate"}
        </button>
        {random && (
          <button type="button" onClick={copy} className={button}>
            {copied ? "Copied" : "Copy CSS"}
          </button>
        )}
        {random && !draft && (
          <button type="button" onClick={startSave} className={button}>
            Save palette
          </button>
        )}
      </div>

      {generated && (
        <>
          {/* One column per colour: the swatch, its name, then like / dislike for that exact colour. */}
          <ul className="grid grid-cols-7 gap-1">
            {ROLES.map(({ token, label }) => {
              const vote = voteOf(token);
              return (
                <li key={token} className="flex flex-col border border-line">
                  <span
                    className="h-7"
                    title={`${label}: ${generated.vars[token]}`}
                    style={{ background: generated.vars[token] }}
                  />
                  <span className="truncate px-1 pt-0.5 text-center text-[10px] text-gray-500">{label}</span>
                  <span className="grid grid-cols-2 border-t border-line">
                    <button
                      type="button"
                      onClick={() => voteColor(token, "up")}
                      aria-pressed={vote === "up"}
                      aria-label={`Like the ${label.toLowerCase()} colour`}
                      className={voteButton(vote === "up")}
                    >
                      like
                    </button>
                    <button
                      type="button"
                      onClick={() => voteColor(token, "down")}
                      aria-pressed={vote === "down"}
                      aria-label={`Dislike the ${label.toLowerCase()} colour`}
                      className={voteButton(vote === "down")}
                    >
                      nope
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>

          {/* The palette's other aspects, each with its own like / nope. */}
          <ul className="grid grid-cols-2 gap-1">
            {ASPECT_NAMES.map((aspect) => {
              const vote = aspectVoteOf(aspect);
              const { label, describe } = ASPECTS[aspect];
              return (
                <li key={aspect} className="flex items-center gap-1.5 border border-line pl-1.5">
                  <span className="min-w-0 flex-1 truncate">
                    <span className="text-gray-500">{label}:</span> {describe(generated.params)}
                  </span>
                  <span className="grid shrink-0 grid-cols-2 border-l border-line">
                    <button
                      type="button"
                      onClick={() => voteAspect(aspect, "up")}
                      aria-pressed={vote === "up"}
                      aria-label={`Like the ${label.toLowerCase()}`}
                      className={cnJoin(voteButton(vote === "up"), "px-1.5")}
                    >
                      like
                    </button>
                    <button
                      type="button"
                      onClick={() => voteAspect(aspect, "down")}
                      aria-pressed={vote === "down"}
                      aria-label={`Dislike the ${label.toLowerCase()}`}
                      className={cnJoin(voteButton(vote === "down"), "px-1.5")}
                    >
                      nope
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="flex items-center gap-2">
            <span className="text-gray-500">Whole palette:</span>
            <button type="button" onClick={() => votePalette("up")} className={button}>
              Like
            </button>
            <button type="button" onClick={() => votePalette("down")} className={button}>
              Nope
            </button>
          </div>

          {(learned.avoid.length > 0 || learned.prefer.length > 0) && (
            <p className="text-gray-500">
              Learned:
              {learned.prefer.length > 0 && <> prefer {learned.prefer.join(", ")}</>}
              {learned.prefer.length > 0 && learned.avoid.length > 0 && " ·"}
              {learned.avoid.length > 0 && <> avoid {learned.avoid.join(", ")}</>}
            </p>
          )}

          <p className="flex items-center gap-2 text-gray-500">
            <span>
              <span className="text-gray-900">
                {generated.phase === "explore"
                  ? generated.shown < WARMUP
                    ? `Exploring ${generated.shown + 1}/${WARMUP}`
                    : "Exploring (vote on something to start suggestions)"
                  : "Suggesting from your votes"}
              </span>{" "}
              · {generated.params.harmony} ·{" "}
              {generated.phase === "explore" ? `most different of ${generated.candidates}` : `best of ${generated.candidates}`}
              {votes > 0 && generated.phase === "suggest" && ` · predicted ${generated.score >= 0 ? "+" : ""}${generated.score.toFixed(1)}`} · {votes} votes
            </span>
            {votes > 0 && (
              <button type="button" onClick={reset} className="ml-auto text-gray-400 underline underline-offset-2 hover:text-gray-700">
                Reset
              </button>
            )}
          </p>
        </>
      )}

      {/* Save form: name the palette and each of its colours. */}
      {generated && draft && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            confirmSave();
          }}
          className="flex flex-col gap-1.5 border-t border-line pt-2"
        >
          <label className="flex items-center gap-2">
            <span className="w-20 shrink-0 text-gray-500">Palette name</span>
            <input
              autoFocus
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
              className="min-w-0 flex-1 border border-line bg-surface px-1.5 py-0.5"
            />
          </label>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1">
            {ROLES.map(({ token, label }) => (
              <label key={token} className="flex items-center gap-1.5">
                <span className="h-4 w-4 shrink-0 border border-line" style={{ background: generated.vars[token] }} />
                <input
                  value={draft.names[token]}
                  aria-label={`Name for the ${label.toLowerCase()} colour`}
                  onChange={(event) => setDraft({ ...draft, names: { ...draft.names, [token]: event.target.value } })}
                  className="min-w-0 flex-1 border border-line bg-surface px-1.5 py-0.5"
                />
              </label>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="submit" className={button}>
              Save
            </button>
            <button type="button" onClick={() => setDraft(null)} className="text-gray-400 underline underline-offset-2 hover:text-gray-700">
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Saved palettes: rename inline, show on the site again, copy as CSS, or delete. */}
      {saved.length > 0 && (
        <div className="flex flex-col gap-1 border-t border-line pt-2">
          <span className="text-gray-500">Saved palettes</span>
          <ul className="flex flex-col gap-1">
            {saved.map((palette) => (
              <li key={palette.id} className="flex items-center gap-2">
                <span className="flex shrink-0">
                  {ROLES.map(({ token }) => (
                    <span
                      key={token}
                      title={`${palette.names[token] ?? token}: ${palette.vars[token]}`}
                      className="h-4 w-3"
                      style={{ background: palette.vars[token] }}
                    />
                  ))}
                </span>
                <input
                  value={palette.name}
                  aria-label="Palette name"
                  onChange={(event) => rename(palette.id, event.target.value)}
                  className="min-w-0 flex-1 border border-transparent bg-transparent px-1 py-0.5 hover:border-line focus:border-line"
                />
                <button type="button" onClick={() => apply(palette)} className="text-gray-500 underline underline-offset-2 hover:text-gray-900">
                  Show
                </button>
                <button type="button" onClick={() => copySaved(palette)} className="text-gray-500 underline underline-offset-2 hover:text-gray-900">
                  Copy CSS
                </button>
                <button type="button" onClick={() => remove(palette.id)} className="text-gray-400 underline underline-offset-2 hover:text-gray-900">
                  Delete
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
    </div>
  );
}

const cnJoin = (...classes: string[]) => classes.join(" ");
