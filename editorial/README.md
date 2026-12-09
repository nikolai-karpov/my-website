# Агентная редакция

Каноническая архитектура дополняет сайт: [протокол](AGENTS.md), [реестр](registry.json), [контракт](data-contract.md), [источники](sources.json), [индекс](INDEX.md). Редактор, ревьюер и дизайнер переиспользуются; новых параллельных ролей для них нет.

## Запуск

Требуются Node.js >=18 и Git, без новых зависимостей. Начало работы описано в [START.md](../START.md). Из корня checkout:

```bash
npm run editorial:check
npm run editorial:test
export EDITORIAL_PRIVATE_ROOT=/absolute/path/outside/all/public/checkouts
node scripts/editorial.mjs init
node scripts/editorial.mjs context
node scripts/editorial.mjs tools
node scripts/editorial.mjs route draft
node scripts/editorial.mjs validate
node scripts/editorial.mjs index
```

`init` создаёт пустой `data.json` и модели из шаблонов и сохраняет существующие файлы. Задайте `EDITORIAL_PRIVATE_ROOT` в локальной сессии. Рабочий каталог и резервные копии остаются на Mac вне публичных checkout. Версионирование ведётся в локальном Git без remote. Сессии без доступа к локальному Mac работают с публичной частью харнеса. Восстановление контекста и редакционное производство в такой сессии отмечаются `NOT RUN`.

## Адаптеры

[Codex](adapters/codex.md), [Kilo](adapters/kilo.md), [Cursor](adapters/cursor.md), [Hermes](adapters/hermes.md), [Grok](adapters/grok.md), [ChatGPT Work](adapters/chatgpt-work.md) и [Remote](adapters/mobile.md) используют один реестр и канонические роли. В новом клиенте с доступом к каталогу используйте `AGENTS.md` и текстовую активацию роли.

После изменения регистрации в реестре выполните `node scripts/editorial.mjs adapters-sync` и `node scripts/editorial.mjs public-index`. Проверка `adapters-check` обнаружит отсутствующий или изменённый указатель и лишний файл с меткой генератора. Правка самой инструкции роли применяется сразу при её следующем чтении. Редакционный CLI не зависит от модели или MCP.

## Проверки и публикация сайта

`npm run site:stage` собирает локальный `dist/site` только из tracked файлов и проверяет отсутствие редакционной инфраструктуры/приватных данных. `npm run site:check` проверяет уже собранный каталог, включая точный список и хеши файлов. Это не компиляция SCSS и не публикация. GitHub Pages загружает этот каталог; подготовленный PR не выполняет деплой. Регламент — [site-release](site-release.md).

По уточнению владельца HARNESS-001 ограничен GitHub. Другие хостинги не изменяются и не проверяются в live-режиме; безопасность их действующих публикаций этой реализацией не подтверждается.

Старые публичные материалы не становятся конфиденциальными от удаления из артефакта сайта: история Git остаётся доступной. Источники с внутренними сведениями и ранее закоммиченные черновики требуют отдельного решения по очистке истории/раскрытию. Harness не удаляет их автоматически.
