// Decides whether an autocomplete phrase is worth an article on this site. Used by seo/collect.mjs.
// Test it on the current queue with `node seo/filter.mjs`.
//
// A phrase passes only if it is:
//   1. English. Articles are written in English first and translated properly afterwards, so romanized
//      Hindi, Bangla, Telugu, Urdu etc. ("app lock kaise kare") and other languages are dropped. People in
//      India searching in English are covered; the translations cover the other markets.
//   2. About privacy on a phone: a privacy word (hide, lock, vault, private…) AND a thing on a phone
//      (photos, gallery, apps, files, phone…), or one of the worried real-life situations.
//   3. Not about something else that shares those words: desktop software, YouTube, cloud key vaults,
//      art galleries, photographers, ceilings, motors, companies, games, anime, places.

// 1. Romanized South Asian words and common non-English words. Whole words only.
const NOT_ENGLISH = new Set(`
  kaise kese kaisey kare karen karein karna karne karo kar kiya kiye jata jate jati hota hoti hai hain hei kya kyu kyon
  ka ki ke ko se mein mai mujhe apna apne apni wala wale wali vala lagaye lagaen lagana lagane lagaya lagao lagta
  tarika tareeka nikale nikalen nikalna dekhe dekhen dekhna dhundhe dhunde tode todna toda bhul bhool jaye jaaye
  kholen khole kholna chupaye chupane chhupaye chhupane chupa hataye hatana banaye banana dalne rakhne rakhe
  aur ya nahi nahin hindi urdu tamil telugu marathi bangla bengali gujarati kannada malayalam punjabi
  korbo kivabe kibhabe vule gele ki kore kora jabe ache ela cheyali cheyyali ela epadi eppadi panrathu
  para que como sirve serve es esta ocultar fotos foto bloquear aplicativo aplicacion celular contraseña senha
  passwort vergessen zurücksetzen mieten sperren ausblenden handy bilder
  cara menyembunyikan aplikasi kunci galeri sembunyikan nasıl gizleme kilit uygulama
`.trim().split(/\s+/));

// 2a. A privacy word…
const PRIVACY = /\b(hid(e|es|den|ing)|hider|unhide|vault|vaults|lock(s|ed|er|ing)?|applock|app-lock|private|privacy|secret|secure|encrypt\w*|decoy|disguise\w*|calculator|password[- ]protect\w*|protect\w*|intruder|incognito|safe folder|secure folder|locked folder|private space|private album|keepsafe|lockmypix|vaulty)\b/;
// 2b. …about a thing that lives on a phone.
const OBJECT = /\b(photos?|pictures?|pics?|images?|videos?|gallery|galleries|album|albums|files?|folders?|documents?|apps?|application|applock|vault|phone|phones|mobile|android|smartphones?|cell ?phones?|samsung|galaxy|redmi|xiaomi|mi|poco|vivo|iqoo|oppo|realme|oneplus|motorola|moto|pixel|infinix|tecno|itel|lava|nothing|honor|huawei|nokia|whatsapp|keepsafe|lockmypix|vaulty|calculator)\b/;
// Worried real-life situations count even without the words above.
const SITUATION = /\b(went through my phone|go(es|ing)? through my phone|checks? my phone|checking my phone|look(ed|ing)? (at|through) my (phone|photos|pictures|gallery)|snoop\w*|phone (for|to|at) repair|lend(ing)? my phone|borrow(ed|s)? my phone|lost my phone|phone (was )?stolen|selling (my )?old phone|phone search|someone (saw|seen|screenshot\w*))\b/;

// 3. Look relevant, aren't. Whole words or phrases.
const OFF_TOPIC = new RegExp("\\b(" + [
  // other platforms and software
  "iphone", "ipad", "ios", "mac", "macbook", "windows", "pc", "laptop", "computer", "desktop", "linux", "arch", "chromebook",
  "chrome", "microsoft edge", "firefox", "extension", "github", "gitlab", "open ?source", "jailbreak", "tweak", "quest \\d?", "meta quest",
  "outlook", "teams", "zoom", "taskbar", "file explorer", "explorer", "microsoft", "authenticator", "apple", "face id",
  "azure", "key vault", "openbao", "hashicorp", "vault vso", "veeva", "canva", "photoshop", "lightroom", "revit", "excel", "word",
  "jio", "kaios", "smart tv", "fire tv", "tv", "kindle", "web", "website", "online", "api", "sdk", "llc", "ltd", "limited", "inc",
  // social and media sites (the topic is the site, not the phone)
  "youtube", "facebook", "instagram", "snapchat", "tiktok", "twitter", "telegram channel", "reddit", "quora", "pinterest", "discord", "steam",
  // piracy, adult, money
  "apk", "mod", "crack", "hack", "hacked", "cheat", "premium free", "free premium", "porn", "nude", "nudes", "xxx", "sex", "onlyfans",
  "stock", "share price", "jobs?", "salary", "for sale", "rent", "mieten",
  // things in the physical world
  "rotor", "motor", "torque", "amps", "ceiling", "ceilings", "trusses", "rafters", "door", "doors", "padlock", "locksmith", "lock box",
  "lockbox", "cylinder", "key", "keys", "bike", "car", "cars", "autos", "property", "hospital", "clinic", "school", "hotel", "museum",
  "tour", "uffizi", "national gallery", "art gallery", "photographer", "photography", "photoshoot", "photo booth", "booth", "studio",
  "santa", "wedding", "event", "frame", "jewellery", "jewelry", "locket", "sensor", "photo eye", "photo control", "photocell", "utilities",
  "near me", "haven", "lockport", "lockhart", "cromford", "lock up", "lock-up", "lockdown", "lock screen", "lockscreen", "wallpaper",
  "apparel", "clothing", "shoes", "elmwood", "trail", "stone", "coatings",
  // games, anime, books, music, films
  "blue lock", "hsr", "honkai", "genshin", "roblox", "minecraft", "codes", "untitled", "manhwa", "manga", "chapter", "episode",
  "season", "songs?", "lyrics", "album songs", "movie", "film", "the housemaid", "netflix", "jumpscare", "taylor swift", "celebrity",
  // other noise
  "meaning", "definition", "synonym", "calculate", "run hide fight", "fight", "how to vault", "pole vault",
  "phone number", "phone plan", "places", "teacher", "onix", "cheng", "rare",
  "gymnastics", "parkour", "discover", "google discover", "mock ?up", "look ?book", "dome",
].join("|") + ")\\b", "i");

// True when a phrase is written in English (not romanized Hindi, Bangla etc., and no accented letters).
export function english(phrase) {
  const k = phrase.toLowerCase().trim();
  return !/[^\x00-\x7f]/.test(k) && !k.split(/[^a-z]+/).some((w) => NOT_ENGLISH.has(w));
}

export function relevant(phrase) {
  const k = phrase.toLowerCase().trim();
  if (k.split(/\s+/).length < 2) return false;
  if (!english(k)) return false;                                          // romanized Hindi, Bangla, Spanish…
  if (OFF_TOPIC.test(k)) return false;
  if (SITUATION.test(k)) return true;
  return PRIVACY.test(k) && OBJECT.test(k);
}

// `node seo/filter.mjs`: show what the filter keeps and drops from the current seo/keywords.json.
if (import.meta.url === `file://${process.argv[1]}`) {
  const { readFileSync } = await import("node:fs");
  const kw = JSON.parse(readFileSync(new URL("./keywords.json", import.meta.url), "utf8"));
  const kept = [], dropped = [];
  for (const q of kw.queue) (relevant(q.keyword) ? kept : dropped).push(`${String(q.score).padStart(4)}  ${q.keyword}`);
  console.log(`KEPT ${kept.length}\n${kept.join("\n")}\n\nDROPPED ${dropped.length}\n${dropped.join("\n")}`);
}
