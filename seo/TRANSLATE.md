# Translation routine

The site runs in English plus the 10 languages in `i18n/langs.json`: Spanish (es), Portuguese for Brazil (pt-br), Indonesian (id), Bengali (bn), Arabic (ar), Turkish (tr), German (de), Vietnamese (vi), Korean (ko) and Japanese (ja).

English pages live in `content/`. A translation lives at the same path under `content/<code>/`. For example, `content/guides/gallery-lock-android.html` translates to `content/es/guides/gallery-lock-android.html`. The build creates `/es/guides/gallery-lock-android` from it. Until a page is translated, links to it fall back to the English page, so nothing is ever broken.

Interface text (menus, buttons, footer, install card) is in `i18n/ui/<code>.json`. Don't edit it unless asked.

## 1. See what needs doing

```bash
node seo/translation-status.mjs            # every language
node seo/translation-status.mjs es de      # just these
node seo/translation-status.mjs --json es  # full list, with the hash each page needs
```

Statuses:
- **missing:** no translation yet.
- **stale:** the English page changed after it was translated. Re-translate it from the current English version.

Order of work:
1. **The article published today** (`seo/DAILY.md` step 8): into all 10 languages, the same day.
2. **Stale pages:** an English page that changed (for example a Sunday refresh) is re-translated in every language that has it.
3. **The home page, then the priority pages** in `seo/priority.json` (the pillar guide and the articles with the most search demand), in that order, then the other main pages, then the newest guides, comparisons and situation pages, then features and tools. `node seo/translation-status.mjs` already lists pages in this order. On Sundays, update `seo/priority.json` if Search Console shows other pages getting more clicks or impressions.

## 2. Translate one page

**Out-of-date pages: use `seo/translate.py`.** `python3 seo/translate.py todo <code> <page> out.json` lists the page's text blocks with the existing translation already filled in for every block whose English hasn't changed; write only the blocks marked `"tr": null` (and any meta field whose English changed: compare `meta_english` with `meta`), then `python3 seo/translate.py apply <code> <page> out.json` and run the check. It keeps all markup, links and placeholders from the English page, so a refresh after a small English edit takes minutes. It works for new pages too: every block starts empty. Writing the whole file by hand, as below, is fine as well.


1. Read the English page in full.
2. Write the translation to `content/<code>/<same path>`. Then:
   - **Translate:** every visible word, including `title`, `navTitle`, `description`, `keyword`, `alsoTargets`, `summary`, every `faq` question and answer, and every `steps` item.
   - **Keep exactly as in English:** `nav`, `date`, `updated`, `order`, `readMins`, `root`, `noindex`, all HTML tags and attributes (`class`, `id`, `href`, `src`, `style`, `alt=""` stays empty), and every placeholder: `{{root}}`, `{{play}}`, `{{cta}}`, `{{faq}}`, `{{related}}`, `{{email}}`, `{{latestGuides}}`, `{{allGuides}}` and the like.
   - **Add `"sourceHash"`** to the meta. The status script and the check both print the value it needs.
3. Run the check and fix every FAIL until it passes:

```bash
node seo/check-translation.mjs content/<code>/<path>.html
```

## How to translate well

- **Write the way people in that country search and talk.** Don't translate word for word. A Spanish speaker searches "ocultar fotos en Android", not a literal rendering of the English phrase. Make `keyword`, `title` and the headings match real local search wording.
- **Check the local wording with data.** Run `node seo/local-keywords.mjs <code> "<phrase in that language>"` to see what people there actually type into Google, and use the best match as `keyword`.
- **Titles: the local keyword first, within about 60 characters** (60 letters in Latin scripts; Japanese, Korean, Bengali and Arabic titles are naturally shorter). Descriptions: up to about 160 characters, with the keyword.
- **Brazilian Portuguese is not European Portuguese.** Use "celular", "baixar" and "você".
- **Use the phone's own menu names in that language** where you know them. For example, Samsung Spanish "Carpeta segura", German "Sicherer Ordner", Japanese "セキュリティフォルダ". If you're not sure, keep the English name in quotes after the translated description.
- **Keep untranslated:**
  - the names Sealcloak, Google Play, Android and Coerce
  - the word PERMIT, which the user types in the app
  - AES-256-GCM, Argon2id and Android Keystore
  - phone brands and model names, and other apps' names
- **Keep every number exactly:** limits (100 photos, 10 videos), counts (9 words, 5×5, 6 dots, 4 to 8 digits), dates and durations. You may use local number formatting only if the digits stay the same.
- **Tone:** plain, calm and friendly, matching the English. Use the polite "you" (usted is not needed for Spanish; Latin American "tú" is fine). Use German "du" to match the app's casual tone. Use Japanese です/ます and Korean 해요체.
- **Arabic** reads right to left, and the build handles the layout. Write natural Modern Standard Arabic.
- **Never add claims** that aren't in the English page, and never drop a sentence.

## 3. Build and publish

```bash
node build.mjs
```

Make sure the build succeeds. Then commit only the files under `content/<code>/` with the message `Translate (<code>): <pages>`, and push to `main`. If the push is rejected because someone else pushed, run `git pull --rebase` and push again. Generated files in `public/` are never committed: Vercel builds them.

## 4. Report

End with the languages and pages you translated, and anything that blocked you.
