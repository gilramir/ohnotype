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
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml" };

const server = http.createServer((req, res) => {
  const file = path.join(root, req.url === "/" ? "index.html" : decodeURIComponent(req.url));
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
Object.assign(us, { "'": { code: "Quote", shift: false }, "-": { code: "Minus", shift: false }, "?": { code: "Slash", shift: true }, "!": { code: "Digit1", shift: true }, ";": { code: "Semicolon", shift: false }, ",": { code: "Comma", shift: false }, ".": { code: "Period", shift: false }, "/": { code: "Slash", shift: false } });

// 두벌식: jamo -> key
const ko = {};
const rows = { "ㅂQ":0,"ㅈW":0,"ㄷE":0,"ㄱR":0,"ㅅT":0,"ㅛY":0,"ㅕU":0,"ㅑI":0,"ㅐO":0,"ㅔP":0,"ㅁA":0,"ㄴS":0,"ㅇD":0,"ㄹF":0,"ㅎG":0,"ㅗH":0,"ㅓJ":0,"ㅏK":0,"ㅣL":0,"ㅋZ":0,"ㅌX":0,"ㅊC":0,"ㅍV":0,"ㅠB":0,"ㅜN":0,"ㅡM":0 };
Object.keys(rows).forEach((p) => (ko[p[0]] = { code: "Key" + p[1], shift: false }));
Object.assign(ko, { "ㅃ": { code: "KeyQ", shift: true }, "ㅉ": { code: "KeyW", shift: true }, "ㄸ": { code: "KeyE", shift: true }, "ㄲ": { code: "KeyR", shift: true }, "ㅆ": { code: "KeyT", shift: true }, "ㅒ": { code: "KeyO", shift: true }, "ㅖ": { code: "KeyP", shift: true } });
const L = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ", V = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ", T = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ";
const split = { "ㅘ":"ㅗㅏ","ㅙ":"ㅗㅐ","ㅚ":"ㅗㅣ","ㅝ":"ㅜㅓ","ㅞ":"ㅜㅔ","ㅟ":"ㅜㅣ","ㅢ":"ㅡㅣ","ㄳ":"ㄱㅅ","ㄵ":"ㄴㅈ","ㄶ":"ㄴㅎ","ㄺ":"ㄹㄱ","ㄻ":"ㄹㅁ","ㄼ":"ㄹㅂ","ㄽ":"ㄹㅅ","ㄾ":"ㄹㅌ","ㄿ":"ㄹㅍ","ㅀ":"ㄹㅎ","ㅄ":"ㅂㅅ" };
function keysFor(word) {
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
const kana = { "あ":"a","い":"i","う":"u","え":"e","お":"o","か":"ka","き":"ki","く":"ku","け":"ke","こ":"ko" };

async function pressKey(page, k) {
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
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.waitForSelector(".menu");
  await page.screenshot({ path: `${out}/${name}-menu.png` });
  await page.locator(".course").nth(courseIndex).click();
  await page.locator(".lesson").nth(lessonIndex).click();
  await page.waitForSelector(".arena");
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
    const keys = keysFor(word);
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
  console.log(`${name}: errors: ${JSON.stringify(errors)}`);
  await browser.close();
}

server.listen(0, "127.0.0.1", async () => {
  const port = server.address().port;
  try {
    if (only !== "firefox") await run(chromium, "chromium", port);
    if (only !== "chromium") await run(firefox, "firefox", port);
  } catch (e) {
    console.log("FAILED", e);
  }
  server.close();
});
