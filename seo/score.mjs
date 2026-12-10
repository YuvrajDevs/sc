// On-page SEO scorecard for every article: `node seo/score.mjs [--json]`.
// Scores what we control on the page (out of 100), next to the search demand the collector measured
// for its keyword. It can't see real Google positions: those are in Google Search Console.
//
//   Title (15)        keyword early in a title of 60 characters or less
//   Description (10)  120–160 characters, with the keyword's words
//   H1 (10)           contains the keyword's words
//   Depth (15)        word count for its type (guide 1,500+, comparison 1,000+, situation 900+)
//   FAQ (5)           5 or more questions
//   Linked to (15)    in-text links from other articles (3+ for full marks)
//   Links out (5)     5+ internal links
//   Fresh (10)        published or updated in the last 60 days
//   Languages (15)    up-to-date translations, out of the 10 site languages

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

const ROOT = new URL("..", import.meta.url).pathname;
const langs = JSON.parse(readFileSync(join(ROOT, "i18n/langs.json"), "utf8")).map((l) => l.code).filter((c) => c !== "en");
const published = existsSync(join(ROOT, "seo/published.json")) ? JSON.parse(readFileSync(join(ROOT, "seo/published.json"), "utf8")) : [];
const demand = Object.fromEntries(published.map((p) => [`${p.section}/${p.slug}`, p.score]));
const today = new Date();

const parse = (f) => { const raw = readFileSync(f, "utf8"); const m = raw.match(/^<!--meta\s*([\s\S]*?)-->\s*/); return { raw, meta: JSON.parse(m[1]), body: raw.slice(m[0].length) }; };
const text = (h) => h.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/\{\{[a-zA-Z]+\}\}/g, " ").replace(/\s+/g, " ").trim();
const kwWords = (k) => (k || "").toLowerCase().split(/\s+/).filter((w) => w.length > 2 && !["how", "the", "for", "and", "with", "app", "android", "can", "what", "my"].includes(w)).map((w) => w.replace(/s$/, ""));
const share = (words, s) => (words.length ? words.filter((w) => s.toLowerCase().includes(w)).length / words.length : 1);

const pages = [];
for (const section of ["guides", "compare", "scenarios"]) {
  for (const f of readdirSync(join(ROOT, "content", section)).filter((f) => f.endsWith(".html") && f !== "index.html")) {
    const key = `${section}/${f.replace(/\.html$/, "")}`;
    pages.push({ key, section, file: join(ROOT, "content", section, f), ...parse(join(ROOT, "content", section, f)) });
  }
}
const inbound = {};
for (const p of pages) for (const l of new Set([...p.body.matchAll(/href="\{\{root\}\}((?:guides|compare|scenarios)\/[^"#/]+)"/g)].map((m) => m[1]))) if (l !== p.key) inbound[l] = (inbound[l] || 0) + 1;

const rows = pages.map((p) => {
  const { meta, body, raw } = p, kw = kwWords(meta.keyword);
  const s = {};
  const t = meta.title || "";
  s.title = (t.length <= 60 ? 7 : t.length <= 65 ? 3 : 0) + Math.round(8 * share(kw, t.slice(0, 40)));
  const d = meta.description || "";
  s.desc = (d.length >= 120 && d.length <= 160 ? 5 : 2) + Math.round(5 * share(kw, d));
  s.h1 = Math.round(10 * share(kw, text(body.match(/<h1>([\s\S]*?)<\/h1>/)?.[1] || "")));
  const words = text(body).split(" ").length + (meta.faq || []).map((f) => `${f.q} ${f.a}`).join(" ").split(" ").length;
  const target = { guides: 1500, compare: 1000, scenarios: 900 }[p.section];
  s.depth = Math.round(15 * Math.min(1, words / target));
  s.faq = Math.min(5, (meta.faq || []).length);
  const inn = inbound[p.key] || 0;
  s.linkedTo = [0, 5, 10, 15][Math.min(3, inn)];
  const out = [...body.matchAll(/href="\{\{root\}\}/g)].length;
  s.linksOut = Math.min(5, out);
  const age = (today - new Date((meta.updated || meta.date) + "T00:00:00Z")) / 864e5;
  s.fresh = age <= 60 ? 10 : age <= 120 ? 5 : 0;
  const hash = createHash("sha1").update(raw).digest("hex").slice(0, 12);
  const done = langs.filter((c) => { const f = join(ROOT, "content", c, `${p.key}.html`); return existsSync(f) && readFileSync(f, "utf8").includes(`"sourceHash": "${hash}"`); });
  const stale = langs.filter((c) => existsSync(join(ROOT, "content", c, `${p.key}.html`)) && !done.includes(c));
  s.languages = Math.round(15 * done.length / langs.length);
  const total = Object.values(s).reduce((a, b) => a + b, 0);
  return { page: p.key, keyword: meta.keyword, demand: demand[p.key] ?? null, score: total, words, inbound: inn, translated: done, stale, parts: s };
}).sort((a, b) => b.score - a.score);

if (process.argv.includes("--json")) { console.log(JSON.stringify(rows, null, 2)); process.exit(0); }
console.log("score  demand  words  in  langs  page");
for (const r of rows) console.log(`${String(r.score).padStart(5)}  ${String(r.demand ?? "-").padStart(6)}  ${String(r.words).padStart(5)}  ${String(r.inbound).padStart(2)}  ${String(r.translated.length).padStart(2)}+${r.stale.length}s  ${r.page}`);
const avg = Math.round(rows.reduce((a, r) => a + r.score, 0) / rows.length);
const weakest = Object.keys(rows[0].parts).map((k) => [k, rows.reduce((a, r) => a + r.parts[k], 0) / rows.length]).sort((a, b) => a[1] - b[1]).slice(0, 3);
console.log(`\nAverage ${avg}/100. Weakest areas on average: ${weakest.map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ")}.`);
