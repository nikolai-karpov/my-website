# HARNESS-001 — отчёт оркестратору

Дата: 2026-12-02. Репозиторий: https://github.com/nikolai-karpov/my-website . База: `647652c50f0cb5f3138a01de1cf3c5c67918975f`. Рабочая ветка: `editorial/harness-init` (локальная). Реализация: `04e2169302e58ab022942e615692da169433b69a`. Merge и публикация не выполнялись.

## Полномочия и результат доставки

| Операция | Фактический результат |
|---|---|
| GitHub read / clone | PASS: репозиторий клонирован, полная история доступна |
| Metadata | admin/push=true; это права пользователя, не доказательство scope интеграции |
| GitHub connector create_branch | FAIL: 403 Resource not accessible by integration |
| Локальные branch/files/commits | PASS: editorial/harness-init, файлы и commit созданы |
| Git push | FAIL: could not read Username; terminal prompts disabled; gh auth status также не авторизован |
| Браузер | GitHub открыт, сессия не авторизована; секреты не запрашивались; никаких изменений через UI |
| Remote branch / PR | NOT CREATED: нет опубликованного head, поэтому корректной ссылки на рабочую удалённую ветку/PR нет |

Безопасные доступные способы записи проверены; ограничения авторизации не обходились. Подготовлен fallback: format-patch, полный комплект изменённых файлов, apply-инструкция и готовый текст PR. Коммиты пока только локальные; после применения `git am` SHA может отличаться. main не изменён.

## Аудит существующей системы

Канонические роли найдены в docs/roles/editor.md, reviewer.md, web-designer.md; их содержание сохранено и расширено ссылкой на editorial. Существующий конвейер Copywriter → Humanizer → Article Reviewer сохранён. Исправлена валидность YAML description у этих трёх навыков без изменения текстовых инструкций. Корневой AGENTS.md уже выполнял routing; добавлен вход в редакционную область.

Каноническая структура docs/roles/ + .agents/skills/ сохранена. Упомянутые в AGENTS.md регистрации .kilo/agents/ отсутствовали в tracked Git, вся .kilo/ игнорировалась. Созданы только семь безопасных файлов-указателей mode: all и узкие gitignore-исключения; локальное состояние Kilo по-прежнему не отслеживается.

Источники проверены по карте editorial/sources.json: ABOUT_ME.md, career-profile, старое и актуальное резюме, for-website-cases, cases/, публикации, Habr/VC-материалы и webinars/. docs/resume.md явно устарел; актуальность резюме уточняется через resume/VERSION.md и resume/Nikolai_Karpov_Resume.md. ABOUT_ME и карьерный профиль содержат помеченные внутренние сведения: в новые публичные реестры они не копировались. В cases/ смешаны авторские и мировые кейсы; мировые исследования не доказывают опыт автора. Наличие черновика в public Git не делает его согласованным для нового раскрытия. Есть расхождения между карьерным каноном и более поздними решениями конкретной статьи — нужен article-scoped source revision, а не автоматическое перезаписывание истории.

Ранее действовали статическая HTML/CSS/JS-публикация, GitHub Pages с загрузкой всего корня, Python-проверки карьерного комплекта и Playwright. Специального редакционного реестра, приватного checkpoint и проверяемых переходов не было. Общее управление памятью в учебных материалах не было рабочим editorial storage. По последнему указанию владельца изменения ограничены GitHub; конфигурация другого хостинга возвращена точно к базе и больше не изменялась.

## Архитектура и полномочия

Реестр editorial/registry.json — единственный источник routing, ролей, skill-связей, pipeline и переходов. Четыре новые роли: chief-editor, expertise-analyst, researcher, content-analyst. Три расширенные: editor, reviewer, web-designer. Дизайнер сохраняет согласованный смысл, независимый ревьюер не редактирует свой черновик. Главный редактор выдаёт брифы и интегрирует результаты; один писатель на артефакт, общая атомарная блокировка data.json, assignments/write_sets в checkpoint. Независимые чтения/исследования могут выполняться параллельно; конфликтующие записи интегрируются последовательно.

Приватные данные подключаются через внешний EDITORIAL_PRIVATE_ROOT. Путь внутри checkout или через symlink обратно в него отвергается. Файлы создаются 0600, root 0700, запись data.json атомарная. Ни private repo, ни облачный постоянный том не создавались. Долговременность и backup обеспечивает существующее подключённое хранилище; scratch учебного теста не объявлен постоянной памятью.

В public Git — безопасная инфраструктура, карта путей, пустые модели и шаблоны. Рабочие sources/facts/items/series/memory/decisions/sessions хранятся приватно. Банк идей и контент-план — разные состояния items, без дополнительной дублирующей БД. Голос, позиционирование, аудитория и рубрики оставлены unconfirmed, пустые: авторские предпочтения не выдумывались.

Факты имеют точный locator/revision/evidence, статус и отдельное право раскрытия. Текст связан с facts маркерами; семантическую полноту проверяет независимый агент. Hash связывает title, channel, draft, claims и использованные доказательства с review и owner approval. Для published требуется отдельное разрешение отправки и наблюдённый URL. CLI не содержит сетевых вызовов или отправки в Telegram/Habr/VC. Проверка структуры не аутентифицирует человека: ложные approvals запрещены протоколом, а не криптографически невозможны.

GitHub Pages теперь загружает только dist/site из tracked публичных файлов. Есть preflight, запрет symlink и runtime-маркеров, сверка списка/хешей, сохранности существующих публичных href/src/url. Инъекция постороннего файла выявляется тестом. Существующие статические страницы не менялись. Прошлые чувствительные файлы в Git-истории автоматически не удалялись.

## Навыки и инструменты

Десять новых skills: expertise-extract, author-interview, author-voice, series-manager, channel-adapt, fact-provenance, editorial-memory, editorial-brief, publication-analytics, semantic-dedup. У каждого есть назначение, активация, вход, алгоритм, выход, ограничения, критерии. Три исходных навыка переиспользуются. Рабочая семантическая дедупликация — задача агента; инструмент блокирует точный thesis+channel и даёт кандидатов между каналами.

`scripts/editorial.mjs`: check, public-index, route, init, validate, context, index, hash, transition, memory-propose, lock/unlock. Проверяет ID/поля/ссылки/статусы/переходы/источники/актуальность ревью/решения памяти/модели. `scripts/stage-public-site.mjs`: сборка и проверка публичного артефакта. `scripts/editorial.test.mjs`: 15 проверок. Зависимостей не добавлено; используется Node.js проекта. JSON контракты и схемы полей описаны в editorial/data-contract.md; обычная JSON Schema-библиотека не вводилась ради малого offline-инструмента.

## Запуск главного редактора

Общие первые команды из корня checkout:

```bash
npm run editorial:check
npm run editorial:test
export EDITORIAL_PRIVATE_ROOT=/absolute/private/path/outside/public/checkouts
node scripts/editorial.mjs init
node scripts/editorial.mjs context
```

Промпт: «Главный редактор: прочитай AGENTS.md, docs/AGENTS.md, editorial/AGENTS.md, editorial/registry.json и docs/roles/chief-editor.md. Восстанови подключённый private checkpoint, назови goal, active item, write sets и next_action. Продолжи доступную работу; публикацию не выполняй без отдельного согласования точной версии».

| Среда | Адаптер и действие |
|---|---|
| Codex | editorial/adapters/codex.md; открыть checkout ветки, подтвердить фактически прочитанные пути, выполнить context |
| ChatGPT Work | editorial/adapters/chatgpt-work.md. По решению владельца приватные данные и восстановление сессии остаются на локальном Mac. Облачная сессия использует публичные материалы |
| Kilo Code | editorial/adapters/kilo.md; выбрать chief-editor из .kilo/agents/chief-editor.md, mode: all; проверить появление в UI |

Адаптеры — ссылки на канон, не копии ролей. В этой среде live-обнаружение ролей интерфейсами Kilo/Codex/Work не проверено; файлы не представлены как установленный персональный плагин.

## Приёмочные сценарии

| № | Сценарий | Результат и фактическое свидетельство |
|---|---|---|
| 1 | Новая сессия загружает инструкции | PASS: свежий агент context_restore без истории прочитал канон и восстановил checkpoint; UI конкретных клиентов NOT RUN |
| 2 | Главный редактор выбирает исполнителей | PASS: route expertise/draft/feedback в учебном прогоне и автотест 02 |
| 3 | Извлечение знаний из кейса | PASS: один bounded author_reported fact из hr-n8n-agent.html:157–164; источник/ревизия/ограничения сохранены приватно |
| 4 | Черновик по источникам | PASS для закрытого draft: канонический конвейер выполнен последовательно; не заявлена независимая верификация portfolio self-report или готовность к публикации |
| 5 | Ревьюер видит неподтверждённое | PASS: другой агент выявил выдуманные гарантию доступности и экономию в синтетическом тексте, указал основания |
| 6 | Отзыв становится предложением памяти | PASS: MEM-FALLBACK остался proposed, не утверждённым правилом |
| 7 | Новая сессия восстанавливает работу | PASS: свежий агент восстановил SESSION-ACCEPTANCE, POST-FALLBACK, draft, next_action, ограничения; 26 версий и обе source revisions совпали |
| 8 | Существующая обвязка сайта | PASS в статической/CLI-области: исходный конвейер, 621 файл, bundle verify, 10 regression, CSS lint. Legacy build FAIL на отсутствующем в базе SCSS; browser assertions NOT RUN |
| 9 | Внутренние материалы вне public artifact | PASS для GitHub export: список/хеши/ссылки/запреты и негативный injection test. Другие хостинги вне текущего scope |
| 10 | Автопроверки | PASS: 15/15, harness integrity, 13 YAML frontmatter, export/check, diff check |

Учебный draft не публиковался, полный архивный semantic dedup не выполнялся. Независимое ревью учебного готового draft — NOT RUN; отдельно выполнен negative reviewer-сценарий и независимый аудит реализации. Измерений workflow/SLA/экономики не было. Реальные агрегированные метрики не предоставлены — эффективность публикаций NOT RUN. Подробные безопасные результаты: editorial/evidence/automated-checks.json, agent-acceptance.json, bundle-ui.json.

## Независимое ревью реализации

Ревьюер проверил исходники, diff, негативные примеры и исправления; блокирующих замечаний после исправлений не осталось. Исправлены YAML-описания навыков, undefined draft в hash, привязка заголовка к approval, соответствие owner decision и memory status, diagnostics повреждённых shapes, фильтр публичных ресурсов, порядок checkpoint с разными timezone. Финальная небольшая дельта validateWorkspace/context также проверена независимо.

## Следующий этап и ограничения

1. В авторизованном GitHub checkout применить patch, проверить diff/тесты, push рабочей ветки и создать PR. Не делать merge автоматически.
2. Подключить существующее постоянное приватное хранилище и проверить сохранность/backup. Нового private repo нет.
3. Главному редактору провести короткое интервью: цель Telegram, аудитория, рубрики, частота и 2–3 согласованных образца голоса. Сначала подтвердить модели, затем выбрать первую серию; не начинать массовую генерацию с unconfirmed позиционированием.
4. Выбрать один кейс с разрешённым раскрытием, завершить отдельное независимое ревью, получить согласование точного текста и лишь затем публиковать вручную. Метрики с источником и окном наблюдения добавить после фактического выпуска.
5. Отдельно решить судьбу прежних чувствительных/неопубликованных файлов в публичной Git-истории; новая инфраструктура не исправляет прошлое раскрытие. Никакого удаления истории без отдельного поручения.
6. Отдельная техническая задача: привести устаревший SCSS build к текущему сайту; live UI и deploy повторить в среде с браузером/авторизацией.

## Точные пути созданных и изменённых файлов

A — создан, M — изменён. Пути от корня репозитория. Следующий коммит добавляет сам отчёт и безопасные результаты агентной приёмки.

| Статус | Путь |
|---|---|
| M | `.agents/skills/article-reviewer/SKILL.md` |
| A | `.agents/skills/author-interview/SKILL.md` |
| A | `.agents/skills/author-voice/SKILL.md` |
| A | `.agents/skills/channel-adapt/SKILL.md` |
| M | `.agents/skills/copywriter/SKILL.md` |
| A | `.agents/skills/editorial-brief/SKILL.md` |
| A | `.agents/skills/editorial-memory/SKILL.md` |
| A | `.agents/skills/expertise-extract/SKILL.md` |
| A | `.agents/skills/fact-provenance/SKILL.md` |
| M | `.agents/skills/humanizer/SKILL.md` |
| A | `.agents/skills/publication-analytics/SKILL.md` |
| A | `.agents/skills/semantic-dedup/SKILL.md` |
| A | `.agents/skills/series-manager/SKILL.md` |
| A | `.github/workflows/editorial.yml` |
| M | `.github/workflows/pages.yml` |
| M | `.gitignore` |
| A | `.kilo/agents/chief-editor.md` |
| A | `.kilo/agents/content-analyst.md` |
| A | `.kilo/agents/editor.md` |
| A | `.kilo/agents/expertise-analyst.md` |
| A | `.kilo/agents/researcher.md` |
| A | `.kilo/agents/reviewer_editor.md` |
| A | `.kilo/agents/web-designer.md` |
| M | `AGENTS.md` |
| M | `docs/AGENTS.md` |
| A | `docs/reports/HARNESS-001.md` |
| A | `docs/roles/chief-editor.md` |
| A | `docs/roles/content-analyst.md` |
| M | `docs/roles/editor.md` |
| A | `docs/roles/expertise-analyst.md` |
| A | `docs/roles/researcher.md` |
| M | `docs/roles/reviewer.md` |
| M | `docs/roles/web-designer.md` |
| A | `editorial/AGENTS.md` |
| A | `editorial/INDEX.md` |
| A | `editorial/README.md` |
| A | `editorial/acceptance.md` |
| A | `editorial/adapters/chatgpt-work.md` |
| A | `editorial/adapters/codex.md` |
| A | `editorial/adapters/kilo.md` |
| A | `editorial/data-contract.md` |
| A | `editorial/evidence/agent-acceptance.json` |
| A | `editorial/evidence/automated-checks.json` |
| A | `editorial/evidence/bundle-ui.json` |
| A | `editorial/policy.md` |
| A | `editorial/registry.json` |
| A | `editorial/site-release.md` |
| A | `editorial/sources.json` |
| A | `editorial/templates/analytics.md` |
| A | `editorial/templates/audience.json` |
| A | `editorial/templates/brief.md` |
| A | `editorial/templates/positioning.json` |
| A | `editorial/templates/publication.md` |
| A | `editorial/templates/review.md` |
| A | `editorial/templates/rubrics.json` |
| A | `editorial/templates/session.md` |
| A | `editorial/templates/voice.json` |
| A | `editorial/templates/workspace.json` |
| M | `package.json` |
| A | `scripts/editorial.mjs` |
| A | `scripts/editorial.test.mjs` |
| A | `scripts/stage-public-site.mjs` |
