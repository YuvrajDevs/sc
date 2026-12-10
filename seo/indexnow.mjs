// Tells Bing and other IndexNow search engines about new or changed pages, so they crawl them within hours.
// `node seo/indexnow.mjs` pings every URL in the built sitemap; `node seo/indexnow.mjs guides/x tools/y` pings just those paths.
// `node seo/indexnow.mjs --every-lang guides/x` pings guides/x and each translation of it that the build made (es/guides/x…).
// Run after the deploy is live (the key file must be reachable at the site root).
import { readFileSync, existsSync } from "node:fs";
const SITE = JSON.parse(readFileSync(new URL("../site.json", import.meta.url)));
const host = new URL(SITE.url).host;
const everyLang = process.argv.includes("--every-lang");
const codes = JSON.parse(readFileSync(new URL("../i18n/langs.json", import.meta.url))).map((l) => l.code).filter((c) => c !== "en");
const built = (p) => existsSync(new URL(`../public/${p}.html`, import.meta.url));
let paths = process.argv.slice(2).filter((a) => !a.startsWith("--")).map((p) => p.replace(/^\//, ""));
if (everyLang) paths = paths.flatMap((p) => [p, ...codes.map((c) => `${c}/${p}`).filter(built)]);
let urls = paths.map((p) => `${SITE.url}/${p}`);
if (!urls.length) urls = [...readFileSync(new URL("../public/sitemap.xml", import.meta.url), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const res = await fetch("https://www.bing.com/indexnow", {
  method: "POST", headers: { "content-type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host, key: SITE.indexNowKey, keyLocation: `${SITE.url}/${SITE.indexNowKey}.txt`, urlList: urls.slice(0, 10000) }),
});
console.log(`IndexNow: ${res.status} for ${urls.length} URL(s)`);
