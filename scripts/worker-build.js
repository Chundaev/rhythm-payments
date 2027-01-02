import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
// Optionally keep the stable static app on / while testing the new build on /telegram.
const stableDir = process.argv[2];
const files = {};
for (const [type, names] of Object.entries({
  "text/html": ["index.html"],
  "text/javascript": ["sw.js"],
  "image/png": ["small.png", "icon.png"],
  "application/manifest+json": [
    "manifest.webmanifest",
    "manifest.en.webmanifest",
  ],
})) {
  for (const name of names)
    files["/" + name] = [
      type,
      readFileSync(
        (stableDir || "dist") + "/" + name,
        type === "image/png" ? "base64" : "utf8",
      ),
    ];
}
if (stableDir) {
  files["/telegram"] = ["text/html", readFileSync("dist/Rhythm.html", "utf8")];
}
mkdirSync("dist/.openai", { recursive: true });
writeFileSync("dist/.openai/hosting.json", JSON.stringify({ d1: "DB" }));
cpSync("drizzle", "dist/drizzle", { recursive: true });
await build({
  entryPoints: ["worker/index.js"],
  outfile: "dist/server/index.js",
  format: "esm",
  target: "es2022",
  bundle: true,
  minify: true,
  plugins: [
    {
      name: "pack-static-files",
      setup(build) {
        build.onResolve({ filter: /^\.\/assets\.js$/ }, () => ({
          path: "assets",
          namespace: "assets",
        }));
        build.onLoad({ filter: /.*/, namespace: "assets" }, () => ({
          contents: "export const files=" + JSON.stringify(files),
        }));
      },
    },
  ],
});
