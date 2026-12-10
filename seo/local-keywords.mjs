// What people in a translation's market actually type, from Google autocomplete in that language and country.
// Use it before translating an article, to pick the local keyword, title and headings (seo/TRANSLATE.md).
//
//   node seo/local-keywords.mjs es "ocultar fotos" "app para ocultar fotos"
//   node seo/local-keywords.mjs ja "写真 隠す"
//
// Give 1–4 short phrases in the target language, the way a local person would search the English keyword.
// It prints the suggestions ranked by how often and how high they appear; pick the best-fitting real phrase
// for `keyword`, put it near the start of the title and h1, and use close variants as `alsoTargets`.

import { readFileSync } from "node:fs";

// Markets per site language: the countries with the most Android users who search in it.
const MARKETS = { es: ["mx", "es", "co", "ar"], "pt-br": ["br"], id: ["id"], bn: ["bd", "in"], ar: ["eg", "sa", "ae"], tr: ["tr"], de: ["de", "at"], vi: ["vn"], ko: ["kr"], ja: ["jp"] };

const [code, ...phrases] = process.argv.slice(2);
const langs = JSON.parse(readFileSync(new URL("../i18n/langs.json", import.meta.url), "utf8"));
const lang = langs.find((l) => l.code === code);
if (!lang || code === "en" || !phrases.length) {
  console.error(`usage: node seo/local-keywords.mjs <${Object.keys(MARKETS).join("|")}> "phrase" ["phrase" …]`);
  process.exit(2);
}

async function suggest(q, gl) {
  try {
    const r = await fetch(`https://suggestqueries.google.com/complete/search?client=firefox&hl=${lang.hl}&gl=${gl}&q=${encodeURIComponent(q)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; sealcloak-seo/1.0)" } });
    if (!r.ok) return [];
    return JSON.parse(await r.text())?.[1] ?? [];
  } catch { return []; }
}

const scores = new Map();
const tails = ["", " ", " android", " app"];
for (const p of phrases) for (const t of tails) for (const gl of MARKETS[code]) {
  (await suggest(p + t, gl)).forEach((s, i) => {
    const k = s.toLowerCase().trim();
    const e = scores.get(k) ?? { score: 0, markets: new Set() };
    e.score += 10 - Math.min(i, 9); e.markets.add(gl);
    scores.set(k, e);
  });
  await new Promise((r) => setTimeout(r, 120));
}

if (!scores.size) {
  console.error("No suggestions came back (network blocked?). Choose the keyword from your own knowledge of how people there search.");
  process.exit(3);
}
const ranked = [...scores.entries()].sort((a, b) => b[1].score - a[1].score).slice(0, 30);
console.log(`Top searches in ${lang.name} (${MARKETS[code].join(", ")}):`);
for (const [k, e] of ranked) console.log(`  ${String(e.score).padStart(4)}  ${k}${e.markets.size > 1 ? `  [${[...e.markets].join(",")}]` : ""}`);
