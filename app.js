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
  LayoutDashboard,
  CalendarDays,
  Layers,
  ChartPie,
  Settings,
  Bell,
  Plus,
  ChevronLeft,
  ChevronRight,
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
const fmt = (d, options) =>
  date(d).toLocaleDateString("ru-RU", { ...options, timeZone: "UTC" });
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
  "#7356f5",
  "#42c5aa",
  "#ffac54",
  "#699cfc",
  "#ed739a",
  "#a5abbe",
];
const nav = ["Обзор", "Подписки", "Календарь", "Аналитика"];
const symbols = { RUB: "₽", EUR: "€", USD: "$", GBP: "£", KZT: "₸" };
const money = (a, c = currency) =>
  (a / 100).toLocaleString("ru-RU", {
    minimumFractionDigits: a % 100 ? 2 : 0,
  }) +
  " " +
  (symbols[c] || c);
const periods = {
  month1: "Ежемесячно",
  month3: "Ежеквартально",
  month6: "Каждые полгода",
  month12: "Ежегодно",
  day7: "Еженедельно",
  day14: "Каждые 2 недели",
  day28: "Каждые 4 недели",
  once1: "Один раз",
};
const cycle = (s) =>
  periods[s.unit + s.step] ||
  "Интервал " + s.step + (s.unit === "day" ? " дн." : " мес.");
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
    ["Домашний интернет", 850, 2],
    ["YouTube Premium", 499, 0],
    ["Figma", 1290, 3],
    ["iCloud+", 199, 1],
    ["Мобильная связь", 650, 2],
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
      account: i % 2 ? "Основная" : "Для подписок",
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
      localStorage.getItem(themeKey) === "dark",
    );
    stored = localStorage.getItem(key);
    demo = stored === null;
    list = demo ? sample() : validate(JSON.parse(stored));
  } catch {
    toast("Ошибка чтения данных. Проверьте доступ к хранилищу.");
  }
}
function save(items, message) {
  try {
    const obj = { version: 1, list: items };
    validate(obj);
    if (stored !== localStorage.getItem(key)) {
      dialog.close();
      load();
      render();
      toast("Данные изменились в другой вкладке. Повторите действие.");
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
    toast(message + (demo ? " · деморежим" : ""));
  } catch (e) {
    const warning =
      e.name === "Error"
        ? e.message
        : "Не удалось сохранить. Проверьте место и доступ к хранилищу.";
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
const brandMap = [
  [/netflix/i, siNetflix, "#121215", "#e50914"],
  [/spotify/i, siSpotify, "#1ed760", "#101813"],
  [/chatgpt|openai/i, siOpenai, "#10a37f", "white"],
  [/telegram/i, siTelegram, "#28a8e9", "white"],
  [/youtube/i, siYoutube, "#f00", "white"],
  [/figma/i, siFigma, "#202124", "white"],
  [/icloud/i, Cloud, "#519afa", "white"],
  [/apple/i, siApple, "#23232a", "white"],
  [/notion/i, siNotion, "white", "#171720"],
  [/adobe/i, siAdobe, "#f13732", "white"],
  [/интернет|wifi/i, Wifi, "#5d7cf4", "white"],
  [/аренд|ипотек/i, Home, "#9678ef", "white"],
];
function logo(s) {
  const [, mark, bg, fg] = brandMap.find(([r]) => r.test(s.name)) || [
    null,
    null,
    colors[cats.indexOf(s.cat)],
    "white",
  ];
  return `<span class="logo" style="background:${bg};color:${fg}">${mark?.path ? `<svg viewBox="0 0 24 24" width="23" height="23" fill="currentColor"><path d="${mark.path}"/></svg>` : mark ? icon(mark, 22) : esc(Array.from(s.name)[0].toUpperCase())}</span>`;
}
const dueLabel = (d) =>
  d === today ? "Сегодня" : d === addDays(today, 1) ? "Завтра" : short(d);
const trial = (e) => e.s.trial && e.s.start === e.d;
function row(e) {
  const { s, d, status, amount } = e;
  const badge =
    status === "paid"
      ? "Оплачен"
      : status === "skip"
        ? "Пропущен"
        : d < today
          ? short(d) + " · долг"
          : dueLabel(d);
  return btn(
    "entry:" + s.id + ":" + d,
    `${logo(s)}<span class="grow"><b>${esc(s.name)}</b><small>${trial(e) ? "Конец пробного периода" : s.cat}</small></span><span class="stamp ${status === "paid" ? "good" : status === "skip" ? "" : d < today ? "late" : d === today ? "now" : ""}">${badge}</span><b class="amount">${money(amount, s.currency)}</b>${icon(ChevronRight, 16)}`,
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
  return `<div class="picker">${ib("prev", ChevronLeft, "Предыдущий месяц")}${btn("today", monthName(m), "", "К текущему месяцу")}${ib("next", ChevronRight, "Следующий месяц")}</div>`;
}
function wave() {
  return `<svg aria-hidden="true" class="wave" viewBox="0 0 410 190" preserveAspectRatio="none"><defs><linearGradient id="wave"><stop stop-color="#aa9aff" stop-opacity="0"/><stop offset=".52" stop-color="#d5cdff"/><stop offset="1" stop-color="#bcb0ff"/></linearGradient></defs>${Array.from({ length: 42 }, (_, i) => `<path d="M-20 ${70 + i * 2.9} C120 ${230 - i * 3.1} 139 ${-90 + i * 5} 260 ${53 + i * 2.1} S390 ${117 - i * 4} 450 ${-25 + i * 2}" stroke="url(#wave)" stroke-width=".85" fill="none" opacity="${0.78 - i * 0.012}"/>`).join("")}</svg>`;
}
function hero(rows) {
  const { total, paid, due } = totals(rows),
    pct = total ? Math.round((paid * 100) / total) : 0;
  return `<section class="hero">${wave()}<div class="hint">${icon(Wallet)} К оплате за месяц</div><strong>${money(due)}</strong><div class="progress-label"><span>Оплачено ${pct}%</span><span>${rows.filter((e) => e.status === "paid").length} из ${rows.filter((e) => e.status !== "skip").length} платежей</span></div><div class="track"><div style="width:${pct}%"></div></div><div class="split"><span>Уже оплачено <b>${money(paid)}</b></span><span>Всего за месяц <b>${money(total)}</b></span></div></section>`;
}
function breakdown(rows, byCard = false) {
  const total = totals(rows).total,
    groups = new Map();
  for (const e of rows)
    if (e.status !== "skip") {
      const title = byCard ? e.s.account || "Без счёта" : e.s.cat;
      groups.set(title, (groups.get(title) || 0) + e.amount);
    }
  let offset = 0;
  const segments = [...groups]
    .sort((a, b) => b[1] - a[1])
    .map(([label, v], i) => {
      const p = (v * 100) / total,
        color = colors[(byCard ? i : cats.indexOf(label)) % colors.length];
      const ring = `<circle cx="60" cy="60" r="50" fill="none" stroke="${color}" stroke-width="16" pathLength="100" stroke-dasharray="${Math.max(p * 0.75, p - (p === 100 ? 0 : 0.85))} 100" stroke-dashoffset="${-offset}" transform="rotate(-90 60 60)"/>`;
      offset += p;
      return {
        ring,
        line: `<div class="legend"><i style="background:${color}"></i><span>${esc(label)}</span><b>${money(v)}</b></div>`,
      };
    });
  return `<section><div class="title"><h2>${byCard ? "По счетам" : "По категориям"}</h2>${page === 0 ? ib("page:3", ArrowUpRight, "Открыть аналитику") : ""}</div>${total ? `<div class="chart"><div class="donut"><svg viewBox="0 0 120 120">${segments.map((x) => x.ring).join("")}</svg><div><b>${rows.filter((e) => e.status !== "skip").length}</b><small>Платежи</small></div></div><div class="legends">${segments.map((x) => x.line).join("")}</div></div>` : empty("Нет платежей за месяц")}</section>`;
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
  return `<section><div class="title"><h2>${full ? monthName(m) : "Календарь"}</h2>${full ? ib("ics", CalendarPlus, "В календарь устройства") : ib("page:2", ArrowUpRight, "Открыть календарь")}</div><div class="days">${["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((x) => "<small>" + x + "</small>").join("")}${days}</div></section>`;
}
function overview(rows) {
  const pending = rows.filter((e) => e.status === "due");
  return `<div class="grid">${hero(rows)}${breakdown(rows)}<section class="upcoming"><div class="title"><h2>Ближайшие платежи</h2>${btn("page:2", "Все " + icon(ArrowRight, 16), "link")}</div>${pending.slice(0, 6).map(row).join("") || empty(rows.length ? "Всё закрыто за этот месяц" : "Добавьте первый платёж")}</section>${calendar(rows)}</div>`;
}
function calendarPage(rows) {
  const filtered = selected ? rows.filter((e) => e.d === selected) : rows;
  return `<div class="grid cal"><section><div class="title"><h2>${selected ? short(selected) : "Все платежи"}</h2>${selected ? btn("all", "Весь месяц", "link") : ""}</div>${filtered.map(row).join("") || empty("Нет платежей")}</section>${calendar(rows, true)}</div>`;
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
          `${logo(s)}<span class="grow"><b>${esc(s.name)}</b><small>${cycle(s)}</small></span><span class="stamp">${d ? short(d) + " " + d.slice(0, 4) : "Завершено"}</span><b class="amount">${money(s.amount)}</b>${icon(ChevronRight, 16)}`,
          "row",
        );
      })
      .join("") || empty("Нет подходящих записей")
  );
}
function analytics(rows, series) {
  const year = events(series, m, addDays(addMonths(m, 12), -1));
  const amounts = Array.from({ length: 12 }, (_, i) => {
    const a = addMonths(m, i);
    return [a, totals(year.filter((e) => month(e.d) === a)).total];
  });
  const max = Math.max(1, ...amounts.map((x) => x[1]));
  return `<div class="grid stats">${breakdown(rows)}${breakdown(rows, true)}<section class="annual"><h2>План на 12 месяцев · ${money(totals(year).total)}</h2><p>Суммы по датам списаний с учётом отмеченных оплат, без пропущенных платежей.</p>${amounts.map(([a, v]) => btn("month:" + a, `<span>${monthName(a)}</span><div class="bar"><div style="width:${(100 * v) / max}%"></div></div><b>${money(v)}</b>`, "monthly")).join("")}</section></div>`;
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
function render() {
  const cs = [...new Set(list.map((s) => s.currency))];
  if (cs.length && !cs.includes(currency)) currency = cs[0];
  const series = list.filter((s) => s.currency === currency);
  const rows = events(series, m, last(m));
  const notices = alerts();
  $("header").innerHTML =
    `<div class="wrap">${btn("page:0", '<span class="mark">' + icon(Activity, 26) + '</span><span class="brand-name">Ритм<span class="tagline"><span class="dash"> — </span>мои подписки</span></span>', "brand", "Ритм — мои подписки" )}<nav>${nav.map((t, i) => btn("page:" + i, icon([LayoutDashboard, Layers, CalendarDays, ChartPie][i], 18) + t, page === i ? "active" : "")).join("")}</nav><div class="actions">${demo ? btn("start", "Демо · Начать", "demo") : ""}${ib("alerts", Bell, "Напоминания", notices.length ? "dot" : "")}${ib("settings", Settings, "Настройки")}</div></div>`;
  const overdue =
    page === 0 &&
    m === month(today) &&
    notices.some((e) => e.d < m && e.s.currency === currency);
  $("main").innerHTML =
    `<div class="top"><h1>${nav[page]}</h1>${page !== 1 ? picker() : ""}<div class="right">${cs.length > 1 ? '<select aria-label="Валюта" id="currency">' + options(cs, currency) + "</select>" : ""}${btn("add", icon(Plus, 20) + "Добавить", "primary")}</div></div>${overdue ? btn("overdue", icon(AlertCircle) + "Есть неоплаченные счета за прошлые месяцы " + icon(ArrowRight), "warning") : ""}${page === 0 ? overview(rows) : page === 1 ? `<section><div class="tools"><input type="search" id="search" placeholder="Поиск по названию" aria-label="Поиск" value="${esc(query)}"><select id="filter" aria-label="Статус">${options({ all: "Все записи", active: "Активные", ended: "Завершённые" }, filter)}</select></div><div id="results">${subs()}</div></section>` : page === 2 ? calendarPage(rows) : analytics(rows, series)}<footer>${demo ? "Демонстрационные данные · " + btn("start", "Перейти к своим платежам", "link") : "Данные хранятся в этом браузере · " + btn("backup", "Скачать копию", "link")}</footer>`;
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
    `<div class="title"><h2>${esc(title)}</h2>${ib("close", X, "Закрыть")}</div>` +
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
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
}
function confirmBox(title, body, action, cb, danger = false) {
  modal(
    title,
    "<p>" +
      esc(body) +
      '</p><div class="buttons">' +
      btn("close", "Назад", "soft") +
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
    '<input name="price" inputmode="decimal" placeholder="0,00" required maxlength="11" value="' +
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
  const custom = !periods[init.unit + init.step];
  modal(
    s ? "Изменить платёж" : "Новый платёж",
    `
 ${personal ? "<p>Это будет ваш первый платёж. Примеры исчезнут из обзора.</p>" : ""}
 <div class="fields">
 ${field("Название", '<input required maxlength="80" name="name" placeholder="Например, Netflix или интернет" value="' + esc(init.name) + '">', "wide")}
 ${field("Сумма", price(init.amount))}
 ${field("Валюта", '<select name="currency" ' + (locked ? "disabled" : "") + ">" + options(currencies, init.currency) + "</select>")}
 ${field("Периодичность", '<select name="cycle" ' + (locked ? "disabled" : "") + ">" + options({ ...periods, custom: "Свой интервал" }, custom ? "custom" : init.unit + init.step) + "</select>")}
 ${field("Первое списание", '<input required type="date" min="1900-01-01" max="2199-12-31" name="start" value="' + init.start + '" ' + (locked ? "disabled" : "") + ">")}
 <div class="wide fields" id="custom" ${custom ? "" : "hidden"}>${field("Интервал", '<input name="step" required type="number" value="' + init.step + '" min="1" max="365" ' + (locked ? "disabled" : "") + ">")}${field("Единицы", '<select name="unit" ' + (locked ? "disabled" : "") + ">" + options({ day: "Дни", month: "Месяцы" }, init.unit) + "</select>")}</div>
 ${field("Категория", '<select name="cat">' + options(cats, init.cat) + "</select>")}
 ${field("Напомнить", '<select name="remind">' + options({ 0: "В день оплаты", 1: "За день", 2: "За 2 дня", 3: "За 3 дня", 7: "За неделю", 14: "За 2 недели", 30: "За 30 дней" }, init.remind) + "</select>")}
 ${field("Счёт или карта", '<input name="account" maxlength="50" placeholder="Только название" value="' + esc(init.account) + '">')}
 ${field("Последний день", '<input name="end" type="date" min="1900-01-01" max="2199-12-31" value="' + init.end + '">')}
 <label class="wide check"><input type="checkbox" name="trial" ${init.trial ? "checked" : ""}>Первое списание после бесплатного периода</label>
 ${field("Заметка", '<input name="note" maxlength="400" value="' + esc(init.note) + '" placeholder="Тариф, как отменить или сменить план">', "wide")}
 </div>
 <p>${locked ? "Есть история. Для смены графика или валюты завершите запись и создайте новую. Цена изменится для всех неотмеченных платежей." : "Укажите ближайшее списание. Последний день включён, оставьте его пустым для бессрочной подписки."} Напоминания видны в приложении и доступны для экспорта в календарь.</p>
 <button class="primary block">Сохранить</button>`,
    (v) => {
      const amount = cents(v.price);
      if (!amount || !v.name.trim())
        throw Error("Введите название и положительную сумму до 99 999 999,99.");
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
        throw Error("Последний день раньше первого списания.");
      if (item.end && Object.keys(item.log).some((d) => d > item.end))
        throw Error("После этой даты уже есть отметки. Сначала отмените их.");
      const newList = s
        ? list.map((x) => (x.id === item.id ? item : x))
        : personal
          ? [item]
          : [...list, item];
      validate({ version: 1, list: newList });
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
        save(newList, "Платёж сохранён");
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
          "Возможный дубль",
          "Есть действующая запись с таким названием. Добавить ещё одну?",
          "Добавить",
          commit,
        );
      else commit();
    },
  );
  $("[name=cycle]").onchange = (e) =>
    ($("#custom").hidden = e.target.value !== "custom");
}
function entry(s, d) {
  const e = occurrence(s, d),
    due = e.status === "due";
  modal(
    s.name,
    `<div class="detail">${logo(s)}<div><b>${short(d)} ${d.slice(0, 4)} · ${cycle(s)}</b><small>${esc(s.account || s.cat)}</small></div></div>
 ${trial(e) ? "<p>Окончание пробного периода. Проверьте, хотите ли вы продлить подписку.</p>" : ""}
 ${s.note ? "<p>" + esc(s.note) + "</p>" : ""}
 ${due ? field("Сумма оплаты, " + s.currency, price(s.amount)) + '<p>Изменение суммы действует только на этот платёж. Оплата учитывается в месяце по графику.</p><button class="primary block">Отметить оплаченным</button>' + btn("skip:" + s.id + ":" + d, "Пропустить это списание", "soft block") : "<p>" + (e.status === "paid" ? "Оплачен · " + money(e.amount, s.currency) : "Пропущен") + "</p>" + btn("undo:" + s.id + ":" + d, icon(Undo2) + "Отменить отметку", "soft block")}
 ${btn("info:" + s.id, "Управление подпиской " + icon(ArrowRight, 16), "link block")}`,
    due
      ? (v) => {
          const amount = cents(v.price);
          if (!amount)
            throw Error("Укажите положительную сумму с точностью до сотых.");
          update(
            { ...s, log: { ...s.log, [d]: { status: "paid", amount } } },
            "Оплата отмечена",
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
    `<div class="detail">${logo(s)}<div><b>${money(s.amount, s.currency)} · ${cycle(s)}</b><small>${esc(s.cat)} · ${esc(s.account || "Без счёта")}</small></div></div>
 <p>С ${short(s.start)} ${s.start.slice(0, 4)}${s.end ? " по " + short(s.end) + " " + s.end.slice(0, 4) : ""}. Напоминание ${s.remind ? "за " + s.remind + " дн." : "в день оплаты"}</p><p>${esc(s.note)}</p>
 ${d ? btn("entry:" + s.id + ":" + d, "К оплате · " + short(d) + " " + d.slice(0, 4), "primary block") : ""}
 <div class="buttons">${btn("edit:" + s.id, icon(Pencil, 16) + "Изменить", "soft")}${ib("delete:" + s.id, Trash2, "Удалить с историей", "late")}</div>
 ${s.unit !== "once" && s.start <= today && (!s.end || s.end > today) && !history.some((day) => day > today) ? btn("stop:" + s.id, "Сегодня последний день", "soft block") : ""}
 <p>Чтобы прекратить начисления, укажите последний день в настройках платежа. Отменить саму подписку нужно у поставщика.</p>
 ${history.length ? "<h3>История по графику</h3>" + history.map((day) => btn("entry:" + s.id + ":" + day, short(day) + " " + day.slice(0, 4) + " · " + (s.log[day].status === "skip" ? "Пропущен" : money(s.log[day].amount, s.currency)), "soft block")).join("") : ""}`,
  );
}
function download(name, data, type) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function settings() {
  modal(
    "Настройки",
    `<p>${demo ? "Деморежим. Изменения примеров временные." : "Данные хранятся только в этом браузере. Очистка данных сайта удалит записи. Сохраняйте копии в безопасном месте."}</p>
 ${demo ? btn("start", "Начать со своими платежами", "primary block") : btn("backup", icon(Download) + "Скачать копию JSON", "soft block")}
 <input id="file" type="file" accept=".json" hidden>
 ${btn("import", icon(Upload) + "Восстановить из копии", "soft block")}
 ${btn("ics", icon(CalendarPlus) + "Экспорт в календарь", "soft block")}
 ${btn("theme", document.body.classList.contains("dark") ? icon(Sun) + "Светлая тема" : icon(Moon) + "Тёмная тема", "soft block")}
 <p>Ритм не подключён к банку. Суммы группируются по валютам и плановым датам. Просроченные платежи остаются в своём месяце до ручной отметки.</p>`,
  );
  $("#file").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      if (file.size > 5000000) throw Error();
      const items = validate(JSON.parse(await file.text()));
      confirmBox(
        "Восстановить данные?",
        "Записей в копии — " +
          items.length +
          ". Текущие записи будут заменены.",
        "Восстановить",
        () => {
          demo = false;
          save(items, "Данные восстановлены");
        },
      );
    } catch {
      modal(
        "Копия не открылась",
        "<p>Нужен корректный файл Ритма в формате JSON до 5 МБ. Ваши данные не менялись.</p>",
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
        "Платёж пропущен",
      );
      break;
    case "undo": {
      const log = { ...s.log };
      delete log[d];
      update({ ...s, log }, "Отметка снята");
      break;
    }
    case "stop":
      confirmBox(
        "Завершить подписку?",
        "Списания после сегодняшнего дня исчезнут из плана. Сегодняшний платёж можно пропустить отдельно. Чтобы отменить услугу, обратитесь к поставщику.",
        "Завершить",
        () => update({ ...s, end: today }, "График завершён"),
      );
      break;
    case "delete":
      confirmBox(
        "Удалить запись?",
        "Будет удалена вся история «" +
          s.name +
          "». Это действие нельзя отменить.",
        "Удалить",
        () =>
          save(
            list.filter((x) => x !== s),
            "Запись удалена",
          ),
        true,
      );
      break;
    case "settings":
      settings();
      break;
    case "theme":
      document.body.classList.toggle("dark");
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
      save([], "Теперь можно добавить свои платежи");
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
        "Напоминания",
        "<p>Первое неоплаченное списание каждой подписки с учётом срока напоминания. Для уведомлений вне приложения перенесите события в календарь.</p>" +
          btn(
            "ics",
            icon(CalendarPlus) + "В календарь устройства",
            "soft block",
          ) +
          (items.map(row).join("") || empty("Нет срочных платежей")),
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
          "Экспорт",
          "<p>В ближайшие 12 месяцев нет предстоящих платежей.</p>",
        );
        break;
      }
      confirmBox(
        "Календарь на 12 месяцев",
        "Событий — " +
          items.length +
          ". Файл ICS содержит названия и суммы. Напоминания на 09:00 по Москве зависят от календаря. Это разовая копия. Импортируйте в отдельный календарь и заменяйте его после изменений, чтобы избежать дублей.",
        "Скачать ICS",
        () => {
          download("rhythm.ics", calendarFile(items), "text/calendar");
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
    toast("Данные обновлены из другой вкладки");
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
if (
  $("link[rel=manifest]") &&
  location.protocol !== "file:" &&
  "serviceWorker" in navigator
)
  navigator.serviceWorker
    .register("./sw.js")
    .catch(() => toast("Офлайн-режим недоступен"));
