import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { strict as assert } from "node:assert";
import { pathToFileURL } from "node:url";

export function nextTags(tags, prefix) {
  const versions = tags
    .filter((tag) => tag.startsWith(prefix))
    .map((tag) => tag.slice(prefix.length))
    .filter((version) =>
      /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version),
    )
    .map((version) => version.split(".").map(Number))
    .sort(([x, y, z], [a, b, c]) => a - x || b - y || c - z);
  assert(versions.length, "No stable release found for " + prefix);
  const [major, minor, patch] = versions[0];
  return [
    `${prefix}${major}.${minor}.${patch + 1}`,
    `${prefix}${major}.${minor + 1}.0`,
    `${prefix}${major + 1}.0.0`,
  ];
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [kind, tag] = process.argv.slice(2);
  assert(["app", "skill"].includes(kind), "Choose app or skill");
  const prefix = kind === "app" ? "v" : "skill-v";
  const read = (file) => JSON.parse(readFileSync(file, "utf8"));
  const version = read(
    kind === "app" ? "package.json" : "plugins/rhythm/plugin.json",
  ).version;
  assert.equal(
    tag,
    prefix + version,
    "Tag must match the package being released",
  );
  if (kind === "app") {
    const lock = read("package-lock.json");
    assert.equal(lock.version, version);
    assert.equal(lock.packages[""].version, version);
    for (const file of ["dist/index.html", "dist/Rhythm.html"]) {
      assert(
        readFileSync(file, "utf8").includes(
          `name="application-version" content="${version}"`,
        ),
        "Rebuild " + file,
      );
    }
  }
  const refs = execFileSync(
    "git",
    ["ls-remote", "--tags", "--refs", "origin"],
    { encoding: "utf8" },
  );
  const allowed = nextTags(
    refs
      .trim()
      .split("\n")
      .map((line) => line.split("refs/tags/")[1])
      .filter(Boolean),
    prefix,
  );
  assert(allowed.includes(tag), "Expected one of " + allowed.join(", "));
  console.log("Verified " + tag);
}
