# Ритм · Rhythm

A local-first subscription and recurring bill tracker with a Russian interface. See what is still due, confirm the actual amount of a bill, and take a 12-month payment calendar with you. No registration, bank connection, analytics or remote font requests.

![Демонстрационный обзор](overview.png)

## Начало работы

1. Соберите проект по инструкции ниже. Откройте страницу и нажмите «Добавить». Первое сохранение личной записи автоматически уберёт демонстрационные примеры.
2. Укажите ближайшую дату оплаты. Для пробного периода укажите день первого платного списания и цену продления. Счёт обозначайте псевдонимом. Не вводите номера карт и пароли.
3. Откройте платёж в обзоре или календаре. Подтвердите фактическую сумму или пропустите одно списание. Чтобы исправить отметку, откройте её в календаре.
4. В разделе «Подписки» можно изменить тариф, посмотреть историю или установить последний день начислений. Отменить услугу нужно у её поставщика.
5. Нажмите на колокольчик, чтобы посмотреть ближайший неоплаченный счёт по каждому графику с учётом срока напоминания. Для внешних уведомлений скачайте ICS и импортируйте в отдельный календарь. Это снимок на год, без синхронизации. Напоминания на 06:00 UTC зависят от поддержки VALARM вашим календарём.

## Как считаются деньги

- Остаток за месяц равен сумме всех неотмеченных списаний этого месяца. Общая сумма равна остатку плюс подтверждённые суммы. Пропущенные платежи исключены. Прошедшая дата сама по себе не подтверждает оплату.
- Если в январе планировались 500 и 800 ₽, а первый платёж фактически составил 470 ₽, итог равен 470 + 800 = 1 270 ₽. Осталось 800 ₽. При оплате заранее сумма относится к месяцу по графику.
- Изменение цены в подписке затрагивает все неотмеченные даты. Подтверждённые суммы сохраняются. После первой отметки валюта и периодичность фиксируются. Для смены завершите график и создайте другой.
- График с 31 января даст 28 или 29 февраля, затем 31 марта. Интервал четыре недели всегда равен 28 дням. Последний день включён.
- Каждый итог относится к одной выбранной валюте. Конвертации по условному курсу нет.

## Build and test

Use Node.js 22+ and npm. Python is only needed for the example static server.

```sh
npm ci
npm test
npm run build
python3 -m http.server 3000 --directory dist
```

Open http://localhost:3000. Host the contents of dist on a dedicated HTTPS origin to install as a PWA. After the first successful load the service worker caches the application shell for offline use. The standalone Rhythm.html includes the application and fonts. Local file permissions and storage vary between browsers. Use HTTP or HTTPS for consistent storage.

## Privacy and limitations

Local storage belongs to a single browser profile and origin. Clearing site data, private browsing or losing the device can remove your records. Use Settings to download a JSON backup before moving or clearing data. Restore replaces the current list after confirmation. Backups and ICS files are unencrypted. Keep them private. Calendar exports contain names and amounts. There is no background payment detection or server-side push.

## Contributing

Run the tests and include a minimal example with synthetic amounts and dates when reporting bugs. Do not attach real billing records. Scheduling logic lives in engine.js, application views in app.js.

MIT for original code. Manrope, Lucide and Simple Icons are covered by THIRD-PARTY.txt. Brand marks belong to their owners. Demo prices are fictional.
