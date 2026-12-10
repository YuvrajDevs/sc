// Collects what people are searching for right now, from Google's and Bing's autocomplete, and ranks it
// into a queue of article topics in seo/keywords.json. No dependencies: `node seo/collect.mjs`.
//
// Autocomplete only suggests phrases many people type, and it updates daily, so it is a free, live
// signal of demand. Each suggestion scores higher the more seeds and sources it shows up under and the
// higher it appears. Topics already covered by a page on the site are dropped from the queue.

import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;
const seeds = JSON.parse(readFileSync(join(ROOT, "seo/seeds.json"), "utf8"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// What counts as a good topic (English, about privacy on a phone, not off-topic) lives in seo/filter.mjs.
import { relevant } from "./filter.mjs";
const STOP = new Set(["how", "to", "the", "a", "an", "in", "on", "for", "my", "your", "of", "and", "or", "with", "without", "is", "can", "i", "do", "you", "app", "apps", "best", "android", "phone", "mobile"]);

async function fetchJson(url) {
  try {
    const r = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; sealcloak-seo/1.0)" } });
    if (!r.ok) return null;
    return JSON.parse(await r.text());
  } catch { return null; }
}

// English searches from India (the biggest Android market) and the US (the biggest English one).
const google = async (q, gl) => (await fetchJson(`https://suggestqueries.google.com/complete/search?client=firefox&hl=en&gl=${gl}&q=${encodeURIComponent(q)}`))?.[1] ?? [];
const bing = async (q, mkt) => (await fetchJson(`https://api.bing.com/osjson.aspx?query=${encodeURIComponent(q)}&mkt=${mkt}`))?.[1] ?? [];

function queries() {
  const list = [];
  const az = "abcdefghijklmnopqrstuvwxyz".split("");
  for (const s of seeds.deep) {
    list.push(s, `how to ${s}`, `${s} on`, `${s} without`, `best ${s}`, `${s} app`);
    for (const c of az) list.push(`${s} ${c}`);
  }
  for (const s of seeds.shallow) list.push(s, `how to ${s}`, `${s} vs`, `${s} alternative`);
  for (const b of seeds.brands) list.push(`hide photos in ${b}`, `${b} hidden photos`, `${b} app lock`);
  for (const s of seeds.situations || []) list.push(s, `how to ${s}`, `what to do ${s}`, `${s} how to`);
  return [...new Set(list)];
}

const tokens = (k) => k.toLowerCase().replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter((w) => w && !STOP.has(w));
function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / (A.size + B.size - inter || 1);
}

// Keywords and titles of every page that already exists, so the queue only holds new topics.
function covered() {
  const out = [];
  for (const dir of ["content/guides", "content/compare", "content/scenarios", "content/features"]) {
    const d = join(ROOT, dir);
    if (!existsSync(d)) continue;
    for (const f of readdirSync(d).filter((f) => f.endsWith(".html") && f !== "index.html")) {
      const m = readFileSync(join(d, f), "utf8").match(/^<!--meta\s*([\s\S]*?)-->/);
      if (!m) continue;
      const meta = JSON.parse(m[1]);
      out.push({ page: `${dir.replace("content/", "")}/${f.replace(/\.html$/, "")}`, keys: [meta.keyword, meta.title, ...(meta.alsoTargets || [])].filter(Boolean).map(tokens) });
    }
  }
  return out;
}

const scores = new Map(); // phrase -> { score, sources:Set, seen }
function add(list, source) {
  list.forEach((raw, i) => {
    const k = raw.toLowerCase().trim().replace(/\s+/g, " ");
    if (!relevant(k)) return;
    const e = scores.get(k) ?? { score: 0, sources: new Set(), seen: 0 };
    e.score += 10 - Math.min(i, 9); // first suggestion is the most searched
    e.sources.add(source); e.seen++;
    scores.set(k, e);
  });
}

const qs = queries();
console.log(`Asking Google and Bing (India and US) for ${qs.length} phrases…`);
for (const q of qs) {
  const [gIn, gUs, bIn, bUs] = await Promise.all([google(q, "in"), google(q, "us"), bing(q, "en-IN"), bing(q, "en-US")]);
  add(gIn, "google"); add(gUs, "google"); add(bIn, "bing"); add(bUs, "bing");
  await sleep(120);
}

// Group near-identical phrases ("hide photos samsung", "how to hide photos on samsung") into one topic.
const ranked = [...scores.entries()]
  .map(([k, e]) => ({ keyword: k, score: e.score * (e.sources.size === 2 ? 1.5 : 1), sources: [...e.sources], t: tokens(k) }))
  .sort((a, b) => b.score - a.score);
const topics = [];
for (const r of ranked) {
  const hit = topics.find((t) => jaccard(t.t, r.t) >= 0.6);
  if (hit) { hit.score += r.score * 0.5; if (hit.variants.length < 8) hit.variants.push(r.keyword); continue; }
  topics.push({ keyword: r.keyword, score: r.score, sources: r.sources, variants: [], t: r.t });
}

const done = covered();
const isCovered = (t) => done.find((p) => p.keys.some((k) => jaccard(k, t.t) >= 0.5));
const SITUATION = /\b(someone|partner|boyfriend|girlfriend|wife|husband|parents?|mom|dad|kids?|child|friend|roommate|went through|looked (at|through)|checks?|checking|snoop\w*|repair|lend\w*|borrow\w*|lost|stolen|selling|border|screenshot\w*)\b/;
const kind = (k) => /\b(vs|versus|alternative|alternatives|compared|review)\b/.test(k) ? "compare" : SITUATION.test(k) ? "scenario" : "guide";

const queue = [], skipped = [];
for (const t of topics.sort((a, b) => b.score - a.score)) {
  const c = isCovered(t);
  const item = { keyword: t.keyword, type: kind(t.keyword), score: Math.round(t.score), sources: t.sources, variants: t.variants };
  if (c) skipped.push({ ...item, coveredBy: c.page }); else queue.push(item);
}

// A blocked network returns nothing. Keep yesterday's queue rather than wiping it.
if (scores.size === 0) {
  console.error("No suggestions came back (network blocked?). Keeping the existing seo/keywords.json.");
  process.exit(3);
}

const out = { updated: new Date().toISOString(), queries: qs.length, phrases: scores.size, queue: queue.slice(0, 150), alreadyCovered: skipped.slice(0, 50) };
writeFileSync(join(ROOT, "seo/keywords.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`${scores.size} on-topic phrases, ${topics.length} topics, ${queue.length} not yet covered.`);
console.log("Top 15:");
for (const q of queue.slice(0, 15)) console.log(`  ${String(q.score).padStart(4)}  [${q.type}]  ${q.keyword}`);

// Which page type is due (seo/DAILY.md step 2): the one missing longest from the recent articles.
const published = existsSync(join(ROOT, "seo/published.json")) ? JSON.parse(readFileSync(join(ROOT, "seo/published.json"), "utf8")) : [];
const BRAND = new RegExp(`\\b(${seeds.brands.join("|")}|galaxy|moto|z fold|z flip)\\b`, "i");
const typeOf = (p) => p.section === "compare" ? "compare" : p.section === "scenarios" ? "scenario" : BRAND.test(p.keyword || p.slug) ? "brand" : "guide";
const since = (t) => { const i = [...published].reverse().findIndex((p) => typeOf(p) === t); return i === -1 ? Infinity : i; };
const due = ["compare", "scenario", "brand"].map((t) => ({ t, n: since(t) })).filter((x) => x.n >= 3).sort((a, b) => b.n - a.n)[0];
console.log(`\nType due today: ${due ? `${due.t} (none in the last ${due.n === Infinity ? "ever" : due.n} articles)` : "any (rotation is balanced)"}`);
const pick = queue.filter((q) => !due || (due.t === "brand" ? BRAND.test(q.keyword) : q.type === due.t)).slice(0, 5);
if (due) console.log(pick.length ? `Best ${due.t} topics:\n${pick.map((q) => `  ${String(q.score).padStart(4)}  ${q.keyword}`).join("\n")}` : `No ${due.t} topic in the queue: write one from seo/DAILY.md step 2 ideas instead.`);
