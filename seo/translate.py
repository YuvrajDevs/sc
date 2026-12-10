# Translate a page block by block, reusing what is already translated (seo/TRANSLATE.md).
#
#   python3 seo/translate.py todo <lang> <page> [out.json]
#       Lists the page's text blocks (headings, paragraphs, list items, table cells, FAQ summaries) and the meta
#       fields to translate. Blocks whose English hasn't changed since the existing translation was made come with
#       that translation already filled in ("tr"); only blocks with "tr": null need writing.
#   python3 seo/translate.py apply <lang> <page> <in.json>
#       Writes content/<lang>/<page> from the English page: every block replaced by its "tr", the meta fields from
#       "meta" (fields left out keep the existing translation's), and the right sourceHash. Then run
#       node seo/check-translation.mjs on it. Instead of "blocks", in.json may hold "t": a list of the translations
#       alone, in todo's block order.
#
# <page> is the path under content/, for example guides/gallery-lock-android.html.
# Markup, links, classes and placeholders come from the English page, so they always match it.
import hashlib, json, re, subprocess, sys

ROOT = subprocess.check_output(["git", "rev-parse", "--show-toplevel"], text=True).strip()
BLOCK = re.compile(r'<(h1|h2|h3|p|li|td|th|summary|div class="(?:eyebrow|meta)")(?:\s[^>]*)?>(.*?)</(?:h1|h2|h3|p|li|td|th|summary|div)>', re.S)
META_KEYS = ("title", "navTitle", "description", "keyword", "alsoTargets", "summary", "steps", "faq", "jsonLd")


def split(s):
    m = re.match(r'<!--meta (\{.*?\}) -->', s, re.S)
    return json.loads(m.group(1)), s[m.end():]


def blocks(body):
    out = []
    for m in BLOCK.finditer(body):
        inner = m.group(2).strip()
        if inner and not re.search(r'<(p|ul|ol|li|div|table|h\d)\b', inner) and not inner.startswith("{{"):
            out.append(inner)
    return out


def read(path):
    return open(f"{ROOT}/{path}", encoding="utf-8").read()


def sha(data):
    return hashlib.sha1(data).hexdigest()[:12]


def old_english(page, source_hash):
    """The English page as it was when the translation was made (found by its sourceHash in git history)."""
    for rev in subprocess.check_output(["git", "log", "--format=%H", "--", f"content/{page}"], text=True, cwd=ROOT).split():
        try:
            data = subprocess.check_output(["git", "show", f"{rev}:content/{page}"], cwd=ROOT)
        except subprocess.CalledProcessError:
            continue
        if sha(data) == source_hash:
            return data.decode("utf-8")
    return None


def todo(lang, page, out=None):
    meta, body = split(read(f"content/{page}"))
    en = list(dict.fromkeys(blocks(body)))
    known = {}
    try:
        tr_meta, tr_body = split(read(f"content/{lang}/{page}"))
        old = old_english(page, tr_meta.get("sourceHash", ""))
        if old:
            old_blocks, tr_blocks = blocks(split(old)[1]), blocks(tr_body)
            if len(old_blocks) == len(tr_blocks):
                for e, t in zip(old_blocks, tr_blocks):
                    known.setdefault(e, t)
    except FileNotFoundError:
        tr_meta = {}
    res = {
        "page": page, "lang": lang,
        "meta_english": {k: meta[k] for k in META_KEYS if k in meta},
        "meta": {k: tr_meta[k] for k in META_KEYS if k in tr_meta},
        "blocks": [{"en": e, "tr": known.get(e)} for e in en],
    }
    text = json.dumps(res, ensure_ascii=False, indent=1)
    if out:
        open(out, "w", encoding="utf-8").write(text)
    else:
        print(text)
    left = sum(b["tr"] is None for b in res["blocks"])
    print(f"{lang} {page}: {len(en) - left} of {len(en)} blocks already translated, {left} to write", file=sys.stderr)


def apply(lang, page, src):
    data = json.load(open(src, encoding="utf-8"))
    raw = open(f"{ROOT}/content/{page}", "rb").read()
    meta, body = split(raw.decode("utf-8"))
    try:
        old_meta = split(read(f"content/{lang}/{page}"))[0]
    except FileNotFoundError:
        old_meta = {}
    for k in META_KEYS:
        if k in old_meta:
            meta[k] = old_meta[k]
    meta.update(data.get("meta", {}))
    if "t" in data:  # translations listed in the same order as todo's blocks, without repeating the English
        en = list(dict.fromkeys(blocks(body)))
        if len(data["t"]) != len(en):
            sys.exit(f"{len(data['t'])} translations for {len(en)} blocks")
        data["blocks"] = [{"en": e, "tr": t} for e, t in zip(en, data["t"])]
    missing = []
    for b in sorted(data["blocks"], key=lambda b: -len(b["en"])):
        if not b.get("tr"):
            missing.append(b["en"][:60])
            continue
        pat = re.compile(r">(\s*)" + re.escape(b["en"]) + r"(\s*)<")
        body = pat.sub(lambda m: ">" + m.group(1) + b["tr"] + m.group(2) + "<", body)
    if missing:
        sys.exit("blocks without a translation:\n  " + "\n  ".join(missing))
    meta["sourceHash"] = sha(raw)
    open(f"{ROOT}/content/{lang}/{page}", "w", encoding="utf-8").write("<!--meta " + json.dumps(meta, ensure_ascii=False, indent=2) + " -->" + body)
    print(f"wrote content/{lang}/{page}; now run: node seo/check-translation.mjs content/{lang}/{page}")


if __name__ == "__main__":
    cmd, *args = sys.argv[1:] or ["help"]
    if cmd == "todo" and len(args) in (2, 3):
        todo(*args)
    elif cmd == "apply" and len(args) == 3:
        apply(*args)
    else:
        sys.exit(__doc__ if __doc__ else open(__file__).read().split("import")[0])
