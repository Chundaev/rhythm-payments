import { brands } from "./logos.js";
import { build } from "esbuild";
import {
  mkdirSync,
  readFileSync as read,
  writeFileSync as write,
  copyFileSync,
} from "node:fs";
import { createHash } from "node:crypto";
const { version } = JSON.parse(read("package.json", "utf8"));
mkdirSync("dist", { recursive: true });
const js = (
  await build({
    entryPoints: ["app.js"],
    define: {
      LOCAL_LOGOS: JSON.stringify(
        Object.fromEntries(
          brands.map(([id]) => [
            id,
            "data:image/png;base64," +
              read("logos/" + id + ".png").toString("base64"),
          ]),
        ),
      ),
    },
    bundle: true,
    minify: true,
    write: false,
    format: "iife",
  })
).outputFiles[0].text;
const font = ["latin", "cyrillic"]
  .map(
    (key) =>
      "@font-face{font-family:Manrope;font-weight:200 800;src:url(data:font/woff2;base64," +
      read(
        "node_modules/@fontsource-variable/manrope/files/manrope-" +
          key +
          "-wght-normal.woff2",
      ).toString("base64") +
      ') format("woff2");unicode-range:' +
      (key === "latin"
        ? "U+0000-024F,U+2000-206F,U+20AC"
        : "U+0400-052F,U+20BD") +
      "}",
  )
  .join("");
const html = `<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8"><meta name="application-version" content="${version}"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#f3f4fa"><meta name="description" content="Бесплатное приложение для учёта подписок и регулярных платежей без регистрации. Free subscription and bill tracker. No account required."><title>Ритм — мои подписки</title><link rel="icon" href="data:image/svg+xml,${encodeURIComponent(read("icon.svg", "utf8"))}"><link rel="manifest" href="manifest.webmanifest"><style>${font}${read("style.css")}</style></head><body><header></header><main></main><dialog></dialog><div id="toast" role="status"></div><script>${js}</script></body></html>`;
const notices =
  read("LICENSE", "utf8") + "\n" + read("THIRD-PARTY.txt", "utf8");
const withLicense = html.replace(
  "</body>",
  () =>
    '<template id="licenses">' +
    notices.replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
    "</template></body>",
);
write("dist/index.html", withLicense);
write(
  "dist/Rhythm.html",
  withLicense.replace('<link rel="manifest" href="manifest.webmanifest">', ""),
);
const manifest = JSON.parse(read("manifest.webmanifest", "utf8"));
const enManifest = {
  ...manifest,
  name: "Rhythm — My Subscriptions",
  short_name: "Rhythm",
  lang: "en",
};
write("dist/manifest.en.webmanifest", JSON.stringify(enManifest));
const files = ["manifest.webmanifest", "small.png", "icon.png"];
for (const f of files) copyFileSync(f, "dist/" + f);
files.push("manifest.en.webmanifest");
const key =
  "rhythm-" +
  createHash("sha256")
    .update(withLicense)
    .update(JSON.stringify(manifest))
    .update(JSON.stringify(enManifest))
    .digest("hex")
    .slice(0, 12);
write(
  "dist/sw.js",
  `const key='${key}';
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(['./','index.html',...${JSON.stringify(files)}])).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('rhythm-')&&k!==key).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))
self.onfetch=e=>{const path=new URL(e.request.url).pathname;if(e.request.method!=='GET'||path.startsWith('/api/')||path.startsWith('/auth/'))return;e.respondWith(caches.open(key).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)))}`,
);
