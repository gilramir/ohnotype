// Play a round of the built site in Chromium and Firefox, typing the words
// on the enemies as real keydowns (Shift as a keydown of its own), and save
// screenshots. Prints how each round ended and any error the page threw.
//
//   PLAYWRIGHT=…/node_modules/playwright node tools/browser-play.js SITE OUT COURSE LESSON [slow] [chromium|firefox]

// Drive the built game: menu, a lesson, type the words on the enemies, results.
const { chromium, firefox } = require(process.env.PLAYWRIGHT);
const http = require("http");
const fs = require("fs");
const path = require("path");

const root = process.argv[2];
const out = process.argv[3];
const courseIndex = Number(process.argv[4] || 0);
const lessonIndex = Number(process.argv[5] || 0);
const slow = process.argv[6] === "slow";
const only = process.argv[7];
// romaji/letters to type for a word: given as a map from the page (US layout keys)
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json" };

const server = http.createServer((req, res) => {
  const file = path.join(root, req.url === "/" ? "index.html" : decodeURIComponent(req.url.split("?")[0]));
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "content-type": types[path.extname(file)] || "application/octet-stream" });
    res.end(data);
  });
});

// US QWERTY: character -> {code, shift}
const us = {};
"abcdefghijklmnopqrstuvwxyz".split("").forEach((c) => { us[c] = { code: "Key" + c.toUpperCase(), shift: false }; us[c.toUpperCase()] = { code: "Key" + c.toUpperCase(), shift: true }; });
"1234567890".split("").forEach((c) => (us[c] = { code: "Digit" + c, shift: false }));
"abcdefghijklmnopqrstuvwxyz".split("").forEach((c) => (us[c].char = c));
Object.assign(us, { "'": { code: "Quote", shift: false }, "-": { code: "Minus", shift: false }, "?": { code: "Slash", shift: true }, "!": { code: "Digit1", shift: true }, ";": { code: "Semicolon", shift: false }, ",": { code: "Comma", shift: false }, ".": { code: "Period", shift: false }, "/": { code: "Slash", shift: false } });

// 두벌식: jamo -> key
const ko = {};
const rows = { "ㅂQ":0,"ㅈW":0,"ㄷE":0,"ㄱR":0,"ㅅT":0,"ㅛY":0,"ㅕU":0,"ㅑI":0,"ㅐO":0,"ㅔP":0,"ㅁA":0,"ㄴS":0,"ㅇD":0,"ㄹF":0,"ㅎG":0,"ㅗH":0,"ㅓJ":0,"ㅏK":0,"ㅣL":0,"ㅋZ":0,"ㅌX":0,"ㅊC":0,"ㅍV":0,"ㅠB":0,"ㅜN":0,"ㅡM":0 };
Object.keys(rows).forEach((p) => (ko[p[0]] = { code: "Key" + p[1], shift: false }));
Object.assign(ko, { "ㅃ": { code: "KeyQ", shift: true }, "ㅉ": { code: "KeyW", shift: true }, "ㄸ": { code: "KeyE", shift: true }, "ㄲ": { code: "KeyR", shift: true }, "ㅆ": { code: "KeyT", shift: true }, "ㅒ": { code: "KeyO", shift: true }, "ㅖ": { code: "KeyP", shift: true } });
const L = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", V = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ", T = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
const split = { "ㅘ":"ㅗㅏ","ㅙ":"ㅗㅐ","ㅚ":"ㅗㅣ","ㅝ":"ㅜㅓ","ㅞ":"ㅜㅔ","ㅟ":"ㅜㅣ","ㅢ":"ㅡㅣ","ㄳ":"ㄱㅅ","ㄵ":"ㄴㅈ","ㄶ":"ㄴㅎ","ㄺ":"ㄹㄱ","ㄻ":"ㄹㅁ","ㄼ":"ㄹㅂ","ㄽ":"ㄹㅅ","ㄾ":"ㄹㅌ","ㄿ":"ㄹㅍ","ㅀ":"ㄹㅎ","ㅄ":"ㅂㅅ" };
// Chinese: each word's pinyin, from the vocabulary's source (the first
// reading of each syllable); CHINESE=tones keeps the tone numbers. A word
// the HSK list has more than once (得 de, dé, děi) is told apart by the
// meaning shown under it.
const zh = {};
const tones = process.env.CHINESE === "tones";
const bookWords = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, `../site/books/${name}.json`), "utf8")).units.flatMap((u) => u.topics.flatMap((t) => t.words).concat(u.review || []));
for (const entry of bookWords("zh")) {
  const [written, syllables, meaning] = entry.split("|");
  const pinyin = syllables.split(" ").map((s) => s.split("/")[0]).join("");
  (zh[written] ||= []).push({ pinyin: tones ? pinyin : pinyin.replace(/[0-9]/g, ""), sense: (meaning || "").split(";")[0].trim() });
}
// Japanese with kanji (Irodori): each written form's whole reading, its
// kana as they are and each run of other characters as its reading
const isKana = (c) => (c >= "\u3041" && c <= "\u3096") || (c >= "\u30a1" && c <= "\u30fa") || c === "ー";
const ja = {};
for (const entry of bookWords("ja")) {
  const [written, readings] = entry.split("|");
  const rs = readings.split(" ").filter((r) => r);
  const runs = written.match(/[\u3041-\u3096\u30a1-\u30faー]+|[^\u3041-\u3096\u30a1-\u30faー]+/gu) || [];
  let next = 0;
  ja[written] = runs.map((run) => (isKana(run[0]) ? run : rs[next++])).join("");
}
function keysFor(word, meaning) {
  // a word both lists have (大人) goes by the course's language: 4 is Japanese
  if (zh[word] && !(courseIndex === 3 && ja[word] !== undefined)) {
    const found = zh[word].find((r) => r.sense === meaning) || zh[word][0];
    return [...found.pinyin].map((c) => us[c]);
  }
  if (ja[word] !== undefined || [...word].every(isKana)) {
    return [...romaji(ja[word] !== undefined ? ja[word] : word)].map((c) => us[c]);
  }
  const keys = [];
  for (const ch of word) {
    const c = ch.codePointAt(0);
    if (c >= 0xac00 && c <= 0xd7a3) {
      const i = c - 0xac00, jamo = L[Math.floor(i / 588)] + V[Math.floor((i % 588) / 28)] + T[i % 28].trim();
      for (const j of jamo) for (const p of split[j] || j) keys.push(ko[p]);
    } else if (ko[ch]) keys.push(ko[ch]);
    else if (kana[ch]) for (const r of kana[ch]) keys.push(us[r]);
    else keys.push(us[ch]);
  }
  if (keys.some((k) => !k)) throw new Error("no keys for " + word);
  return keys;
}
const kana = {"あ":"a","い":"i","う":"u","え":"e","お":"o","か":"ka","き":"ki","く":"ku","け":"ke","こ":"ko","さ":"sa","し":"shi","す":"su","せ":"se","そ":"so","た":"ta","ち":"chi","つ":"tsu","て":"te","と":"to","な":"na","に":"ni","ぬ":"nu","ね":"ne","の":"no","は":"ha","ひ":"hi","ふ":"fu","へ":"he","ほ":"ho","ま":"ma","み":"mi","む":"mu","め":"me","も":"mo","ら":"ra","り":"ri","る":"ru","れ":"re","ろ":"ro","が":"ga","ぎ":"gi","ぐ":"gu","げ":"ge","ご":"go","ざ":"za","じ":"ji","ず":"zu","ぜ":"ze","ぞ":"zo","だ":"da","ぢ":"di","づ":"du","で":"de","ど":"do","ば":"ba","び":"bi","ぶ":"bu","べ":"be","ぼ":"bo","ぱ":"pa","ぴ":"pi","ぷ":"pu","ぺ":"pe","ぽ":"po","や":"ya","ゆ":"yu","よ":"yo","わ":"wa","を":"wo","ん":"nn"};

// Kana as romaji, as a learner would type them: katakana as hiragana, a
// small ゃ ゅ ょ or vowel with the kana before it (きゃ kya, ファ fa), っ as
// the next consonant twice, ん as nn, or n' before a vowel or y, ー as -.
const youon = { "ゃ": "ya", "ゅ": "yu", "ょ": "yo" };
const smallVowel = { "ぁ": "a", "ぃ": "i", "ぅ": "u", "ぇ": "e", "ぉ": "o" };
Object.assign(kana, { "ゔ": "vu", "ぁ": "xa", "ぃ": "xi", "ぅ": "xu", "ぇ": "xe", "ぉ": "xo", "ゃ": "xya", "ゅ": "xyu", "ょ": "xyo", "ゎ": "xwa", "っ": "xtu", "ー": "-", "ゐ": "wi", "ゑ": "we" });
const special = { "てぃ": "thi", "でぃ": "dhi", "とぅ": "twu", "どぅ": "dwu", "うぃ": "wi", "うぇ": "we", "うぉ": "who", "ちぇ": "che", "しぇ": "she", "じぇ": "je", "ふぁ": "fa", "ふぃ": "fi", "ふぇ": "fe", "ふぉ": "fo", "ゔぁ": "va", "ゔぃ": "vi", "ゔぇ": "ve", "ゔぉ": "vo", "つぁ": "tsa", "いぇ": "ye", "くぁ": "kwa" };
function romaji(text) {
  const h = [...text].map((c) => (c >= "\u30a1" && c <= "\u30f6" ? String.fromCharCode(c.charCodeAt(0) - 0x60) : c));
  const units = [];
  for (let i = 0; i < h.length; i++) {
    const pair = h[i] + (h[i + 1] || "");
    if (special[pair]) { units.push(special[pair]); i++; continue; }
    if (youon[h[i + 1]] && kana[h[i]] && h[i] !== "っ") {
      const base = kana[h[i]];
      const stem = base.startsWith("sh") || base.startsWith("ch") || base === "ji" ? base.slice(0, -1) : base.slice(0, -1) + "y";
      units.push(stem + youon[h[i + 1]].slice(1)); i++; continue;
    }
    if (smallVowel[h[i + 1]] && kana[h[i]]) { units.push(kana[h[i]].slice(0, -1) + smallVowel[h[i + 1]]); i++; continue; }
    units.push(h[i] === "っ" || h[i] === "ん" ? h[i] : kana[h[i]]);
  }
  let out = "";
  for (let i = 0; i < units.length; i++) {
    const u = units[i], next = units[i + 1] || "";
    if (u === "っ") out += /^[bcdfghjkmpqrstvwxyz]/.test(next) ? next[0] : "xtu";
    else if (u === "ん") out += /^[aiueoyn]/.test(next) ? "n'" : next === "" ? "nn" : "n";
    else if (u === undefined) throw new Error("no romaji in " + text);
    else out += u;
  }
  return out;
}

// KEYBOARD=de: keydowns as a German QWERTZ keyboard makes them, the place
// (code) and the character (key) apart: Z is where US has Y, - where US has /.
const german = process.env.KEYBOARD === "de";
const germanPlace = { y: "KeyZ", z: "KeyY", "-": "Slash" };

async function pressKey(page, k) {
  if (german && k.char !== undefined) {
    const code = germanPlace[k.char] || k.code;
    await page.evaluate(
      ([code, key]) => document.dispatchEvent(new KeyboardEvent("keydown", { code, key, bubbles: true })),
      [code, k.char],
    );
    return;
  }
  if (k.shift) { await page.keyboard.down("Shift"); await page.waitForTimeout(30); }
  await page.keyboard.press(k.code);
  if (k.shift) await page.keyboard.up("Shift");
}

async function press(page, ch) {
  const k = us[ch];
  if (!k) throw new Error("no key for " + ch);
  await pressKey(page, k);
}

async function run(browserType, name, port) {
  const browser = await browserType.launch();
  try {
  // VIEWPORT=1600x800: the window's size, to see the board at other shapes
  const [vw, vh] = (process.env.VIEWPORT || "1100x900").split("x").map(Number);
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForSelector(".menu");
  await page.screenshot({ path: `${out}/${name}-menu.png` });
  // the menu from the keyboard: the language's number (its first course;
  // the courses given are each their language's first), ↓ once for each
  // lesson, through the units, then Enter
  await page.keyboard.press(`Digit${courseIndex + 1}`);
  // the same number again is the language's next course
  if (tones) await page.keyboard.press(`Digit${courseIndex + 1}`);
  // NEXT=n: the language's number n times more, for its (n+1)th course
  for (let i = 0; i < Number(process.env.NEXT || 0); i++) await page.keyboard.press(`Digit${courseIndex + 1}`);
  // a course made from a word book shows its lessons once the book has come
  await page.waitForTimeout(200);
  await page.waitForFunction(() => !document.querySelector(".book-status") && document.querySelector(".lesson.selected"), null, { timeout: 15000 });
  for (let i = 0; i < lessonIndex; i++) await page.keyboard.press("ArrowDown");
  const chosen = await page.locator(".lesson.selected").innerText();
  await page.keyboard.press("Enter");
  try {
    await page.waitForSelector(".arena", { timeout: 10000 });
  } catch (e) {
    await page.screenshot({ path: `${out}/${name}-stuck.png` });
    throw e;
  }
  const title = await page.locator(".lesson-title").innerText();
  console.log(`${name}: chose "${chosen}" from the keyboard, playing "${title}"`);
  let typedWords = 0, shots = 0;
  const start = Date.now();
  let midShot = false, partShot = false;
  while (Date.now() - start < 120000) {
    if (await page.locator(".overlay").count()) break;
    const words = await page.locator(".enemy .word").allTextContents();
    if (words.length === 0) { await page.waitForTimeout(100); continue; }
    if (!midShot && words.length >= 2) {
      await page.screenshot({ path: `${out}/${name}-play.png` });
      midShot = true;
    }
    const word = words[0];
    const first = page.locator(".enemy").first().locator(".meaning");
    const meaning = (await first.count()) ? (await first.innerText()).trim() : "";
    const keys = keysFor(word, meaning);
    for (let i = 0; i < keys.length; i++) {
      await pressKey(page, keys[i]);
      await page.waitForTimeout(slow ? 140 : 0);
      if (slow && typedWords === 2 && i === keys.length - 2 && !partShot) {
        await page.screenshot({ path: `${out}/${name}-partway.png` });
        partShot = true;
      }
    }
    typedWords++;
    await page.waitForTimeout(150);
  }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${out}/${name}-results.png` });
  const overlay = (await page.locator(".overlay").count()) ? await page.locator(".overlay").innerText() : "(no overlay)";
  console.log(`${name}: typed ${typedWords} words; overlay: ${overlay.replace(/\n+/g, " | ")}`);
  // the results by their letters: N for the next lesson, then Escape to
  // pause it and M for the menu, which has the lesson played chosen
  if (overlay.includes("Next lesson")) {
    await page.keyboard.press("KeyN");
    await page.waitForTimeout(400);
    const next = await page.locator(".lesson-title").innerText();
    await page.keyboard.press("Escape");
    await page.waitForTimeout(200);
    await page.screenshot({ path: `${out}/${name}-paused.png` });
    const paused = await page.locator(".overlay").innerText();
    await page.keyboard.press("KeyM");
    await page.waitForTimeout(200);
    const selected = (await page.locator(".lesson.selected").count()) ? await page.locator(".lesson.selected").innerText() : "(no menu)";
    console.log(`${name}: N played "${next}"; Escape paused: ${paused.replace(/\n+/g, " | ")}; M went to the menu on "${selected}"`);
  }
  console.log(`${name}: errors: ${JSON.stringify(errors)}`);
  } finally {
    await browser.close();
  }
}

async function runClosing(browserType, name, port) {
  try {
    await run(browserType, name, port);
  } catch (e) {
    console.log(`${name}: FAILED ${e}`);
  }
}

server.listen(0, "127.0.0.1", async () => {
  const port = server.address().port;
  try {
    if (only !== "firefox") await runClosing(chromium, "chromium", port);
    if (only !== "chromium") await runClosing(firefox, "firefox", port);
  } catch (e) {
    console.log("FAILED", e);
  }
  server.close();
});
