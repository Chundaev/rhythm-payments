import { validLogo } from "./logos.js";
export const cats = [
  "Развлечения",
  "Сервисы",
  "Дом и связь",
  "Работа",
  "Здоровье",
  "Другое",
];
export const currencies = [
  "RUB",
  "USD",
  "EUR",
  "KZT",
  "AED",
  "GBP",
  "TRY",
  "BYN",
  "GEL",
  "AMD",
  "KGS",
  "UZS",
  "UAH",
];
export const pad = (n) => String(n).padStart(2, "0");
export const iso = (d) => d.toISOString().slice(0, 10);
export const date = (s) => new Date(s + "T00:00:00Z");
export const addDays = (s, n) => iso(new Date(+date(s) + 86400000 * n));
export function addMonths(s, n) {
  const d = date(s),
    day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + n, 1);
  const last = new Date(
    Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0),
  ).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return iso(d);
}
export const month = (s) => s.slice(0, 7) + "-01";
export const last = (s) => addDays(addMonths(month(s), 1), -1);
export function cents(raw) {
  const s = String(raw).trim().replace(",", ".");
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(s)) return 0;
  return Math.round(Number(s) * 100);
}
export function* dates(s, from, to) {
  if (s.end && s.end < to) to = s.end;
  if (s.start > to || from > to) return;
  let n = 0;
  if (from > s.start) {
    if (s.unit === "once") return;
    const a = date(s.start),
      b = date(from);
    const distance =
      s.unit === "day"
        ? (b - a) / 86400000
        : (b.getUTCFullYear() - a.getUTCFullYear()) * 12 +
          b.getUTCMonth() -
          a.getUTCMonth();
    n = Math.floor(distance / s.step);
  }
  for (; ; n++) {
    const d =
      s.unit === "once"
        ? s.start
        : (s.unit === "day" ? addDays : addMonths)(s.start, s.step * n);
    if (d > to) return;
    if (d >= from) yield d;
    if (s.unit === "once") return;
  }
}
export function occurrence(s, d) {
  const entry = s.log[d];
  return {
    s,
    d,
    status: entry?.status || "due",
    amount: entry?.amount ?? s.amount,
  };
}
export function events(list, from, to) {
  return list
    .flatMap((s) => Array.from(dates(s, from, to), (d) => occurrence(s, d)))
    .sort((a, b) => a.d.localeCompare(b.d));
}
export function totals(rows) {
  let paid = 0,
    due = 0;
  for (const e of rows) {
    if (e.status === "paid") paid += e.amount;
    if (e.status === "due") due += e.amount;
  }
  return { paid, due, total: paid + due };
}
export function next(s, from) {
  for (const d of dates(s, from, "2199-12-31")) if (!s.log[d]) return d;
}
export function validDate(d) {
  return (
    typeof d === "string" &&
    /^(19|20|21)\d\d-\d\d-\d\d$/.test(d) &&
    Number.isFinite(+date(d)) &&
    iso(date(d)) === d
  );
}
const validAmount = (a) => Number.isSafeInteger(a) && a > 0 && a < 1e10;
const str = (s, max) => typeof s === "string" && s.length <= max;
export function validate(data, lang = "ru") {
  if (
    data?.version !== 1 ||
    !Array.isArray(data.list) ||
    data.list.length > 1000
  )
    throw Error(
      lang === "en"
        ? "Invalid format or more than 1,000 entries"
        : "Неверный формат или больше 1000 записей",
    );
  const ids = new Set();
  for (const s of data.list) {
    if (
      !str(s.id, 64) ||
      !/^[-\w]+$/.test(s.id) ||
      ids.has(s.id) ||
      !validLogo(s.logo) ||
      !str(s.name, 80) ||
      !s.name.trim() ||
      !str(s.account, 50) ||
      !str(s.note, 400) ||
      !validAmount(s.amount) ||
      !currencies.includes(s.currency) ||
      !cats.includes(s.cat) ||
      !validDate(s.start) ||
      !(s.end === "" || (validDate(s.end) && s.end >= s.start)) ||
      !["day", "month", "once"].includes(s.unit) ||
      !Number.isInteger(s.step) ||
      s.step < 1 ||
      s.step > 365 ||
      typeof s.trial !== "boolean" ||
      ![0, 1, 2, 3, 7, 14, 30].includes(s.remind) ||
      !s.log ||
      typeof s.log !== "object" ||
      Array.isArray(s.log)
    )
      throw Error(
        lang === "en"
          ? "Check payment details and dates"
          : "Проверьте поля и даты платежа",
      );
    ids.add(s.id);
    for (const [d, e] of Object.entries(s.log)) {
      if (
        !validDate(d) ||
        dates(s, d, d).next().done ||
        !["skip", "paid"].includes(e.status) ||
        !validAmount(e.amount)
      )
        throw Error(
          lang === "en"
            ? "Check payment history"
            : "Проверьте историю платежей",
        );
    }
  }
  return data.list;
}
export function calendarFile(rows, lang = "ru") {
  const clean = (s) =>
    s
      .replace(/\\/g, "\\\\")
      .replace(/[\r\n]/g, " ")
      .replace(/[,;]/g, "\\$&");
  const day = (d) => d.replaceAll("-", "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Rhythm//Payments//RU",
  ];
  for (const { s, d, amount, status } of rows) {
    if (status !== "due") continue;
    const title = clean(
      (s.trial && s.start === d
        ? lang === "en"
          ? "Trial ends · "
          : "Конец пробного периода · "
        : "") +
        s.name +
        " — " +
        amount / 100 +
        " " +
        s.currency,
    );
    lines.push(
      "BEGIN:VEVENT",
      "UID:" + s.id + "-" + day(d) + "@rhythm.local",
      "DTSTAMP:" +
        new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) +
        "Z",
      "DTSTART;VALUE=DATE:" + day(d),
      "SUMMARY:" + title,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      "DESCRIPTION:" + title,
      "TRIGGER;VALUE=DATE-TIME:" + day(addDays(d, -s.remind)) + "T060000Z",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR", "");
  return lines
    .map((line) => {
      let result = "",
        len = 0;
      for (const c of line) {
        const bytes = new TextEncoder().encode(c).length;
        if (len + bytes > 75) {
          result += "\r\n ";
          len = 1;
        }
        result += c;
        len += bytes;
      }
      return result;
    })
    .join("\r\n");
}
