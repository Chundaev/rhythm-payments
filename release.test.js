import test from "node:test";
import assert from "node:assert/strict";
import { nextTags } from "./scripts/release-check.js";

test("app and skill releases advance independently and ignore previews", () => {
  const tags = [
    "v1.2.0",
    "v1.0.0",
    "v1.1.0",
    "skill-v1.0.0",
    "skill-v1.1.0",
    "v2.0.0-beta.1",
  ];
  assert.deepEqual(nextTags(tags, "v"), ["v1.2.1", "v1.3.0", "v2.0.0"]);
  assert.deepEqual(nextTags(tags, "skill-v"), [
    "skill-v1.1.1",
    "skill-v1.2.0",
    "skill-v2.0.0",
  ]);
});
test("version ordering is numeric and the check fails closed without a baseline", () => {
  assert.deepEqual(nextTags(["v1.9.9", "v1.10.1"], "v"), [
    "v1.10.2",
    "v1.11.0",
    "v2.0.0",
  ]);
  assert.throws(() => nextTags(["skill-v1.1.0"], "v"));
});
