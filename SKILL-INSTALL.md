# Ритм в ChatGPT и Codex · Rhythm in chat

[Исходник навыка / Skill source](plugins/rhythm/skills/rhythm-payments/SKILL.md) · [Скачать навык / Download skill](https://raw.githubusercontent.com/Chundaev/rhythm-payments/skill-v1.1.0/downloads/rhythm-payments.zip) · [Открыть Ритм / Open Rhythm](https://rhythm-payments.chundaev.chatgpt.site/)

**Веб-приложение и навык «Ритма» бесплатны.** Для работы в браузере не нужен аккаунт ChatGPT. Доступ к самому ChatGPT, Codex и установке навыков зависит от вашего тарифа и настроек рабочего пространства.

Версия 1.1.0 работает с текстом, скриншотами в чатах с поддержкой изображений и копиями JSON. Выберите один способ установки ниже. Подключение к банку, сервер MCP и ключ API не нужны. Для проверки и создания файлов нужен Python 3.9+ без внешних библиотек. Без выполнения кода доступен разбор небольших списков в чате.

## Установка в ChatGPT

[OpenAI](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) указывает Business, Enterprise, Healthcare и Edu с учётом настроек рабочего пространства. Если у вас нет вкладки Skills или кнопки загрузки, [перейдите к примеру без установки](#если-раздела-skills-нет).

**Если доступен раздел Skills.** Скачайте ZIP навыка по ссылке выше и проверьте содержимое. Откройте **Plugins → Skills → Add → Upload from your computer**, выберите архив и дождитесь проверки. Доступность зависит от плана, роли и настроек рабочего пространства. [Справка OpenAI](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)

**Импорт из GitHub для администратора рабочего пространства.** В [Admin Console](https://admin.openai.com/) выберите рабочее пространство, затем **Plugins → Add → Import marketplace**. В поле Source вставьте `https://github.com/Chundaev/rhythm-payments`. Поле Path оставьте пустым. Для обновлений используйте ветку main, для фиксации версии укажите тег `skill-v1.1.0`. Проверьте результат импорта и доступ участников. Пакет rhythm включает один навык. [Инструкция OpenAI](https://help.openai.com/en/articles/20001504)

## Если раздела Skills нет

[Откройте демо](https://rhythm-payments.chundaev.chatgpt.site/) для ведения списка. Для разовой проверки скопируйте этот запрос в обычный чат. Он содержит только вымышленные данные.

```text
Составь график платежей на 2027 год. Интернет стоит 850 ₽ ежемесячно с 15 января, кино — 399 ₽ каждые 28 дней с 8 января. Сегодня 5 января. Все платежи пока впереди. Покажи, что придётся оплатить до 15 января, сам день зарплаты не включай. Перечисли все даты списаний за кино и найди месяц с двумя платежами. Сколько я сэкономлю за год, если с 8 января кино будет стоить 199 ₽ за те же 28 дней? Покажи формулу.
```

**Проверьте ответ.** До зарплаты нужно 399 ₽. В апреле кино оплачивается дважды, 2 и 30 числа. За 2027 год будет 13 списаний. Экономия составит 13 × (399 − 199) = 2 600 ₽. Обычный запрос не устанавливает навык, не запускает его проверку файлов и не получает доступ к браузеру.

## Установка отдельного навыка в Codex

Отправьте Codex команду

```text
$skill-installer Install https://github.com/Chundaev/rhythm-payments/tree/main/plugins/rhythm/skills/rhythm-payments
```

Или установите тот же навык через каталог репозитория в Codex CLI. Достаточно одного способа.

```sh
codex plugin marketplace add https://github.com/Chundaev/rhythm-payments.git
codex plugin add rhythm@rhythm-tools
```

## Первый запуск

1. Откройте новый чат с подключённым навыком и отправьте «Ритм, запусти встроенный пример за 2027 год. Покажи, на чём можно сэкономить до зарплаты и за год». Ожидается 200 ₽ до зарплаты и 2 600 ₽ за год. [Даты и арифметика](README.md#попробуйте-в-чате-без-личных-данных).
2. Для своих данных отправьте «Создай новый план. Интернет 850 ₽ ежемесячно с 31 января 2027, облако 12 USD раз в четыре недели с 5 февраля 2027. Покажи первые три месяца и верни JSON». Если уже пользуетесь сайтом, начните со своей копии из **Настройки → Скачать копию JSON**.
3. Для скриншота скройте номера карт, адреса и идентификаторы. Попросите «Покажи черновик, отметь, где непонятны дата, валюта или периодичность. Проверь совпадения с моим списком». Проверьте сумму продления и дату первого платного дня. Подтвердите только нужные строки.
4. Для проверки экономии укажите дату зарплаты и приоритеты. Например, «Зарплата 15 февраля 2027. Интернет обязателен. Проверь похожие сервисы. Сколько сэкономлю до зарплаты и за год, если с 5 февраля отказаться от облака? Список пока не меняй». День зарплаты выводится отдельно. Результат зависит от условий отмены у поставщика.
5. Чтобы записать оплату, отправьте «Интернет за 31 января 2027 оплачен, сумма 830,50 ₽. Сохрани остальные записи и верни новую копию». Проверьте историю и скачайте файл.

## Как продолжить в другом чате

- **ChatGPT.** В личном проекте можно добавить последнюю копию в файлы проекта, если этот режим доступен. В новом чате того же проекта назовите конкретный файл и попросите сверить последнюю оплату. После изменений обновите файл проекта вручную. Если файл недоступен, приложите его снова. [Справка о проектах](https://help.openai.com/en/articles/10169521-projects-in-chatgpt).
- **Codex с постоянной папкой.** Выберите отдельную закрытую папку вне Git. Укажите её при первом запуске и в будущих сеансах. Попросите «Используй эту папку для версий Ритма, открой последнюю копию и покажи номер версии». Запись с устаревшим номером блокируется. [Команды и пример](plugins/rhythm/skills/rhythm-payments/references/usage.md#continue-across-sessions).
- **Браузер.** Перед переносом сохраните исходный список отдельно. Затем выберите **Настройки → Восстановить из копии**. Импорт заменит список целиком. Если после экспорта вы меняли список на сайте, сначала скачайте свежую версию и перенесите изменения в неё.

Браузер и чат не синхронизируются автоматически. Копии содержат незашифрованные названия, суммы, псевдонимы счетов и заметки. Передавайте в чат только те данные, которыми готовы поделиться. Навык не проводит платежи и не отключает услуги у поставщика.

## English

**The Rhythm web app and skill are free.** You can use the web app without ChatGPT. Access to ChatGPT, Codex and skill uploads depends on your plan and workspace settings.

[OpenAI lists](https://help.openai.com/en/articles/20001066-skills-in-chatgpt) eligible Business, Enterprise, Healthcare and Edu workspaces. If the Skills tab or uploads are unavailable, [use the browser demo](https://rhythm-payments.chundaev.chatgpt.site/) or paste the following fictional example into a regular chat.

```text
Today is January 5, 2027. Internet is paid for January. The movie club charges $12 every 28 days from January 8. Cloud storage starts January 18 at $9 monthly and mobile service starts January 31 at $24 monthly. How much is due before January 15, excluding payday? List every movie renewal in 2027. Which month has two charges? Calculate annual savings if each 28-day cycle costs $8 from the start.
```

Check for $12 before payday, two April charges on April 2 and April 30, and 13 × ($12 − $8) = $52 saved in 2027. This standalone prompt does not install the skill or run its backup validator.

[Download the standalone skill ZIP](https://raw.githubusercontent.com/Chundaev/rhythm-payments/skill-v1.1.0/downloads/rhythm-payments.zip). If available, use **Plugins → Skills → Add → Upload from your computer** in ChatGPT. Availability depends on your plan, role and workspace settings. Workspace admins can use **Admin Console → Plugins → Add → Import marketplace** with source `https://github.com/Chundaev/rhythm-payments`, empty Path and optional tag `skill-v1.1.0`. In Codex use the skill-installer prompt or both CLI commands above. Choose one route.

1. Ask “Run the bundled 2027 example and show my savings before payday and for the year.” Expect 200 RUB and 2,600 RUB respectively. [Check the math](README.en.md#try-a-forecast-without-sharing-personal-data).
2. Type your own list, attach a redacted screenshot in a vision-enabled chat or export your latest JSON from Settings. Check renewal dates and prices before confirming the draft.
3. Ask “What is due before January 15, 2027? Keep internet. Show the effect of dropping the movie plan from January 5 without editing my history.”
4. Record payments by scheduled date and actual amount. Save the verified JSON. Use the latest file in a private ChatGPT project or attach it next time. Update project files manually. For persistent clients see [versioned folders](plugins/rhythm/skills/rhythm-payments/references/usage.md#continue-across-sessions).

Python 3.9+ with only the standard library is needed for verified calculations and files. Without it the chat can estimate small lists. Plaintext backups include notes and account nicknames. Share only what you intend to send. Browser data stays separate. Save a copy first because Restore replaces the full list. Cancel subscriptions with the provider.
