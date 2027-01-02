# Как помочь проекту / Contributing

Для сообщения об ошибке укажите устройство, браузер и минимальный пример с вымышленными суммами. Для идеи опишите, какое решение вы хотите принять с помощью приложения и что сейчас мешает. Не публикуйте личные данные, резервные копии, скриншоты реальных платежей или содержимое календаря.

For billing bugs, include the first date, interval, selected month, actions, expected total and observed total. Use synthetic data. Reports in English or Russian are welcome.

## Проверка изменений / Verification

1. Install dependencies with `npm ci`. Use Node.js 22 or newer.
2. Keep scheduling and amount calculations in `engine.js`. Add a regression case in `engine.test.js` for each calculation fix. Run `npm test`.
3. Run `npm run build` and serve `dist` locally. Test with a new browser profile. Confirm that marking, skipping and undoing a payment update the dashboard and calendar consistently.
4. For interface changes check 375, 768, 1024 and 1440 px. Use the demo for screenshots.
5. Explain the behavior change and the checks you ran in your pull request. Never commit personal exports or credentials.

## Выпуски / Releases

Перед публикацией запустите `npm run build`, `npm test` и `npm run check:release -- app vX.Y.Z` или `npm run check:release -- skill skill-vX.Y.Z`, подставив номер новой версии. Для каждой линейки выбирайте следующий номер исправления, функционального выпуска или несовместимого обновления. Существующие теги сохраняйте.

Run the release check before publishing. It compares the selected package version with the stable tags on origin and checks the built app version. Use the next patch, minor or major version in the relevant series. Keep existing release tags intact.
