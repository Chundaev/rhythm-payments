# Ритм в ChatGPT и Codex · Rhythm in chat

[Исходник навыка / Skill source](plugins/rhythm/skills/rhythm-payments/SKILL.md) · [Скачать навык / Download skill](https://raw.githubusercontent.com/Chundaev/rhythm-payments/main/downloads/rhythm-payments.zip) · [Открыть Ритм / Open Rhythm](https://rhythm-payments.chundaev.chatgpt.site/)

Навык работает с текстом и резервными копиями. Подключение к банку, сервер MCP и ключ API не нужны. Для проверки и создания файлов нужен Python 3.9+ без внешних библиотек. Без выполнения кода доступен разбор небольших списков в чате.

## Установка в ChatGPT

**Если доступен раздел Skills.** Скачайте ZIP навыка по ссылке выше и проверьте содержимое. Откройте **Plugins → Skills → Add → Upload from your computer**, выберите архив и дождитесь проверки. Доступность зависит от плана, роли и настроек рабочего пространства. [Справка OpenAI](https://help.openai.com/en/articles/20001066-skills-in-chatgpt)

**Импорт из GitHub для администратора рабочего пространства.** В [Admin Console](https://admin.openai.com/) выберите рабочее пространство, затем **Plugins → Add → Import marketplace**. В поле Source вставьте `https://github.com/Chundaev/rhythm-payments`. Поле Path оставьте пустым. Для обновлений используйте ветку main, для фиксации версии укажите тег `skill-v1.0.0`. Проверьте результат импорта и доступ участников. Пакет rhythm включает один навык. [Инструкция OpenAI](https://help.openai.com/en/articles/20001504)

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

## Что попробовать

- «Ритм, создай план с нуля. Интернет 850 ₽ ежемесячно с 31 января 2027, облако 12 USD раз в четыре недели с 5 февраля 2027. Покажи план на три месяца и дай JSON для импорта».
- «Проверь приложенную копию. Сколько осталось заплатить в этом месяце по каждой валюте? Что просрочено?»
- «Отметь счёт за интернет за 31 января 2027 оплаченным на 830,50 ₽. Сохрани остальные записи и верни обновлённый файл».

Веб-приложение хранит список в браузере. Для изменения существующего списка скачайте в настройках копию JSON и приложите актуальный файл в чат. Файл содержит названия платежей, псевдонимы счетов и заметки. Делитесь только тем, что готовы передать в чат. Для примеров используйте вымышленные данные.

Для переноса ответа обратно сохраните исходный файл отдельно и выберите **Настройки → Восстановить из копии**. Импорт заменяет список целиком. В новом чате используйте последнюю версию файла. Навык не проводит платежи и не отменяет услуги у провайдеров.

## English

Use one installation route above. In ChatGPT, if your workspace supports skill uploads, download the skill ZIP and use **Plugins → Skills → Add → Upload from your computer**. Workspace administrators can instead import the GitHub repository under **Admin Console → Plugins → Add → Import marketplace**. Use the repository root and leave Path empty. For Codex use the skill-installer prompt or both CLI commands above.

Try “Create a new plan for home internet at 45 USD monthly from 2027-01-31. Show the next three months and give me an importable Rhythm JSON backup.”

The helper requires Python 3.9+ and only the standard library. The skill has no access to browser storage. Export a backup from Settings and attach it only if you are comfortable sharing the included records and notes with your chat provider. Keep the original file safe. Restore replaces your full list. No bank, provider, server or background access is required.
