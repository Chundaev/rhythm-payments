import test from "node:test";
import assert from "node:assert/strict";
import {
  dates,
  events,
  totals,
  cents,
  validate,
  calendarFile,
  next,
} from "./engine.js";
const s = {
  id: "a",
  name: "Кино",
  start: "2027-01-31",
  step: 1,
  unit: "month",
  amount: 50000,
  cat: "Сервисы",
  currency: "RUB",
  remind: 3,
  note: "",
  account: "",
  trial: true,
  end: "",
  log: {},
};
const range = (change = {}, from = "2027-01-01", to = "2027-03-31") => [
  ...dates({ ...s, ...change }, from, to),
];
test("31st returns after February", () =>
  assert.deepEqual(range(), ["2027-01-31", "2027-02-28", "2027-03-31"]));
test("leap year", () =>
  assert.deepEqual(
    range({ start: "2024-02-29", step: 12 }, "2027-01-01", "2028-03-31"),
    ["2027-02-28", "2028-02-29"],
  ));
test("once only", () =>
  assert.deepEqual(range({ unit: "once" }), ["2027-01-31"]));
test("no repeat after one-off", () =>
  assert.equal(next({ ...s, unit: "once" }, "2027-02-01"), undefined));
test("4 weeks differ from months", () =>
  assert.deepEqual(range({ unit: "day", step: 28 }), [
    "2027-01-31",
    "2027-02-28",
    "2027-03-28",
  ]));
test("inclusive end", () =>
  assert.deepEqual(range({ end: "2027-02-28" }), ["2027-01-31", "2027-02-28"]));
test("only whole charges, including month end", () =>
  assert.equal(
    totals(events([{ ...s, unit: "day", step: 2 }], "2027-01-01", "2027-01-31"))
      .total,
    50000,
  ));
test("quarterly", () => assert.deepEqual(range({ step: 3 }), ["2027-01-31"]));
test("fractional money", () => {
  assert.equal(cents("10,09"), 1009);
  for (const v of ["-2", "0.005", "Infinity", "1e2"]) assert.equal(cents(v), 0);
});
const tracked = {
  ...s,
  amount: 65000,
  log: {
    "2027-01-31": { status: "paid", amount: 49999 },
    "2027-02-28": { status: "skip", amount: 50000 },
  },
};
test("paid amount preserved, skip excluded", () =>
  assert.deepEqual(totals(events([tracked], "2027-01-01", "2027-03-31")), {
    total: 114999,
    paid: 49999,
    due: 65000,
  }));
test("first outstanding charge", () =>
  assert.equal(next(tracked, "2027-01-01"), "2027-03-31"));
test("backup validation", () => {
  assert.deepEqual(validate({ version: 1, list: [tracked] }), [tracked]);
  for (const change of [
    { step: 0 },
    { amount: -1 },
    { start: "2027-02-29" },
    { log: { "2027-01-30": { status: "skip", amount: 1 } } },
    { id: 'a"' },
  ])
    assert.throws(() => validate({ version: 1, list: [{ ...s, ...change }] }));
});
test("ICS exports only unpaid, with advance alarm", () => {
  const file = calendarFile(events([tracked], "2027-01-01", "2027-03-31"));
  assert.equal(file.match(/BEGIN:VEVENT/g).length, 1);
  assert.match(file, /20270328T060000Z/);
  assert.match(file, /DATE:20270331/);
});
test("an English UI accepts Russian v1 category IDs without modifying the backup", () => {
  const data = {
    version: 1,
    list: [{ ...s, name: "Личный счёт", account: "Дом" }],
  };
  const snapshot = JSON.stringify(data);
  assert.equal(validate(data, "en")[0].cat, "Сервисы");
  assert.equal(JSON.stringify(data), snapshot);
  assert.throws(
    () => validate({ version: 1, list: [{ ...s, start: "2027-02-29" }] }, "en"),
    /Check payment/,
  );
});
test("trial alerts use the requested language and retain user text", () => {
  const rows = events([{ ...s, name: "Личный счёт" }], s.start, s.start);
  const file = calendarFile(rows, "en");
  assert.match(file, /SUMMARY:Trial ends · Личный счёт/);
  assert.match(
    calendarFile(rows),
    /SUMMARY:Конец пробного периода · Личный счёт/,
  );
  assert.doesNotMatch(file, /Конец пробного периода/);
});
import { brands, choices, findLogos, matchLogo } from "./logos.js";
import { readFileSync } from "node:fs";
test("logo keys are stable and each catalog brand has a local PNG", () => {
  assert.equal(new Set(choices.map(([id]) => id)).size, choices.length);
  for (const [id] of brands)
    assert.equal(
      readFileSync(new URL("./logos/" + id + ".png", import.meta.url))
        .subarray(1, 4)
        .toString(),
      "PNG",
    );
});
test("logo search and detection match aliases and the most specific name", () => {
  for (const [name, id] of [
    ["Яндекс Плюс", "yandex-plus"],
    ["Тинькофф", "t-bank"],
    ["VK Видео", "vk-video"],
    ["Кион музыка", "kion_music"],
    ["ChatGPT Plus", "chatgpt"],
    ["интернет", "wifi"],
    ["Netflix Premium", "netflix"],
    ["iCloud+", "icloud"],
    ["Аренда офиса", "home"],
    ["VK", "vk"],
    ["Apple TV", "apple"],
    ["Yandex Music", "yandex-music"],
    ["unknown", ""],
  ]) {
    assert.equal(matchLogo(name) || "", id, name);
  }
  assert.equal(findLogos("т банк")[0][0], "t-bank");
  assert.equal(findLogos(" Яндекс   Диск ")[0][0], "yandex-disk");
});
test("backups accept manual choices, initials or v1 defaults but reject untrusted logo data", () => {
  for (const logo of ["yandex-plus", "initial", undefined])
    assert.equal(
      validate({ version: 1, list: [{ ...s, logo }] })[0].logo,
      logo,
    );
  for (const logo of [
    "https://example.com/image.svg",
    "<svg>",
    {},
    null,
    "__proto__",
  ])
    assert.throws(() => validate({ version: 1, list: [{ ...s, logo }] }));
});
