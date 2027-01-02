# Как помочь проекту / Contributing

Для сообщения об ошибке укажите устройство, браузер и минимальный пример с вымышленными суммами. Для идеи опишите, какое решение вы хотите принять с помощью приложения и что сейчас мешает. Не публикуйте личные данные, резервные копии, скриншоты реальных платежей или содержимое календаря.

For billing bugs, include the first date, interval, selected month, actions, expected total and observed total. Use synthetic data. Reports in English or Russian are welcome.

## Проверка изменений / Verification

1. Install dependencies with `npm ci`. Use Node.js 24 or newer.
2. Keep scheduling and amount calculations in `engine.js`. Add a regression case in `engine.test.js` for each calculation fix. Run `npm test`.
3. Run `npm run build` and serve `dist` locally. Test with a new browser profile. Confirm that marking, skipping and undoing a payment update the dashboard and calendar consistently.
4. For interface changes check 375, 768, 1024 and 1440 px. Use the demo for screenshots.
5. Explain the behavior change and the checks you ran in your pull request. Never commit personal exports or credentials.

## Выпуски / Releases

Перед публикацией запустите `npm run build`, `npm test` и `npm run check:release -- app vX.Y.Z` или `npm run check:release -- skill skill-vX.Y.Z`, подставив номер новой версии. Пока проект на раннем этапе, увеличивайте только третью часть номера на единицу. После 1.4.0 идут 1.4.1, 1.4.2 и далее. Для изменения первых двух частей номера нужно отдельное решение сопровождающего. Версии приложения и навыка независимы. Объединяйте связанные изменения в один выпуск. Для промежуточных сборок используйте коммиты без новых тегов и релизов. Существующие теги сохраняйте.

Run the release check before publishing. It compares the selected package version with the stable tags on origin and checks the built app version. Only increment the patch number by one in each independent release series. After 1.4.0 comes 1.4.1. Group related changes in one release. Keep intermediate builds as commits without release tags. Major and minor changes require a separate maintainer decision. Keep existing release tags intact.
