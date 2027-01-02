import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { validate, events, totals, cats, currencies } from "./engine.js";
import { choices } from "./logos.js";

const scripts = resolve("plugins/rhythm/skills/rhythm-payments/scripts");
const read = (file) => JSON.parse(readFileSync(file, "utf8"));
function session() {
  const cwd = mkdtempSync(join(tmpdir(), "rhythm-skill-"));
  function run(args, success = true) {
    const r = spawnSync("python3", [join(scripts, "rhythm.py"), ...args], {
      cwd,
      encoding: "utf8",
    });
    if (!success) {
      assert.notEqual(r.status, 0);
      return;
    }
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout);
  }
  function save(name, data) {
    writeFileSync(join(cwd, name), JSON.stringify(data));
  }
  function edit(actions, out = "plan.json", src, success = true) {
    save("changes.json", actions);
    return run(
      [
        ...(src ? ["--input", src] : ["--new"]),
        "--actions",
        "changes.json",
        "--output",
        out,
      ],
      success,
    );
  }
  return { run, edit, save, read: (name) => read(join(cwd, name)) };
}
const internet = {
  action: "add",
  name: "Интернет",
  currency: "RUB",
  amount: "850",
  start: "2027-01-31",
  unit: "month",
  cat: "Дом и связь",
};
test("skill reference values match web app choices", () => {
  assert.deepEqual(read(join(scripts, "values.json")), {
    cats,
    currencies,
    logos: ["initial", ...choices.map((x) => x[0])],
  });
});
test("skill creates a valid web backup and preserves existing entries, notes and logos", () => {
  const h = session();
  h.edit([internet]);
  const old = h.read("plan.json");
  const [s] = validate(old);
  s.logo = "t-bank";
  s.note = "private note";
  h.save("source.json", old);
  const id = s.id;
  h.edit(
    [
      { action: "paid", date: "2027-01-31", amount: "830,50", id },
      { action: "skip", date: "2027-02-28", id },
      { action: "end", id, end: "2027-03-31" },
    ],
    "next.json",
    "source.json",
  );
  assert.deepEqual(h.read("source.json"), old);
  const [item] = validate(h.read("next.json"));
  assert.equal(item.logo, "t-bank");
  assert.equal(item.note, "private note");
  assert.equal(item.log["2027-01-31"].amount, 83050);
  const report = h.run([
    "--input",
    "next.json",
    "--from",
    "2027-01-01",
    "--to",
    "2027-04-30",
    "--as-of",
    "2027-04-02",
  ]);
  assert.equal(JSON.stringify(report).includes("private note"), false);
  assert.deepEqual(report.totals.RUB, {
    paid: "830.50",
    remaining: "850.00",
    overdue: "850.00",
    total: "1680.50",
  });
  h.edit(
    [{ action: "undo", id, date: "2027-02-28" }],
    "undone.json",
    "next.json",
  );
  assert.equal(validate(h.read("undone.json"))[0].log["2027-02-28"], undefined);
});
test("skill and web engine agree across leap day, one-off, 4-week, quarterly, annual and monthly payments", () => {
  const h = session();
  h.edit([
    internet,
    ...[
      ["month", 12],
      ["day", 28],
      ["month", 3],
      ["once", 1],
      ["day", 7],
    ].map(([unit, step], i) => ({
      ...internet,
      unit,
      step,
      amount: "9.99",
      currency: "USD",
      start: "2024-02-29",
      name: "Test " + i,
    })),
  ]);
  const list = validate(h.read("plan.json"));
  for (const [a, b] of [
    ["2027-01-01", "2027-12-31"],
    ["2028-02-01", "2028-03-31"],
    ["2024-02-29", "2024-02-29"],
  ]) {
    const r = h.run([
      "--input",
      "plan.json",
      "--from",
      a,
      "--to",
      b,
      "--as-of",
      a,
    ]);
    const rows = events(list, a, b);
    assert.deepEqual(
      r.charges.map((e) => [e.date, e.id]),
      rows.map((e) => [e.d, e.s.id]),
    );
    for (const c of Object.keys(r.totals))
      assert.equal(
        r.totals[c].total,
        (totals(rows.filter((x) => x.s.currency === c)).total / 100).toFixed(2),
      );
  }
});
test("skill refuses ambiguous duplicates, invalid schedules, overwrites and invalid marks", () => {
  const h = session();
  h.edit([internet]);
  const [s] = h.run(["--input", "plan.json", "--list"]);
  for (const action of [
    internet,
    { ...internet, step: 0, name: "other" },
    { action: "paid", id: s.id, date: "2027-02-27" },
  ])
    h.edit([action], "invalid.json", "plan.json", false);
  h.edit([{ ...internet, name: "replacement" }], "plan.json", null, false);
  assert.equal(h.read("plan.json").list[0].id, s.id);
  assert.throws(() => h.read("invalid.json"));
});
