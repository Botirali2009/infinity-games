// Build oxirida ishlaydi: offline rejim uchun fayllar ro'yxati.
// Natija: .next/static/offline/<BUILD_ID>.json — service worker shu ro'yxat bo'yicha keshlaydi.
//   shell: sayt qobig'i (barcha JS/CSS chunklar, muqovalar, ikonlar, asosiy sahifalar)
//   games: har bir o'yinning fayllari, sahifalari, hajmi va har faylning xeshi (yangilanishni aniqlash uchun)
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const root = process.cwd();
const next = join(root, process.env.NEXT_DIST_DIR || ".next");
const pub = join(root, "public");
const buildId = readFileSync(join(next, "BUILD_ID"), "utf8").trim();

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });

// Brauzer so'rovidagi URL bilan bir xil bo'lishi uchun faqat %, # va ? ni kodlaymiz.
const esc = (p) => p.split(sep).join("/").replace(/%/g, "%25").replace(/#/g, "%23").replace(/\?/g, "%3F");
// Next.js dinamik route chunklarida [id] brauzerga %5Bid%5D shaklida beriladi.
const staticUrl = (file) => "/_next/static/" + esc(relative(join(next, "static"), file)).replace(/\[/g, "%5B").replace(/\]/g, "%5D");
const pubUrl = (file) => "/" + esc(relative(pub, file));
const hash = (file) => createHash("sha1").update(readFileSync(file)).digest("hex").slice(0, 12);
const skip = (f) => /\.(md|map)$/i.test(f) || /(^|[\\/])\.[^\\/]+$/.test(f);

// 1) Qobiq
const staticFiles = walk(join(next, "static")).filter((f) => !skip(f) && !f.includes(`${sep}offline${sep}`));
const shellFiles = [
  ...staticFiles.map(staticUrl),
  ...(existsSync(join(pub, "covers")) ? walk(join(pub, "covers")).filter((f) => !skip(f)).map(pubUrl) : []),
  ...(existsSync(join(pub, "icons")) ? walk(join(pub, "icons")).filter((f) => !skip(f)).map(pubUrl) : []),
  ...(existsSync(join(pub, "brand")) ? walk(join(pub, "brand")).filter((f) => !skip(f)).map(pubUrl) : []),
  "/manifest.webmanifest",
];
const shellPages = ["/", "/offline", "/discover", "/my-games"];

// 2) O'yinlar: public/arcade/<id> va Infinity Party (public/party)
const games = {};
const addGame = (id, dir, pages, extraFiles = []) => {
  const files = {};
  let bytes = 0;
  for (const f of [...walk(dir).filter((x) => !skip(x)), ...extraFiles]) {
    files[pubUrl(f)] = hash(f);
    bytes += statSync(f).size;
  }
  games[id] = { files, bytes, pages };
};
const arcade = join(pub, "arcade");
for (const e of readdirSync(arcade, { withFileTypes: true })) if (e.isDirectory()) addGame(e.name, join(arcade, e.name), [`/play/${e.name}`, `/games/${e.name}`]);
if (existsSync(join(pub, "party"))) addGame("infinity-party", join(pub, "party"), ["/games/infinity-party", "/games/infinity-party/lan"], ["rubik-latin.woff2", "rubik-latin-italic.woff2"].map((file) => join(pub, "fonts", file)));

const out = join(next, "static", "offline");
mkdirSync(out, { recursive: true });
const manifest = { version: buildId, shell: { files: shellFiles, pages: shellPages }, games };
writeFileSync(join(out, `${buildId}.json`), JSON.stringify(manifest));
const mb = (n) => (n / 1048576).toFixed(1);
console.log(`offline manifest ${buildId}: qobiq ${shellFiles.length} fayl, ${Object.keys(games).length} o'yin (${mb(Object.values(games).reduce((a, g) => a + g.bytes, 0))} MB)`);
