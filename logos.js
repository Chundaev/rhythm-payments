// Stable keys, not labels or image data, are stored in payment records.
export const brands = [
  ["yandex-plus", "Яндекс Плюс", "Yandex Plus", "яндекс+", "yandex+"],
  ["yandex-music", "Яндекс Музыка", "Yandex Music", "я музыка"],
  ["kinopoisk", "Кинопоиск", "Kinopoisk", "кинопоиск hd"],
  ["vk", "ВКонтакте", "VK", "вк", "vkontakte"],
  ["vk-video", "VK Видео", "VK Video", "вк видео"],
  ["ivi", "Иви", "Ivi"],
  ["okko", "Okko", "Okko", "окко"],
  ["wink", "Wink", "Wink", "винк"],
  ["kion", "КИОН", "KION"],
  ["kion_music", "КИОН Музыка", "KION Music", "мтс музыка"],
  ["zvuk", "Звук", "Zvuk", "сберзвук"],
  ["yandex-book", "Яндекс Книги", "Yandex Books", "букмейт", "bookmate"],
  ["ozon", "Ozon", "Ozon", "озон"],
  ["wildberries", "Wildberries", "Wildberries", "вб", "wb", "вайлдберриз"],
  ["sber", "Сбер", "Sber", "сбербанк", "сберпрайм", "sberbank", "sberprime"],
  ["t-bank", "Т-Банк", "T-Bank", "тинькофф", "tinkoff", "тиньков"],
  ["alfa-bank", "Альфа-Банк", "Alfa Bank", "альфа"],
  ["vtb", "ВТБ", "VTB"],
  ["mts", "МТС", "MTS"],
  ["beeline", "Билайн", "Beeline"],
  ["megafon", "МегаФон", "MegaFon"],
  ["t2", "t2", "t2", "теле2", "tele2", "т2"],
  ["yota", "Yota", "Yota", "йота"],
  ["rostelecom", "Ростелеком", "Rostelecom"],
  ["yandex-360", "Яндекс 360", "Yandex 360"],
  ["yandex-disk", "Яндекс Диск", "Yandex Disk"],
  ["google-drive", "Google Диск", "Google Drive", "гугл диск"],
  ["claude", "Claude", "Claude", "anthropic", "клод"],
  ["gemini", "Gemini", "Gemini", "джемини"],
  ["deepseek", "DeepSeek", "DeepSeek", "дипсик"],
  ["giga-chat", "GigaChat", "GigaChat", "гигачат"],
  ["cursor", "Cursor", "Cursor", "курсор"],
  ["perplexity", "Perplexity", "Perplexity"],
  ["canva", "Canva", "Canva", "канва"],
  ["tilda", "Tilda", "Tilda", "тильда"],
  ["zoom", "Zoom", "Zoom", "зум"],
];
export const services = [
  ["netflix", "Netflix", "Netflix", "нетфликс"],
  ["spotify", "Spotify", "Spotify", "спотифай"],
  ["chatgpt", "ChatGPT", "ChatGPT", "openai", "чатгпт", "чат джипити"],
  ["telegram", "Telegram", "Telegram", "телеграм", "телеграмм", "тг"],
  ["youtube", "YouTube", "YouTube", "ютуб", "ютюб"],
  ["figma", "Figma", "Figma", "фигма"],
  ["icloud", "iCloud", "iCloud", "айклауд"],
  ["apple", "Apple", "Apple", "эппл"],
  ["notion", "Notion", "Notion", "ноушен"],
  ["adobe", "Adobe", "Adobe", "адоб"],
];
export const basics = [
  ["wifi", "Интернет", "Internet", "wifi", "wi-fi"],
  [
    "home",
    "Жильё",
    "Housing",
    "аренда",
    "ипотека",
    "квартира",
    "rent",
    "mortgage",
  ],
  ["phone", "Телефон", "Mobile", "связь", "phone"],
  ["power", "ЖКХ", "Utilities", "свет", "вода", "электричество", "electricity"],
  ["car", "Транспорт", "Transport", "авто", "машина", "car"],
  ["gym", "Фитнес", "Fitness", "зал", "gym", "спорт"],
  ["study", "Обучение", "Education", "курсы", "школа", "school", "courses"],
  ["health", "Здоровье", "Health", "медицина", "medical"],
  ["card", "Кредит", "Loan", "рассрочка", "кредитка", "installment"],
  ["cloud", "Облако", "Cloud", "хранение", "storage"],
];
export const choices = [...services, ...brands, ...basics];
const normalize = (text) =>
  text
    .toLowerCase()
    .replace(/ё/g, "е")
    .replace(/[^\p{L}\p{N}+]+/gu, " ")
    .trim();
const aliases = choices
  .flatMap(([id, ...labels]) =>
    [...new Set(labels.map(normalize))].map((alias) => ({ id, alias })),
  )
  .sort((a, b) => b.alias.length - a.alias.length);
export function matchLogo(name) {
  const text = " " + normalize(name) + " ";
  const match = aliases.find(
    ({ alias }) =>
      text.includes(" " + alias + " ") ||
      (alias.length >= 4 && text.includes(" " + alias + "+ ")),
  );
  return match?.id;
}
export function findLogos(query) {
  const term = normalize(query).replaceAll(" ", "");
  return choices.filter(([, ...labels]) =>
    labels.some((label) => normalize(label).replaceAll(" ", "").includes(term)),
  );
}
const keys = new Set(choices.map(([id]) => id));
export function validLogo(id) {
  return id === undefined || id === "initial" || keys.has(id);
}
