# Daily article routine

The scheduled agent runs this once a day in this repo. It publishes one new article aimed at something people are searching for right now, then translates it into all 10 site languages the same day. Follow every step in order. Do not skip the checks.

The articles are the site's main source of search traffic, and that traffic is what brings people to the app. Every page should be the best answer on the web for its search: more useful, more accurate and easier to read than whatever ranks first today.

## 1. See what people are searching for

```bash
node seo/collect.mjs
```

This asks Google and Bing autocomplete, for English searches in India and the US, about a few hundred phrases around hiding and locking photos, files and apps on Android. It writes `seo/keywords.json`: a ranked `queue` of topics no page covers yet, each with a `type` (`guide`, `compare` or `scenario`) and close `variants`. At the end it prints the **type due today** and the best topics of that type.

The collector already drops phrases that aren't English (romanized Hindi, Bangla, Telugu and the like, such as "app lock kaise kare", and Spanish or German phrases) and off-topic ones (YouTube, desktop software, cloud key vaults, art galleries, photographers…). The rules are in `seo/filter.mjs`. If you see a junk phrase in the queue, add the word that gives it away to `OFF_TOPIC` there, check with `node seo/filter.mjs`, and commit the change with the article.

If the collector can't reach Google or Bing, it keeps yesterday's queue. Use that.

## 2. Pick today's topic

Take the highest-scoring item in `queue` that meets all of these:

- **It's an English search.** Articles are written in English and translated afterwards into proper Spanish, Portuguese, Indonesian, Bengali, Arabic, Turkish, German, Vietnamese, Korean and Japanese. Never target a romanized Hindi or other mixed-language phrase ("kaise kare", "lagane ka tarika", "korbo kivabe"): people in India search these topics in English, and those pages can't be translated properly. `seo/check.mjs` fails a page whose `keyword` or `alsoTargets` isn't English.
- **Someone on Android with private photos or files would search it**, and Sealcloak can honestly help them. Skip topics about other platforms, social media privacy, piracy or adult content.
- **It's specific enough for one clear page.** For a broad head term such as "gallery lock", write the page that best answers it, for example "Gallery lock on Android: every way to lock your photos".
- **It isn't already in `seo/published.json`.**
- **Rotate the page types:** about one day in four, prefer a `compare` topic (another vault app vs Sealcloak, or "X alternative"). About one day in four, prefer a `scenario` (a real situation, such as someone going through your phone or handing it in for repair). About one day in four, prefer a phone-brand topic (Samsung, Redmi, Vivo, Realme, OnePlus…), because those searches are specific and have less competition. The collector prints the type due today from `seo/published.json`. Follow it unless the queue has nothing good of that type.
- **Prefer searches with clear intent and weak competition.** A specific question ("private album not showing in redmi") beats a broad one. Before choosing, search the keyword on the web and look at the top results: if they are thin, old or forum threads, you can beat them. If big sites already answer it perfectly, pick the next topic.

Use the topic's `variants` as `alsoTargets` and as natural phrasing in headings and FAQs.

If the queue has nothing good, write from the seeds in `seo/seeds.json` instead (for example a situation from `situations`, or "hide photos in <brand>" for a popular phone model you can research properly).

## 3. Research before writing

- Read `seo/facts.json`. It's the only source for what Sealcloak does. Never claim anything that isn't in it, and respect `notTrue`. Never mention what Sealcloak costs: no prices, plan lengths or trials.
- Read two existing articles in `content/guides/` for tone and to find pages to link.
- **Get phone-specific steps right.** For menu paths on a brand's phone, for example Samsung Secure Folder or Xiaomi Hidden album, check the maker's current help pages with web search, and write the path as the maker describes it. If you can't confirm a path, describe it more generally instead of guessing.
- **Claims that something was removed, discontinued or changed need proof.** Use at least one dated source from the last 12 months, ideally the maker's own page. Old news about a beta feature being pulled doesn't count. If you can't confirm a claim, leave it out.
- **Get competitor facts right.** For another app, use its Play Store listing and its own site: account requirement, cloud, permissions. Comparison pages promote Sealcloak: don't write sections praising the other app; show its real weak points (from its listing and data safety section) and every Sealcloak capability that answers them. Never invent facts about another app.

- **Beat the current top results.** Read the top 3 results for the keyword. Cover every question they answer, then add what they miss: exact menu paths, what doesn't work and why, the limits of each method, a clear table.

## 4. Write the article

Copy the template for the type: `seo/template-guide.html` → `content/guides/<slug>.html`, `seo/template-compare.html` → `content/compare/<slug>.html`, or `seo/template-scenario.html` → `content/scenarios/<slug>.html`. Make `<slug>` the keyword in lowercase words joined by hyphens, with no stop-word clutter, for example `hide-photos-on-samsung`.

**What makes it rank:**
- **Answer first.** The `answer` box has the full answer in 2–4 sentences before any heading.
- **Keyword placement.** The keyword goes in the title, the h1 and the first lines, written naturally.
- **Title.** Put the keyword first and keep the title within 60 characters, so Google shows all of it. The build adds " · Sealcloak" only when it still fits. Make the title one people want to click: say what they get ("5 free ways", "steps and limits", "what actually works").
- **Description.** 140–160 characters, with the keyword and a concrete promise. This is the text under the title in results.
- **Length and structure.** Aim for 1,400–2,000 words of real substance, with at least 4 `<h2>` sections. Include numbered steps (`<ol>`) for how-to topics and a comparison table for "which/best/vs" topics. Put each table in `<div class="table-wrap">`.
- **FAQ.** At least 4 FAQs in `meta.faq`, taken from the variants and related questions people ask. Put the steps in `meta.steps` when the page has a main procedure.
- **Internal links.** Link 2–4 other articles, at least one main page, and the feature page that fits (for example `{{root}}features/intruder-photos`) (`{{root}}features`, `{{root}}security`, `{{root}}pricing`, `{{root}}how-it-works`, `{{root}}faq`). Links look like `<a href="{{root}}guides/hide-apps-on-android">`.
- **Links into the new page.** A page nothing links to ranks slowly. Add one sentence with a link to the new article in 2 older articles on the closest topics, ideally ones that aren't translated yet (so their translations don't go stale), and run `node seo/check.mjs` on them too. Where a free tool in `content/tools/` fits the reader's next step (for example `{{root}}tools/encrypt-file` or `{{root}}tools/blur-face`), link it.
- **Placeholders.** Put `{{cta}}` once in the middle, after the reader has the answer, never before it. Keep `{{faq}}` at the end of the prose and `{{related}}` after it.

**What makes it trustworthy:**
- **Be useful even to someone who never installs Sealcloak.** Cover the built-in and free ways honestly, and say their limits.
- **Mention Sealcloak only where it genuinely fits.** That's usually in the comparison table, one short section, and the CTA. No hype words ("ultimate", "unhackable", "military-grade").
- **Write plainly.** Use short sentences, real menu names and concrete numbers. Use British-neutral spelling and avoid em dashes.
- **Scenario pages are written for someone worried, sometimes in danger.** Be calm and practical. Put their safety first. Where it applies (abuse, blackmail, stalking), point to real help such as local emergency numbers or a trusted person, and never suggest anything illegal, like secretly tracking someone.
- **Date it.** Set `date` to today (YYYY-MM-DD) and make `readMins` about words ÷ 220. The build shows the date on the page and in the structured data, which search engines use to judge freshness.

## 5. Check it

```bash
node seo/check.mjs content/guides/<slug>.html
```

Fix every `FAIL` and run it again until it prints `PASS`. Read the warnings and fix any that are real.

## 6. Build and publish

```bash
node build.mjs
```

Make sure the build succeeds. It writes the site to `public/`, which is never committed because Vercel builds it on deploy. Then:
- Add `{"date": "YYYY-MM-DD", "slug": "...", "section": "guides|compare|scenarios", "keyword": "...", "score": N}` to `seo/published.json`.
- Commit the new content file, the older articles you added links to, `seo/keywords.json` and `seo/published.json` with the message `Article: <title>`.
- Push to `main`. If the push is rejected because someone else pushed, run `git pull --rebase` and push again. Vercel deploys in about a minute.

## 7. Share image

Make the share image: `python3 seo/og.py` (needs Pillow: `pip install pillow` if missing). Commit the new file in `assets/og/` with the message `Share image: <short title>` and push.

## 8. Translate today's article into every language

Translate the new article into all 10 site languages today: es, pt-br, id, bn, ar, tr, de, vi, ko, ja. Follow `seo/TRANSLATE.md` for each one. For every language:

1. **Find the local keyword.** Think of how a person there would search the English keyword, then run `node seo/local-keywords.mjs <code> "<phrase>" ["<phrase>"…]`. Pick the real phrase that best matches the article as `keyword`, put it first in the `title` and `h1`, and use close variants as `alsoTargets`. If the network is blocked, use your own knowledge of how people there search.
2. **Translate the page** to `content/<code>/<section>/<slug>.html`, with `sourceHash`.
3. **Check it:** `node seo/check-translation.mjs content/<code>/<section>/<slug>.html`. Fix every FAIL until it prints PASS.

Then run `node build.mjs`, commit the 10 files with the message `Translate (all): <section>/<slug>`, and push to `main`. If some languages are still failing at the end, commit and push the ones that pass, and report the rest.

If there is time left, translate the next pages from `node seo/translation-status.mjs`: the home page first, then the priority pages in `seo/priority.json`, then the newest articles (see `seo/TRANSLATE.md`).

## 9. Tell search engines

About two minutes after the last push (once Vercel has deployed), tell Bing and other IndexNow engines about the new page in every language: `node seo/indexnow.mjs --every-lang <section>/<slug>`. Google finds it through the sitemap.

## 10. Report

End with: the keyword and why you picked it, the page URL, the word count, and the languages it was translated into (with the local keyword chosen for each). If anything blocked publishing, say what and stop. Don't push a page that hasn't passed the check.

## Every Sunday: refresh an older page

Pages that are already close to the top are easier to lift than new pages are to rank. On Sundays, after the steps above, improve one older article:

1. **Choose it.** If Google Search Console data is available, pick a page ranking around positions 5–30 for its keyword. Otherwise, look at `alreadyCovered` in `seo/keywords.json`: it lists real searches that match an existing page (`coveredBy`). Pick the page with the most such searches that it doesn't answer yet.
2. **Improve it.** Answer those searches: add a section or FAQ for each, update facts and menu paths that changed, and add links to it from the newest articles where it fits. Set `updated` to today.
3. Run `node seo/check.mjs` on it until it passes, build, and commit with the message `Refresh: <title>`.
4. The page's translations are now stale. Re-translate them the same day (`node seo/translation-status.mjs` lists them), then ping all its URLs with `node seo/indexnow.mjs --every-lang <section>/<slug>`.
