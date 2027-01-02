import { accountPanel } from "./sync.js";
import { choices, matchLogo, findLogos } from "./logos.js";
import {
  cats,
  currencies,
  pad,
  iso,
  date,
  addDays,
  addMonths,
  month,
  last,
  cents,
  events,
  totals,
  next,
  validate,
  calendarFile,
  occurrence,
} from "./engine.js";
import {
  Smartphone,
  Zap,
  Car,
  Dumbbell,
  GraduationCap,
  HeartPulse,
  LayoutDashboard,
  CalendarDays,
  Layers,
  ChartPie,
  Settings,
  Bell,
  Plus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  LogIn,
  CircleUserRound,
  ArrowRight,
  Check,
  X,
  Wallet,
  MoreHorizontal,
  Clock,
  Cloud,
  Wifi,
  Home,
  Search,
  Download,
  Upload,
  Trash2,
  Pencil,
  CalendarPlus,
  ArrowUpRight,
  Pause,
  Play,
  CircleCheck,
  Activity,
  Undo2,
  Sun,
  Moon,
  CreditCard,
  AlertCircle,
} from "lucide";
import {
  siNetflix,
  siSpotify,
  siOpenai,
  siTelegram,
  siYoutube,
  siFigma,
  siApple,
  siNotion,
  siAdobe,
} from "simple-icons";
const $ = (q) => document.querySelector(q),
  dialog = $("dialog");
const icon = (name, size = 19) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${name
    .map(
      ([t, attrs]) =>
        "<" +
        t +
        " " +
        Object.entries(attrs)
          .map(([k, v]) => k + '="' + v + '"')
          .join(" ") +
        "/>",
    )
    .join("")}</svg>`;
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (a, t, cls = "", label = "") =>
  `<button type="button" class="${cls}" data-a="${a}" ${label ? 'aria-label="' + esc(label) + '" title="' + esc(label) + '"' : ""}>${t}</button>`;
const ib = (a, i, label, cls = "") => btn(a, icon(i), "ib " + cls, label);
const languageKey = "rhythm.language";
let lang = navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
try {
  const preferred = localStorage.getItem(languageKey);
  if (preferred === "en" || preferred === "ru") lang = preferred;
} catch {
  /* Running without storage still permits previewing the demo. */
}
const t = (ru, en) => (lang === "ru" ? ru : en);
// v1 backups store Russian category names. Translate only their display labels.
const englishCats = [
  "Entertainment",
  "Services",
  "Home & mobile",
  "Work",
  "Health",
  "Other",
];
const category = (name) => t(name, englishCats[cats.indexOf(name)] ?? name);
const fmt = (d, options) =>
  date(d).toLocaleDateString(t("ru-RU", "en-US"), {
    ...options,
    timeZone: "UTC",
  });
const short = (d) =>
  fmt(d, { day: "numeric", month: "short" }).replace(".", "");
const cap = (s) => s[0].toUpperCase() + s.slice(1);
const monthName = (m) => cap(fmt(m, { month: "long" })) + " " + m.slice(0, 4);
function local() {
  const d = new Date();
  return iso(new Date(+d - d.getTimezoneOffset() * 60000));
}
let today = local(),
  m = month(today),
  page = 0,
  filter = "all",
  query = "",
  currency = "RUB",
  selected = today,
  toastTimer;
const key = "rhythm.v1",
  themeKey = "rhythm.theme";
const colors = [
  "#7960f9",
  "#14bba3",
  "#ff9f3c",
  "#3689fa",
  "#f45280",
  "#8893ac",
];
const navigation = () => [
  t("Обзор", "Overview"),
  t("Подписки", "Subscriptions"),
  t("Календарь", "Calendar"),
  t("Аналитика", "Insights"),
];
const symbols = { RUB: "₽", EUR: "€", USD: "$", GBP: "£", KZT: "₸" };
const money = (a, c = currency) =>
  lang === "en"
    ? (a / 100).toLocaleString("en-US", {
        style: "currency",
        currency: c,
        minimumFractionDigits: a % 100 ? 2 : 0,
        maximumFractionDigits: 2,
      })
    : (a / 100).toLocaleString("ru-RU", {
        minimumFractionDigits: a % 100 ? 2 : 0,
      }) +
      " " +
      (symbols[c] || c);
const periods = () => ({
  month1: t("Ежемесячно", "Monthly"),
  month3: t("Ежеквартально", "Quarterly"),
  month6: t("Каждые полгода", "Every 6 months"),
  month12: t("Ежегодно", "Yearly"),
  day7: t("Еженедельно", "Weekly"),
  day14: t("Каждые 2 недели", "Every 2 weeks"),
  day28: t("Каждые 4 недели", "Every 4 weeks"),
  once1: t("Один раз", "Once"),
});
const cycle = (s) =>
  periods()[s.unit + s.step] ||
  t("Интервал ", "Interval ") +
    s.step +
    (s.unit === "day" ? t(" дн.", " days") : t(" мес.", " months"));
const uid = () =>
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
function sample() {
  const day = Number(today.slice(-2)),
    end = Number(last(m).slice(-2));
  const items = [
    ["Netflix", 899, 0],
    ["Spotify Premium", 349, 0],
    ["ChatGPT Plus", 1990, 1],
    ["Telegram Premium", 299, 1],
    [t("Домашний интернет", "Home internet"), 850, 2],
    ["YouTube Premium", 499, 0],
    ["Figma", 1290, 3],
    ["iCloud+", 199, 1],
    [t("Мобильная связь", "Mobile plan"), 650, 2],
    ["Adobe Creative Cloud", 2490, 3],
    ["Apple Music", 249, 0],
    ["Notion", 890, 3],
  ];
  return items.map(([name, value, c], i) => {
    const offset = [0, 1, 3, 5, 8, 11, 14, 17, 20, 23, 25, 27][i];
    const d = m.slice(0, 8) + pad(1 + ((day - 1 + offset) % end));
    const s = {
      name,
      id: uid(),
      start: d,
      end: "",
      amount: value * 100,
      currency: "RUB",
      cat: cats[c],
      unit: "month",
      step: 1,
      account:
        i % 2 ? t("Основная", "Main card") : t("Для подписок", "Subscriptions"),
      note: "",
      remind: 1,
      trial: false,
      log: {},
    };
    if (d < today || i >= 9) s.log[d] = { status: "paid", amount: s.amount };
    return s;
  });
}
let list = [],
  demo = false,
  stored = null;
function toast(t) {
  $("#toast").textContent = t;
  $("#toast").className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").className = ""), 4000);
}
function load() {
  try {
    document.body.classList.toggle(
      "dark",
      (localStorage.getItem(themeKey) ||
        (matchMedia("(prefers-color-scheme: dark)").matches
          ? "dark"
          : "light")) === "dark",
    );
    stored = localStorage.getItem(key);
    demo = stored === null;
    list = demo ? sample() : validate(JSON.parse(stored));
  } catch {
    toast(
      t(
        "Ошибка чтения данных. Проверьте доступ к хранилищу.",
        "Unable to read data. Check your browser storage permissions.",
      ),
    );
  }
}
function save(items, message) {
  try {
    const obj = { version: 1, list: items };
    validate(obj, lang);
    if (stored !== localStorage.getItem(key)) {
      dialog.close();
      load();
      render();
      toast(
        t(
          "Данные изменились в другой вкладке. Повторите действие.",
          "Data changed in another tab. Please try again.",
        ),
      );
      return;
    }
    if (!demo) {
      const json = JSON.stringify(obj);
      localStorage.setItem(key, json);
      stored = json;
    }
    list = items;
    dialog.close();
    render();
    toast(message + (demo ? t(" · деморежим", " · demo") : ""));
    return true;
  } catch (e) {
    const warning =
      e.name === "Error"
        ? e.message
        : t(
            "Не удалось сохранить. Проверьте место и доступ к хранилищу.",
            "Unable to save. Check storage permissions and free space.",
          );
    if (dialog.open && $(".error")) $(".error").textContent = warning;
    else {
      dialog.close();
      toast(warning);
    }
  }
}
function update(s, msg) {
  save(
    list.map((x) => (x.id === s.id ? s : x)),
    msg,
  );
}
const localLogos = LOCAL_LOGOS;
const marks = {
  netflix: [siNetflix, "#121215", "#e50914"],
  spotify: [siSpotify, "#1ed760", "#101813"],
  chatgpt: [siOpenai, "#10a37f"],
  telegram: [siTelegram, "#28a8e9"],
  youtube: [siYoutube, "#f00"],
  figma: [siFigma, "#202124"],
  icloud: [Cloud, "#519afa"],
  apple: [siApple, "#23232a"],
  notion: [siNotion, "white", "#171720"],
  adobe: [siAdobe, "#f13732"],
  wifi: [Wifi, "#5d7cf4"],
  home: [Home, "#9678ef"],
  phone: [Smartphone, "#4771cd"],
  power: [Zap, "#ce730e"],
  car: [Car, "#278299"],
  gym: [Dumbbell, "#d55371"],
  study: [GraduationCap, "#6b4bea"],
  health: [HeartPulse, "#de415d"],
  card: [CreditCard, "#345577"],
  cloud: [Cloud, "#498ac6"],
};
function logo(s) {
  const id = s.logo || matchLogo(s.name);
  const src = localLogos[id];
  if (src) return `<span class="logo raster"><img alt="" src="${src}"></span>`;
  const [mark, bg, fg = "white"] = marks[id] || [
    null,
    colors[cats.indexOf(s.cat)],
  ];
  return `<span class="logo" aria-hidden="true" style="background:${bg};color:${fg}">${mark?.path ? `<svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor"><path d="${mark.path}"/></svg>` : mark ? icon(mark, 22) : esc(Array.from(s.name.trim())[0]?.toUpperCase() || "?")}</span>`;
}

function attachLogoPicker(current) {
  const trigger = $("#pickLogo");
  const name = $("[name=name]"),
    category = $("[name=cat]"),
    value = $("[name=logo]");
  value.value = current || "";
  const view = () => ({
    name: name.value,
    cat: category.value,
    logo: value.value,
  });
  function preview() {
    trigger.innerHTML =
      (!name.value.trim() && !value.value
        ? '<span aria-hidden="true" class="logo defaultLogo">' +
          icon(Activity, 23) +
          "</span>"
        : logo(view())) +
      "<span>" +
      icon(Pencil, 12) +
      "</span>";
    const choice = choices.find(([id]) => id === value.value);
    const label = choice
      ? t(choice[1], choice[2])
      : value.value
        ? t("Первая буква", "Initial")
        : t("Автоматически", "Automatic");
    trigger.title = t("Выбрать логотип", "Choose logo") + " · " + label;
    trigger.setAttribute("aria-label", trigger.title);
  }
  name.addEventListener("input", preview);
  category.addEventListener("change", preview);
  preview();
  trigger.onclick = () => {
    const picker = document.createElement("dialog");
    picker.className = "logoPicker";
    picker.setAttribute("aria-labelledby", "logoTitle");
    const phrase = t("Найти логотип", "Search logos");
    picker.innerHTML = `<div class="title"><h2 id="logoTitle">${t("Логотип платежа", "Payment logo")}</h2><button class="ib" type="button" aria-label="${t("Закрыть", "Close")}" data-dismiss>${icon(X)}</button></div>
  <div class="logoSearch">${icon(Search)}<input type="search" aria-label="${phrase}" placeholder="${phrase}" autocomplete="off"></div>
  <div class="modes"></div><div class="logoList"></div>`;
    document.body.append(picker);
    const search = picker.querySelector("input"),
      results = picker.querySelector(".logoList");
    function option(id, label, extra = "") {
      return `<button type="button" aria-pressed="${value.value === id}" data-logo="${id}" class="logoChoice" title="${esc(label)}">${logo({ ...view(), logo: id })}<span>${esc(label)}</span>${extra}</button>`;
    }
    picker.querySelector(".modes").innerHTML =
      option("", t("Авто", "Auto")) +
      option("initial", t("Первая буква", "Initial"));
    function populate() {
      const items = findLogos(search.value);
      results.innerHTML =
        items.map(([id, ru, en]) => option(id, t(ru, en))).join("") ||
        `<p class="wide" role="status">${t("Ничего не найдено. Попробуйте другое название или выберите первую букву.", "No matches. Try another name or choose Initial.")}</p>`;
      results.scrollTop = 0;
    }
    search.oninput = populate;
    picker.onclick = (e) => {
      if (e.target.closest("[data-dismiss]")) return picker.close();
      const item = e.target.closest("[data-logo]");
      if (!item) return;
      value.value = item.dataset.logo;
      preview();
      picker.close();
    };
    picker.onclose = () => picker.remove();
    populate();
    picker.showModal();
  };
}
const dueLabel = (d) =>
  d === today
    ? t("Сегодня", "Today")
    : d === addDays(today, 1)
      ? t("Завтра", "Tomorrow")
      : short(d);
const trial = (e) => e.s.trial && e.s.start === e.d;
function row(e) {
  const { s, d, status, amount } = e;
  const badge =
    status === "paid"
      ? t("Оплачен", "Paid")
      : status === "skip"
        ? t("Пропущен", "Skipped")
        : d < today
          ? short(d) + t(" · долг", " · late")
          : dueLabel(d);
  return btn(
    "entry:" + s.id + ":" + d,
    `${logo(s)}<span class="grow"><b>${esc(s.name)}</b><small>${trial(e) ? t("Конец пробного периода", "Trial ends") : category(s.cat)}</small></span><span class="stamp ${status === "paid" ? "good" : status === "skip" ? "" : d < today ? "late" : d === today ? "now" : ""}">${badge}</span><b class="amount">${money(amount, s.currency)}</b>${icon(ChevronRight, 16)}`,
    "row",
  );
}
function empty(t) {
  return (
    '<div class="empty">' +
    icon(CalendarDays, 28) +
    "<span>" +
    t +
    "</span></div>"
  );
}
function picker() {
  return `<div class="picker" data-month="${m}">${ib("prev", ChevronLeft, t("Предыдущий месяц", "Previous month"))}${btn("today", monthName(m), "", t("К текущему месяцу", "Current month"))}${ib("next", ChevronRight, t("Следующий месяц", "Next month"))}</div>`;
}
function wave() {
  // Iridescent curves are decorative. Only the progress bar encodes paid amounts.
  return `<svg aria-hidden="true" class="wave" viewBox="0 0 500 260" preserveAspectRatio="none">
    <defs>
      <linearGradient id="silk" x1="0" x2=".95" y1=".9" y2=".22">
        <stop stop-color="#8173ff" stop-opacity="0"/>
        <stop offset=".43" stop-color="#797eff"/>
        <stop offset=".65" stop-color="#b9eaff"/>
        <stop offset=".79" stop-color="#ffc2ff"/>
        <stop offset="1" stop-color="#8f75ff"/>
      </linearGradient>
      <linearGradient id="glass" x2=".24" y2="1">
        <stop stop-color="#f9edff"/>
        <stop offset=".17" stop-color="#f5abfe"/>
        <stop offset=".53" stop-color="#9463fe" stop-opacity=".8"/>
        <stop offset="1" stop-color="#4934cb" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="edge">
        <stop stop-color="#ccceff" stop-opacity="0"/>
        <stop offset=".46" stop-color="#a1daff"/>
        <stop offset=".68" stop-color="#fff"/>
        <stop offset="1" stop-color="#ffc6ff" stop-opacity=".45"/>
      </linearGradient>
      <filter id="glow" x="-35%" y="-50%" width="170%" height="200%">
        <feGaussianBlur stdDeviation="9"/>
      </filter>
      <path id="crest" d="M-20 174 C 120 201 213 191 284 92 S411 -18 526 76"/>
      <path id="fold" d="M-12 153 C179 252 239 12 360 51 S427 147 550 -12"/>
    </defs>
    <path d="M100 -50 C310 205 330 -72 504 14 L510 -30Z" fill="url(#glass)" opacity=".6"/>
    <path d="M-20 174 C120 201 213 191 284 92 S411 -18 526 76 L532 202 C360 35 312 103 240 167 S125 225 -20 174" fill="url(#silk)"/>
    <use href="#crest" fill="none" stroke="url(#silk)" stroke-width="23" filter="url(#glow)"/>
    <use href="#crest" fill="none" stroke="url(#edge)" stroke-width="2"/>
    <path d="M-12 153 C179 252 239 12 360 51 S427 147 550 -12 L530 180 C399 205 370 47 258 115 S128 217 -12 153" fill="url(#glass)"/>
    <use href="#fold" fill="none" stroke="url(#edge)" stroke-width="15" filter="url(#glow)"/>
    <use href="#fold" fill="none" stroke="url(#edge)" stroke-width="1.5"/>
    <path d="M-10 169 Q160 219 325 109 T530 70 V290 H-10Z" fill="url(#silk)" opacity=".48"/>
    ${Array.from({ length: 13 }, (_, i) => `<path d="M58 162 Q160 ${250 - i * 4} 326 ${112 + i * 2} T530 ${45 + i * 5}" fill="none" stroke="url(#edge)" opacity="${0.75 - i * 0.055}" stroke-width="${i === 0 ? 1.5 : 0.7}"/>`).join("")}
  </svg>`;
}
function hero(rows) {
  const { total, paid, due } = totals(rows),
    pct = total ? Math.round((paid * 100) / total) : 0;
  return `<section class="hero">${wave()}<div class="hint">${icon(Wallet)} ${t("К оплате за месяц", "Left to pay this month")}</div><strong>${money(due)}</strong><div class="progress-label"><span>${t("Оплачено", "Paid")} ${pct}%</span><span>${rows.filter((e) => e.status === "paid").length} ${t("из", "of")} ${rows.filter((e) => e.status !== "skip").length} ${t("платежей", rows.filter((e) => e.status !== "skip").length === 1 ? "payment" : "payments")}</span></div><div class="track" role="progressbar" aria-label="${t("Оплачено", "Paid")}" aria-valuenow="${pct}"><div style="width:${pct}%"></div></div><div class="split"><span>${t("Уже оплачено", "Already paid")} <b>${money(paid)}</b></span><span>${t("Всего за месяц", "Monthly total")} <b>${money(total)}</b></span></div></section>`;
}
function breakdown(rows, byCard = false) {
  const total = totals(rows).total,
    groups = new Map();
  for (const e of rows)
    if (e.status !== "skip") {
      const title = byCard
        ? e.s.account || t("Без счёта", "No account")
        : e.s.cat;
      groups.set(title, (groups.get(title) || 0) + e.amount);
    }
  let offset = 0;
  const segments = [...groups]
    .sort((a, b) => b[1] - a[1])
    .map(([label, v], i) => {
      const p = (v * 100) / total,
        color = colors[(byCard ? i : cats.indexOf(label)) % colors.length];
      const ring = `<circle cx="60" cy="60" r="50" fill="none" stroke="${color}" stroke-width="13" pathLength="100" stroke-dasharray="${Math.max(p * 0.75, p - (p === 100 ? 0 : 0.85))} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
      offset += p;
      return {
        ring,
        line: `<div class="legend"><i style="background:${color}"></i><span>${esc(byCard ? label : category(label))}</span><b>${money(v)}</b></div>`,
      };
    });
  return `<section><div class="title"><h2>${byCard ? t("По счетам", "By account") : t("По категориям", "By category")}</h2>${page === 0 ? ib("page:3", ArrowUpRight, t("Открыть аналитику", "Open insights")) : ""}</div>${total ? `<div class="chart"><div class="donut"><svg aria-hidden="true" viewBox="0 0 120 120">${segments.map((x) => x.ring).join("")}</svg><div><b>${rows.filter((e) => e.status !== "skip").length}</b><small>${t("Платежи", "Payments")}</small></div></div><div class="legends">${segments.map((x) => x.line).join("")}</div></div>` : empty(t("Нет платежей за месяц", "No payments this month"))}</section>`;
}
function calendar(rows, full = false) {
  let days = "";
  for (let i = 0; i < (date(m).getUTCDay() + 6) % 7; i++)
    days += "<span></span>";
  for (let d = m; d <= last(m); d = addDays(d, 1)) {
    const dayRows = rows.filter((e) => e.d === d && e.status !== "skip");
    const dots = dayRows
      .slice(0, 3)
      .map(
        (e) =>
          '<i style="background:' + colors[cats.indexOf(e.s.cat)] + '"></i>',
      )
      .join("");
    days += btn(
      "day:" + d,
      Number(d.slice(-2)) + "<span>" + dots + "</span>",
      (today === d ? "today " : "") + (full && selected === d ? "chosen" : ""),
      short(d) + " · " + money(totals(dayRows).total),
    );
  }
  return `<section><div class="title"><h2>${full ? monthName(m) : t("Календарь", "Calendar")}</h2>${full ? ib("ics", CalendarPlus, t("В календарь устройства", "Add to device calendar")) : ib("page:2", ArrowUpRight, t("Открыть календарь", "Open calendar"))}</div><div class="days">${[t("Пн", "Mon"), t("Вт", "Tue"), t("Ср", "Wed"), t("Чт", "Thu"), t("Пт", "Fri"), t("Сб", "Sat"), t("Вс", "Sun")].map((x) => "<small>" + x + "</small>").join("")}${days}</div></section>`;
}
function overview(rows) {
  const pending = rows.filter((e) => e.status === "due");
  return `<div class="grid">${hero(rows)}${breakdown(rows)}<section class="upcoming"><div class="title"><h2>${t("Ближайшие платежи", "Upcoming payments")}</h2>${btn("page:2", t("Все ", "View all ") + icon(ArrowRight, 16), "link")}</div>${pending.slice(0, 6).map(row).join("") || empty(rows.length ? t("Всё закрыто за этот месяц", "All settled this month") : t("Добавьте первый платёж", "Add your first payment"))}</section>${calendar(rows)}</div>`;
}
function calendarPage(rows) {
  const filtered = selected ? rows.filter((e) => e.d === selected) : rows;
  return `<div class="grid cal"><section><div class="title"><h2>${selected ? short(selected) : t("Все платежи", "All payments")}</h2>${selected ? btn("all", t("Весь месяц", "Full month"), "link") : ""}</div>${filtered.map(row).join("") || empty(t("Нет платежей", "No payments"))}</section>${calendar(rows, true)}</div>`;
}
function subs() {
  const data = list.filter(
    (s) =>
      s.currency === currency &&
      (filter === "all" ||
        (next(s, s.start) ? "active" : "ended") === filter) &&
      s.name.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    data
      .map((s) => {
        const d = next(s, s.start);
        return btn(
          "info:" + s.id,
          `${logo(s)}<span class="grow"><b>${esc(s.name)}</b><small>${cycle(s)}</small></span><span class="stamp">${d ? short(d) + " " + d.slice(0, 4) : t("Завершено", "Ended")}</span><b class="amount">${money(s.amount)}</b>${icon(ChevronRight, 16)}`,
          "row",
        );
      })
      .join("") || empty(t("Нет подходящих записей", "No matching entries"))
  );
}
function analytics(rows, series) {
  const year = events(series, m, addDays(addMonths(m, 12), -1));
  const amounts = Array.from({ length: 12 }, (_, i) => {
    const a = addMonths(m, i);
    return [a, totals(year.filter((e) => month(e.d) === a)).total];
  });
  const max = Math.max(1, ...amounts.map((x) => x[1]));
  return `<div class="grid stats">${breakdown(rows)}${breakdown(rows, true)}<section class="annual"><h2>${t("План на 12 месяцев", "12-month plan")} · ${money(totals(year).total)}</h2><p>${t("Суммы по датам списаний с учётом отмеченных оплат, без пропущенных платежей.", "Totals follow the scheduled dates and include confirmed amounts. Skipped payments are excluded.")}</p>${amounts.map(([a, v]) => btn("month:" + a, `<span>${monthName(a)}</span><div class="bar"><div style="width:${(100 * v) / max}%"></div></div><b>${money(v)}</b>`, "monthly")).join("")}</section></div>`;
}
function alerts() {
  const due = [];
  for (const s of list) {
    for (const d of [next(s, s.start)]) {
      if (d && d <= addDays(today, s.remind)) due.push(occurrence(s, d));
    }
  }
  return due.sort((a, b) => a.d.localeCompare(b.d));
}
function updateThemeColor() {
  $('meta[name="theme-color"]').content = document.body.classList.contains(
    "dark",
  )
    ? "#0e0e15"
    : "#f3f4fa";
}
function render() {
  const nav = navigation();
  const previous = $("nav .active")?.dataset.a;
  const previousMonth = $(".picker")?.dataset.month;
  const active = document.activeElement;
  const restoreFocus = active?.matches(
    "nav button, .picker button, .days button, .language",
  )
    ? active.dataset.a
    : null;
  document.documentElement.lang = lang;
  updateThemeColor();
  document.title = t("Ритм — мои подписки", "Rhythm — My Subscriptions");
  const manifest = $("link[rel=manifest]");
  if (manifest)
    manifest.setAttribute(
      "href",
      t("manifest.webmanifest", "manifest.en.webmanifest"),
    );

  const cs = [...new Set(list.map((s) => s.currency))];
  if (cs.length && !cs.includes(currency)) currency = cs[0];
  const series = list.filter((s) => s.currency === currency);
  const rows = events(series, m, last(m));
  const notices = alerts();
  $("header").innerHTML =
    `<div class="wrap">${btn("page:0", '<span class="mark">' + icon(Activity, 26) + t('</span><span class="brand-name">Ритм<span class="tagline"><span class="dash"> — </span>мои подписки</span></span>', '</span><span class="brand-name">Rhythm<span class="tagline"><span class="dash"> — </span>My Subscriptions</span></span>'), "brand", t("Ритм — мои подписки", "Rhythm — My Subscriptions"))}<nav aria-label="${t("Разделы", "Sections")}" style="--page:${page}"><span class="selection" aria-hidden="true"></span>${nav.map((t, i) => btn("page:" + i, icon([LayoutDashboard, Layers, CalendarDays, ChartPie][i], 18) + t, page === i ? "active" : "")).join("")}</nav><div class="actions">${btn("language", t("EN", "RU"), "language", t("Switch to English", "Переключить на русский"))}${demo && !sync ? btn("start", t("Демо · Начать", "Demo · Start"), "demo") : ""}${ib("alerts", Bell, t("Напоминания", "Reminders"), notices.length ? "dot" : "")}${ib("settings", Settings, t("Настройки", "Settings"))}${sync ? btn("sync:open", accountContent(), "account" + (signedIn ? " signedIn" : ""), accountTitle()) : ""}</div></div>`;
  $("nav .active").setAttribute("aria-current", "page");
  const overdue =
    page === 0 &&
    m === month(today) &&
    notices.some((e) => e.d < m && e.s.currency === currency);
  $("main").innerHTML =
    `<div class="top"><h1>${nav[page]}${demo && page === 0 ? `<span class="free-label">${t("Бесплатно", "Free")}${sync ? '<span class="sampleLabel">' + t(" · Демо", " · Demo") + "</span>" : ""}</span>` : ""}</h1>${page !== 1 ? picker() : ""}<div class="right">${cs.length > 1 ? t('<select aria-label="Валюта" id="currency">', '<select aria-label="Currency" id="currency">') + options(cs, currency) + "</select>" : ""}${btn("add", icon(Plus, 20) + t("Добавить", "Add"), "primary", t("Добавить", "Add"))}</div></div>${overdue ? btn("overdue", icon(AlertCircle) + t("Есть неоплаченные счета за прошлые месяцы ", "Some bills from earlier months are still unpaid ") + icon(ArrowRight), "warning") : ""}${page === 0 ? overview(rows) : page === 1 ? `<section><div class="tools"><input type="search" id="search" placeholder="${t("Поиск", "Search")}" aria-label="${t("Поиск", "Search")}" value="${esc(query)}"><select id="filter" aria-label="${t("Статус", "Status")}">${options({ all: t("Все записи", "All entries"), active: t("Активные", "Active"), ended: t("Завершённые", "Ended") }, filter)}</select></div><div id="results">${subs()}</div></section>` : page === 2 ? calendarPage(rows) : analytics(rows, series)}<footer>${demo ? t("Демонстрационные данные · ", "Sample data · ") + btn("start", t("Перейти к своим платежам", "Start tracking your payments"), "link") : t("Местная копия в браузере · ", "Local copy in this browser · ") + btn("backup", t("Скачать копию", "Download backup"), "link")}<br><a href="https://github.com/Chundaev/rhythm-payments" target="_blank" rel="noopener noreferrer">GitHub</a> · <a href="https://github.com/Chundaev/rhythm-payments/issues/new/choose" target="_blank" rel="noopener noreferrer">${t("Сообщить об ошибке", "Report an issue")}</a></footer>`;
  if (restoreFocus) {
    const target = Array.from(
      document.querySelectorAll(
        "nav button, .picker button, .days button, .language",
      ),
    ).find((button) => button.dataset.a === restoreFocus);
    target?.focus({ preventScroll: true });
  }
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const changed = previous && previous !== "page:" + page;
    const panel = $("main > .grid, main > section");
    if (changed || (previousMonth && previousMonth !== m)) {
      panel?.animate?.(
        [
          { opacity: 0.6, transform: "translateY(6px)" },
          { opacity: 1, transform: "none" },
        ],
        { duration: 230, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    }
    if (changed) {
      const delta = Number(previous.slice(5)) - page;
      const selection = $("nav .selection");
      selection.animate?.(
        [
          { transform: `translateX(${100 * delta}%)` },
          { transform: "translateX(0)" },
        ],
        { duration: 320, easing: "cubic-bezier(.22,.85,.23,1)" },
      );
    }
  }
}

function options(obj, val) {
  return (Array.isArray(obj) ? obj.map((x) => [x, x]) : Object.entries(obj))
    .map(
      ([k, t]) =>
        `<option value="${esc(k)}" ${String(val) === k ? "selected" : ""}>${esc(t)}</option>`,
    )
    .join("");
}
function modal(title, body, submit) {
  dialog.innerHTML =
    `<div class="title"><h2 id="modal-title">${esc(title)}</h2>${ib("close", X, t("Закрыть", "Close"))}</div>` +
    (submit
      ? "<form>" + body + '<p class="error" role="alert"></p></form>'
      : body);
  if (submit)
    $("form").onsubmit = (e) => {
      e.preventDefault();
      try {
        submit(Object.fromEntries(new FormData(e.target)));
      } catch (err) {
        $(".error").textContent = err.message;
      }
    };
  dialog.setAttribute("aria-labelledby", "modal-title");
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function confirmBox(title, body, action, cb, danger = false) {
  modal(
    title,
    "<p>" +
      esc(body) +
      '</p><div class="buttons">' +
      btn("close", t("Назад", "Back"), "soft") +
      '<button class="' +
      (danger ? "danger" : "primary") +
      '">' +
      action +
      "</button></div>",
    cb,
  );
}
const field = (label, content, cls = "") =>
  '<label class="' + cls + '">' + label + content + "</label>";
function price(value) {
  return (
    '<input name="price" inputmode="decimal" placeholder="' +
    t("0,00", "0.00") +
    '" required maxlength="11" value="' +
    (value ? value / 100 : "") +
    '">'
  );
}
function edit(s) {
  const locked = s && Object.keys(s.log).length;
  const personal = !s && demo;
  const init = s || {
    name: "",
    currency,
    amount: 0,
    unit: "month",
    step: 1,
    start: today,
    end: "",
    remind: 1,
    account: "",
    note: "",
    cat: cats[1],
    trial: false,
  };
  const custom = !periods()[init.unit + init.step];
  modal(
    s ? t("Изменить платёж", "Edit payment") : t("Новый платёж", "New payment"),
    `<div class="editorBody">
    ${personal ? t('<p class="demoNote">Первый платёж заменит примеры в обзоре.</p>', '<p class="demoNote">Your first payment will replace the examples.</p>') : ""}
    <div class="fields">
    <div class="wide">
      <label for="payName">${t("Название", "Name")}</label>
      <div class="nameLogo"><button type="button" id="pickLogo" aria-haspopup="dialog"></button><input type="hidden" name="logo"><input id="payName" name="name" required maxlength="80" placeholder="${t("Например, Netflix", "For example, Netflix")}" value="${esc(init.name)}"></div>
    </div>
    <div class="wide">
      <label for="payAmount">${t("Сумма", "Amount")}</label>
      <div class="amountBox">${price(init.amount).replace("<input ", '<input id="payAmount" ')}
        <select name="currency" aria-label="${t("Валюта", "Currency")}" ${locked ? "disabled" : ""}>${options(currencies, init.currency)}</select>
      </div>
    </div>
    ${field(t("Повтор", "Repeat"), '<select name="cycle" ' + (locked ? "disabled" : "") + ">" + options({ ...periods(), custom: t("Свой интервал", "Custom interval") }, custom ? "custom" : init.unit + init.step) + "</select>")}
    ${field(t(s ? "Первая оплата" : "Дата оплаты", s ? "First charge" : "Payment date"), '<input required type="date" min="1900-01-01" max="2199-12-31" name="start" value="' + init.start + '" ' + (locked ? "disabled" : "") + ">")}
    <div class="wide fields" id="custom" ${custom ? "" : "hidden"}>${field(t("Интервал", "Interval"), '<input name="step" required type="number" value="' + init.step + '" min="1" max="365" ' + (locked ? "disabled" : "") + ">")}${field(t("Единицы", "Unit"), '<select name="unit" ' + (locked ? "disabled" : "") + ">" + options({ day: t("Дни", "Days"), month: t("Месяцы", "Months") }, init.unit) + "</select>")}</div>
    ${field(t("Категория", "Category"), '<select name="cat">' + options(Object.fromEntries(cats.map((c) => [c, category(c)])), init.cat) + "</select>")}
    ${field(t("Напомнить", "Remind me"), '<select name="remind">' + options({ 0: t("В день оплаты", "On the due date"), 1: t("За день", "1 day before"), 2: t("За 2 дня", "2 days before"), 3: t("За 3 дня", "3 days before"), 7: t("За неделю", "1 week before"), 14: t("За 2 недели", "2 weeks before"), 30: t("За 30 дней", "30 days before") }, init.remind) + "</select>")}
    </div>
    ${locked ? t('<p class="scheduleHint">График и валюта закреплены после первой отметки. Новая цена действует для всех неотмеченных платежей.</p>', '<p class="scheduleHint">The schedule and currency are locked after the first mark. The new price applies to all unmarked payments.</p>') : ""}
    <details class="moreFields" ${init.trial || init.note || init.account || init.end ? "open" : ""}>
      <summary><span>${t("Дополнительно", "More options")}<small>${t("Счёт, срок, пробный период и заметка", "Account, end date, trial and notes")}</small></span>${icon(ChevronDown, 18)}</summary>
      <div class="fields">
      ${field(t("Счёт или карта", "Account or card"), '<input name="account" maxlength="50" autocomplete="off" placeholder="' + t("Псевдоним", "Nickname only") + '" value="' + esc(init.account) + '">')}
      ${field(t("Последний день", "Last day"), '<input name="end" type="date" min="1900-01-01" max="2199-12-31" value="' + init.end + '">')}
      <label class="wide check"><input type="checkbox" name="trial" ${init.trial ? "checked" : ""}>${t("Первая оплата после пробного периода", "First charge after a free trial")}</label>
      ${field(t("Заметка", "Note"), '<input name="note" maxlength="400" value="' + esc(init.note) + t('" placeholder="Тариф или способ отмены">', '" placeholder="Plan or cancellation instructions">'), "wide")}
      </div>
      <p class="scheduleHint">${t("Укажите дату первого списания. Для бессрочной подписки оставьте последний день пустым. Напоминания видны в приложении, их можно экспортировать в календарь.", "Enter the first charge date. Leave the last day blank for ongoing subscriptions. View reminders here or export them to your calendar.")}</p>
    </details>
    </div>
    <div class="saveBar"><button class="primary block">${t(s ? "Сохранить изменения" : "Добавить платёж", s ? "Save changes" : "Add payment")}</button></div>`,
    (v) => {
      const amount = cents(v.price);
      if (!amount || !v.name.trim())
        throw Error(
          t(
            "Введите название и положительную сумму до 99 999 999,99.",
            "Enter a name and a positive amount up to 99,999,999.99.",
          ),
        );
      const unit = locked
        ? s.unit
        : v.cycle === "custom"
          ? v.unit
          : v.cycle.replace(/[0-9]/g, "");
      const step = locked
        ? s.step
        : v.cycle === "custom"
          ? Number(v.step)
          : Number(v.cycle.slice(unit.length));
      const item = {
        id: s?.id || uid(),
        ...(v.logo ? { logo: v.logo } : {}),
        name: v.name.trim(),
        amount,
        account: v.account.trim(),
        currency: v.currency || s.currency,
        cat: v.cat,
        start: v.start || s.start,
        end: v.end,
        unit,
        step,
        remind: +v.remind,
        trial: !!v.trial,
        note: v.note.trim(),
        log: s?.log || {},
      };
      if (item.end && item.end < item.start)
        throw Error(
          t(
            "Последний день раньше первого списания.",
            "The last day must be on or after the first charge.",
          ),
        );
      if (item.end && Object.keys(item.log).some((d) => d > item.end))
        throw Error(
          t(
            "После этой даты уже есть отметки. Сначала отмените их.",
            "Later payments have already been marked. Undo those changes first.",
          ),
        );
      const newList = s
        ? list.map((x) => (x.id === item.id ? item : x))
        : personal
          ? [item]
          : [...list, item];
      validate({ version: 1, list: newList }, lang);
      const commit = () => {
        currency = item.currency;
        if (personal) demo = false;
        if (!s) {
          m = month(item.start);
          selected = item.start;
          query = "";
          filter = "all";
          if (personal) page = 0;
        }
        save(newList, t("Платёж сохранён", "Payment saved"));
      };
      if (
        !s &&
        !personal &&
        list.some(
          (x) =>
            x.name.toLowerCase() === item.name.toLowerCase() &&
            next(x, item.start),
        )
      )
        confirmBox(
          t("Возможный дубль", "Possible duplicate"),
          t(
            "Есть действующая запись с таким названием. Добавить ещё одну?",
            "There is an active entry with this name. Add another?",
          ),
          t("Добавить", "Add"),
          commit,
        );
      else commit();
    },
  );
  const editorForm = dialog.querySelector("form");
  $(".saveBar").prepend(editorForm.querySelector(".error"));
  editorForm.addEventListener(
    "invalid",
    (event) => {
      const group = event.target.closest("details");
      if (group) group.open = true;
    },
    true,
  );
  // Show the chosen locale even when the device uses another date format.
  // Leave native input, validation, picker and keyboard editing available.
  for (const input of editorForm.querySelectorAll("input[type=date]")) {
    const wrap = document.createElement("span");
    wrap.className = "editorDate";
    input.before(wrap);
    const caption = document.createElement("span");
    caption.setAttribute("aria-hidden", "true");
    function refreshDate() {
      caption.textContent =
        input.value && input.validity.valid
          ? short(input.value) + " " + input.value.slice(0, 4)
          : input.required
            ? t("Выбрать", "Choose")
            : t("Без срока", "No end date");
    }
    wrap.append(input, caption);
    input.addEventListener("input", refreshDate);
    input.addEventListener("change", refreshDate);
    refreshDate();
  }
  const extra = editorForm.querySelector("details");
  extra.querySelector("summary").addEventListener("click", () => {
    requestAnimationFrame(() => {
      if (extra.open) extra.scrollIntoView({ block: "nearest" });
    });
  });
  attachLogoPicker(init.logo);
  const updateInterval = () => {
    const hidden = $("[name=cycle]").value !== "custom";
    $("#custom").hidden = hidden;
    for (const input of $("#custom").querySelectorAll("input,select"))
      input.disabled = hidden || !!locked;
  };
  $("[name=cycle]").onchange = updateInterval;
  updateInterval();
}
function entry(s, d) {
  const e = occurrence(s, d),
    due = e.status === "due";
  modal(
    s.name,
    `<div class="detail">${logo(s)}<div><b>${short(d)} ${d.slice(0, 4)} · ${cycle(s)}</b><small>${esc(s.account || category(s.cat))}</small></div></div>
 ${trial(e) ? t("<p>Окончание пробного периода. Проверьте, хотите ли вы продлить подписку.</p>", "<p>Your free trial ends on this date. Check whether you want to renew.</p>") : ""}
 ${s.note ? "<p>" + esc(s.note) + "</p>" : ""}
 ${due ? field(t("Сумма оплаты, ", "Amount paid, ") + s.currency, price(s.amount)) + t('<p>Изменение суммы действует только на этот платёж. Оплата учитывается в месяце по графику.</p><button class="primary block">Отметить оплаченным</button>', '<p>This change applies to one payment. It counts toward the month it was scheduled for.</p><button class="primary block">Mark as paid</button>') + btn("skip:" + s.id + ":" + d, t("Пропустить это списание", "Skip this payment"), "soft block") : "<p>" + (e.status === "paid" ? t("Оплачен · ", "Paid · ") + money(e.amount, s.currency) : t("Пропущен", "Skipped")) + "</p>" + btn("undo:" + s.id + ":" + d, icon(Undo2) + t("Отменить отметку", "Undo status"), "soft block")}
 ${btn("info:" + s.id, t("Управление подпиской ", "Manage subscription ") + icon(ArrowRight, 16), "link block")}`,
    due
      ? (v) => {
          const amount = cents(v.price);
          if (!amount)
            throw Error(
              t(
                "Укажите положительную сумму с точностью до сотых.",
                "Enter a positive amount with up to two decimal places.",
              ),
            );
          update(
            { ...s, log: { ...s.log, [d]: { status: "paid", amount } } },
            t("Оплата отмечена", "Payment marked as paid"),
          );
        }
      : null,
  );
}
function info(s) {
  const d = next(s, s.start),
    history = Object.keys(s.log).sort().reverse();
  modal(
    s.name,
    `<div class="detail">${logo(s)}<div><b>${money(s.amount, s.currency)} · ${cycle(s)}</b><small>${esc(category(s.cat))} · ${esc(s.account || t("Без счёта", "No account"))}</small></div></div>
 <p>${t("С", "From")} ${short(s.start)} ${s.start.slice(0, 4)}${s.end ? t(" по ", " through ") + short(s.end) + " " + s.end.slice(0, 4) : ""}. ${t("Напоминание", "Reminder")} ${s.remind ? t("за " + s.remind + " дн.", s.remind + (s.remind === 1 ? " day before" : " days before")) : t("в день оплаты", "on the due date")}</p><p>${esc(s.note)}</p>
 ${d ? btn("entry:" + s.id + ":" + d, t("К оплате · ", "Due · ") + short(d) + " " + d.slice(0, 4), "primary block") : ""}
 <div class="buttons">${btn("edit:" + s.id, icon(Pencil, 16) + t("Изменить", "Edit"), "soft")}${ib("delete:" + s.id, Trash2, t("Удалить с историей", "Delete with history"), "late")}</div>
 ${s.unit !== "once" && s.start <= today && (!s.end || s.end > today) && !history.some((day) => day > today) ? btn("stop:" + s.id, t("Сегодня последний день", "End after today"), "soft block") : ""}
 <p>${t("Чтобы прекратить начисления, укажите последний день в настройках платежа. Отменить саму подписку нужно у поставщика.", "To stop future charges in the plan, set the last day in the payment settings. Cancel the actual subscription with your provider.")}</p>
 ${history.length ? t("<h3>История по графику</h3>", "<h3>Payment history</h3>") + history.map((day) => btn("entry:" + s.id + ":" + day, short(day) + " " + day.slice(0, 4) + " · " + (s.log[day].status === "skip" ? t("Пропущен", "Skipped") : money(s.log[day].amount, s.currency)), "soft block")).join("") : ""}`,
  );
}
function download(name, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
let signedIn = false;
function accountLabel() {
  return signedIn ? t("Аккаунт", "Account") : t("Войти", "Sign in");
}
function accountContent() {
  return (
    icon(signedIn ? CircleUserRound : LogIn, 18) +
    "<span>" +
    accountLabel() +
    "</span>"
  );
}
function accountTitle() {
  return signedIn
    ? t(
        "Вы вошли через Telegram. Открыть аккаунт",
        "Signed in via Telegram. Open account",
      )
    : t("Войти через Telegram", "Sign in with Telegram");
}
function reflectAccount(value) {
  signedIn = value;
  const control = $("header .account");
  if (!control) return;
  control.innerHTML = accountContent();
  control.title = accountTitle();
  control.setAttribute("aria-label", control.title);
  control.classList.toggle("signedIn", signedIn);
}

const sync =
  $("meta[name=rhythm-sync]")?.content === "telegram"
    ? accountPanel({
        reflectAccount,
        modal,
        t,
        btn,
        local: () => {
          if (stored !== localStorage.getItem(key)) throw 409;
          return demo ? null : list;
        },
        replace: (items) => {
          const prior = demo;
          demo = false;
          if (
            !save(items, t("Копия загружена на устройство", "Copy downloaded"))
          )
            demo = prior;
        },
        download: (items) =>
          download(
            "rhythm-local-" + today + ".json",
            JSON.stringify({ version: 1, list: items }),
            "application/json",
          ),
      })
    : null;
function settings() {
  modal(
    t("Настройки", "Settings"),
    `<p class="version">${t("Ритм · Версия", "Rhythm · Version")} ${esc($('meta[name="application-version"]').content)}</p>
 <p>${t("Все функции «Ритма» бесплатны.", "All Rhythm web app features are free.")} ${demo ? t("Деморежим. Изменения примеров временные.", "Demo mode. Changes to samples are temporary.") : t("Основная копия хранится в этом браузере. Очистка данных сайта удалит записи. Сохраняйте копии в безопасном месте.", "Your primary copy is in this browser. Clearing site data removes your records. Keep backups in a safe place.")}</p>
 ${demo ? btn("start", t("Начать со своими платежами", "Start tracking my payments"), "primary block") : btn("backup", icon(Download) + t("Скачать копию JSON", "Download backup JSON"), "soft block")}
 ${sync ? btn("sync:open", t("Telegram и синхронизация", "Telegram and sync"), "soft block") : ""}
 <input id="file" type="file" accept=".json" hidden>
 ${btn("import", icon(Upload) + t("Восстановить из копии", "Restore from backup"), "soft block")}
 ${btn("ics", icon(CalendarPlus) + t("Экспорт в календарь", "Export to calendar"), "soft block")}
 ${btn("theme", document.body.classList.contains("dark") ? icon(Sun) + t("Светлая тема", "Light mode") : icon(Moon) + t("Тёмная тема", "Dark mode"), "soft block")}
 <p>${t("Ритм не подключён к банку. Суммы группируются по валютам и плановым датам. Просроченные платежи остаются в своём месяце до ручной отметки.", "Rhythm has no bank connection. Totals are grouped by currency and scheduled date. Overdue bills stay in their original month until you mark them.")}</p>`,
  );
  $("#file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 5000000) throw Error();
      const items = validate(JSON.parse(await file.text()));
      confirmBox(
        t("Восстановить данные?", "Restore data?"),
        t("Записей в копии — ", "Entries in backup — ") +
          items.length +
          t(
            ". Текущие записи будут заменены.",
            ". Current records will be replaced.",
          ),
        t("Восстановить", "Restore"),
        () => {
          demo = false;
          save(items, t("Данные восстановлены", "Data restored"));
        },
      );
    } catch {
      modal(
        t("Копия не открылась", "Cannot open backup"),
        t(
          "<p>Нужен корректный файл Ритма в формате JSON до 5 МБ. Ваши данные не менялись.</p>",
          "<p>Choose a valid Rhythm backup in JSON up to 5 MB. Your data is unchanged.</p>",
        ),
      );
    }
  };
}
function go(n) {
  dialog.close();
  page = n;
  selected = "";
  render();
  window.scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-a]");
  if (!target) return;
  const [a, id, d] = target.dataset.a.split(":");
  const s = list.find((x) => x.id === id);
  switch (a) {
    case "language": {
      lang = t("en", "ru");
      if (demo) {
        list.forEach((s) => {
          const demoLabels = [
            ["Домашний интернет", "Home internet"],
            ["Мобильная связь", "Mobile plan"],
            ["Основная", "Main card"],
            ["Для подписок", "Subscriptions"],
          ];
          for (const [ru, en] of demoLabels) {
            if (s.name === t(en, ru)) s.name = t(ru, en);
            if (s.account === t(en, ru)) s.account = t(ru, en);
          }
        });
      }
      try {
        localStorage.setItem(languageKey, lang);
      } catch {
        toast(
          t("Выбор языка не сохранён", "Language preference was not saved"),
        );
      }
      render();
      break;
    }
    case "close":
      dialog.close();
      break;
    case "page":
      go(+id);
      break;
    case "day":
      page = 2;
      selected = id;
      render();
      break;
    case "all":
      selected = "";
      render();
      break;
    case "month":
      m = id;
      go(2);
      break;
    case "prev":
    case "next":
    case "today": {
      const targetMonth =
        a === "today" ? month(today) : addMonths(m, a === "next" ? 1 : -1);
      if (targetMonth < "1900-01-01" || targetMonth > "2199-12-01") return;
      m = targetMonth;
      selected = "";
      render();
      break;
    }
    case "add":
      edit();
      break;
    case "edit":
      edit(s);
      break;
    case "entry":
      entry(s, d);
      break;
    case "info":
      info(s);
      break;
    case "skip":
      update(
        { ...s, log: { ...s.log, [d]: { status: "skip", amount: s.amount } } },
        t("Платёж пропущен", "Payment skipped"),
      );
      break;
    case "undo": {
      const log = { ...s.log };
      delete log[d];
      update({ ...s, log }, t("Отметка снята", "Status reset"));
      break;
    }
    case "stop":
      confirmBox(
        t("Завершить подписку?", "End subscription?"),
        t(
          "Списания после сегодняшнего дня исчезнут из плана. Сегодняшний платёж можно пропустить отдельно. Чтобы отменить услугу, обратитесь к поставщику.",
          "Charges after today will disappear from your plan. You can skip today's payment separately. Cancel the service with your provider.",
        ),
        t("Завершить", "End schedule"),
        () =>
          update({ ...s, end: today }, t("График завершён", "Schedule ended")),
      );
      break;
    case "delete":
      confirmBox(
        t("Удалить запись?", "Delete entry?"),
        t(
          "Будет удалена вся история «",
          "This will delete the entire payment history for «",
        ) +
          s.name +
          t("». Это действие нельзя отменить.", "». You cannot undo this."),
        t("Удалить", "Delete"),
        () =>
          save(
            list.filter((x) => x !== s),
            t("Запись удалена", "Entry deleted"),
          ),
        true,
      );
      break;
    case "sync":
      sync?.(id);
      break;
    case "settings":
      settings();
      break;
    case "theme":
      document.body.classList.toggle("dark");
      updateThemeColor();
      localStorage.setItem(
        themeKey,
        document.body.classList.contains("dark") ? "dark" : "light",
      );
      settings();
      break;
    case "start":
      demo = false;
      currency = "RUB";
      m = month(today);
      page = 0;
      query = "";
      filter = "all";
      save(
        [],
        t(
          "Теперь можно добавить свои платежи",
          "You can now add your payments",
        ),
      );
      break;
    case "backup":
      download(
        "rhythm-" + today + ".json",
        JSON.stringify({ version: 1, list }),
        "application/json",
      );
      break;
    case "import":
      $("#file").click();
      break;
    case "alerts":
    case "overdue": {
      const items = alerts().filter(
        (x) =>
          a === "alerts" || (x.d < month(today) && x.s.currency === currency),
      );
      modal(
        t("Напоминания", "Reminders"),
        t(
          "<p>Первое неоплаченное списание каждой подписки с учётом срока напоминания. Для уведомлений вне приложения перенесите события в календарь.</p>",
          "<p>The first unpaid charge for each subscription appears here when its reminder is due. Export to your calendar for alerts outside the app.</p>",
        ) +
          btn(
            "ics",
            icon(CalendarPlus) +
              t("В календарь устройства", "Add to device calendar"),
            "soft block",
          ) +
          (items.map(row).join("") ||
            empty(t("Нет срочных платежей", "No reminders due"))),
      );
      break;
    }
    case "ics": {
      const items = events(
        list,
        today,
        addDays(addMonths(today, 12), -1),
      ).filter((e) => e.status === "due");
      if (!items.length) {
        modal(
          t("Экспорт", "Export"),
          t(
            "<p>В ближайшие 12 месяцев нет предстоящих платежей.</p>",
            "<p>No payments scheduled in the next 12 months.</p>",
          ),
        );
        break;
      }
      confirmBox(
        t("Календарь на 12 месяцев", "12-month calendar"),
        t("Событий — ", "Events — ") +
          items.length +
          t(
            ". Файл ICS содержит названия и суммы. Напоминания на 09:00 по Москве зависят от календаря. Это разовая копия. Импортируйте в отдельный календарь и заменяйте его после изменений, чтобы избежать дублей.",
            ". The ICS file includes names and amounts. Alerts at 06:00 UTC depend on your calendar. Import this snapshot into a separate calendar and replace it after edits to avoid duplicates.",
          ),
        t("Скачать ICS", "Download ICS"),
        () => {
          download("rhythm.ics", calendarFile(items, lang), "text/calendar");
          dialog.close();
        },
      );
      break;
    }
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    query = e.target.value;
    $("#results").innerHTML = subs();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "currency") {
    currency = e.target.value;
    render();
  }
  if (e.target.id === "filter") {
    filter = e.target.value;
    $("#results").innerHTML = subs();
  }
});
window.addEventListener("storage", (e) => {
  if (e.key === key) {
    dialog.close();
    load();
    render();
    toast(
      t("Данные обновлены из другой вкладки", "Data updated from another tab"),
    );
  }
});
setInterval(() => {
  if (today !== local()) {
    if (m === month(today)) m = month(local());
    today = local();
    render();
  }
}, 30000);
load();
render();
if (sync && location.hash === "#account") {
  history.replaceState(null, "", location.pathname);
  sync("open");
} else if (sync) sync.refresh();
if (sync) {
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) sync.refresh();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) sync.refresh();
  });
  window.addEventListener("online", sync.refresh);
}
if (
  $("link[rel=manifest]") &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() =>
      toast(t("Офлайн-режим недоступен", "Offline mode unavailable")),
    );
