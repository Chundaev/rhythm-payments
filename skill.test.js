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
test("screenshot draft checks near-matches and validates schedules without saving", () => {
  const h = session();
  h.edit([internet]);
  const original = h.read("plan.json");
  h.save("draft.json", [
    { ...internet, name: "ИНТЕР-нет", trial: true },
    { ...internet, name: "Кино", unit: "day", step: 28 },
  ]);
  const args = [
    "--input",
    "plan.json",
    "--preview",
    "--actions",
    "draft.json",
    "--as-of",
    "2027-03-01",
  ];
  const { saved, drafts } = h.run(args);
  assert.equal(saved, false);
  assert.deepEqual(drafts[0].checkMatches, ["Интернет"]);
  assert.equal(drafts[0].nextDue, "2027-03-31");
  assert.equal(drafts[1].nextDue, "2027-03-28");
  h.save("draft.json", [{ ...internet, start: "2027-02-29" }]);
  h.run(args, false);
  h.run([...args, "--output", "draft-out.json"], false);
  assert.deepEqual(h.read("plan.json"), original);
});
test("payday is exclusive and audit preserves commitments and real 28-day cadence", () => {
  const h = session();
  h.edit([
    { ...internet, start: "2027-01-15" },
    {
      ...internet,
      name: "Кино",
      unit: "day",
      step: 28,
      amount: "399",
      start: "2027-01-05",
      trial: true,
    },
    {
      ...internet,
      name: "Mail",
      start: "2027-01-12",
      amount: "4.50",
      currency: "USD",
      unit: "once",
    },
  ]);
  const plan = h.read("plan.json");
  const [a, b] = plan.list;
  h.save("what.json", {
    keep: [a.id],
    changes: [
      { id: b.id, currency: "RUB", amount: "199", effective: "2027-01-05" },
    ],
    add: [
      {
        ...internet,
        name: "Фото",
        amount: "90",
        start: "2027-01-10",
        unit: "once",
      },
    ],
  });
  const result = h.run([
    "--input",
    "plan.json",
    "--audit",
    "--as-of",
    "2027-01-01",
    "--payday",
    "2027-01-15",
    "--scenario",
    "what.json",
  ]);
  assert.equal(result.last, "2027-12-31");
  assert.equal(result.items[0].charges, 13);
  assert.equal(result.items[0].trialEnds, true);
  assert.deepEqual(result.totals.RUB, {
    baseline: "15387.00",
    reductions: "2600.00",
    additions: "90.00",
    projected: "12877.00",
    beforePayday: "399.00",
    projectedBeforePayday: "289.00",
  });
  assert.equal(result.totals.USD.projectedBeforePayday, "4.50");
  assert.deepEqual(result.reviewCategories["Дом и связь"], [a.id, b.id]);
  assert.deepEqual(h.read("plan.json"), plan);
});
test("savings exclude prior, already paid, skipped and ended charges", () => {
  const h = session();
  h.edit([{ ...internet, end: "2027-06-30" }]);
  const id = h.read("plan.json").list[0].id;
  h.edit(
    [
      { action: "paid", id, date: "2027-03-31", amount: "833" },
      { action: "skip", id, date: "2027-04-30" },
    ],
    "new.json",
    "plan.json",
  );
  const args = [
    "--input",
    "new.json",
    "--audit",
    "--as-of",
    "2027-02-01",
    "--scenario",
    "what.json",
  ];
  const cut = { id, effective: "2027-03-01", amount: "0", currency: "RUB" };
  h.save("what.json", { changes: [cut] });
  const r = h.run(args);
  assert.equal(r.items[0].affected, 2);
  assert.equal(r.totals.RUB.reductions, "1700.00");
  assert.equal(r.totals.RUB.projected, "850.00");
  for (const s of [
    { keep: [id], changes: [cut] },
    { changes: [cut, cut] },
    { changes: [{ ...cut, currency: "USD" }] },
    { changes: [{ ...cut, effective: "2027-01-01" }] },
    { add: [{ action: "skip", id, date: "2027-05-31" }] },
  ]) {
    h.save("what.json", s);
    h.run(args, false);
  }
});
test("vault recovers latest across processes and rejects stale or corrupt versions", () => {
  const h = session();
  h.save("add.json", [internet]);
  const vault = ["--vault", "."];
  const add = [...vault, "--actions", "add.json", "--revision", "0"];
  assert.equal(h.run(add).revision, 1);
  const old = h.read("rhythm-000001.json");
  const {
    result: [bill],
    revision,
  } = h.run([...vault, "--list"]);
  h.save("pay.json", [{ action: "paid", id: bill.id, date: bill.start }]);
  const pay = [
    ...vault,
    "--actions",
    "pay.json",
    "--revision",
    String(revision),
  ];
  assert.equal(h.run(pay).revision, 2);
  h.run(pay, false);
  h.run(add, false);
  assert.deepEqual(h.read("rhythm-000001.json"), old);
  assert.equal(
    validate(h.read("rhythm-000002.json"))[0].log[bill.start].status,
    "paid",
  );
  assert.equal(
    h.run([...vault, "--audit", "--as-of", "2027-01-01"]).result.items[0]
      .charges,
    11,
  );
  const sandbox = session();
  sandbox.save(".git", "gitdir: example");
  sandbox.save("add.json", [internet]);
  sandbox.run(add, false);
  h.save("rhythm-000003.json", {});
  h.run([...vault, "--list"], false);
});
test("annual forecast starting Feb 29 includes next Feb 28 and can cover 14 four-week bills", () => {
  const h = session();
  h.edit([{ ...internet, start: "2024-02-29", unit: "day", step: 28 }]);
  const r = h.run([
    "--input",
    "plan.json",
    "--audit",
    "--as-of",
    "2024-02-29",
    "--payday",
    "2024-02-29",
  ]);
  assert.equal(r.last, "2025-02-28");
  assert.equal(r.totals.RUB.beforePayday, "0.00");
  assert.equal(r.items[0].charges, 14);
});
test("published demo totals match the README and the web backup format", () => {
  const h = session();
  const plan = resolve(scripts, "../examples/plan.json");
  const scenario = resolve(scripts, "../examples/scenario.json");
  assert.equal(validate(read(plan)).length, 2);
  const r = h.run([
    "--input",
    plan,
    "--audit",
    "--as-of",
    "2027-01-01",
    "--payday",
    "2027-01-15",
    "--scenario",
    scenario,
  ]);
  assert.deepEqual(r.totals.RUB, {
    baseline: "15387.00",
    reductions: "2600.00",
    additions: "0.00",
    projected: "12787.00",
    beforePayday: "399.00",
    projectedBeforePayday: "199.00",
  });
});
