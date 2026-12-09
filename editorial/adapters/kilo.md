# Kilo Code и CLI

Откройте корень в Kilo Code или выполните `kilo .` в корне. Напишите «Прими роль главного редактора» или выберите `chief-editor` из списка. Идентификатор Kilo `reviewer_editor` загружает каноническую роль `reviewer`.

- **Автоматически** — `AGENTS.md`, регистрации `.kilo/agents` и метаданные `.agents/skills` при включённых совместимых каталогах навыков.
- **По запросу** — ролевая инструкция, тела навыков, редакционный CLI и разрешённый checkpoint.
- **Регистрация** — указатели генерируются из реестра с `mode: all`. Kilo разрешает использовать их основными или дочерними агентами. Делегирование и shell зависят от разрешений клиента.
- **Облачная сессия** использует свой каталог и доступные ей инструменты. Локальный CLI работает с рабочими данными только в среде с разрешённой обработкой.

Проверка обнаружения — `kilo agent list` и `kilo debug skill`. В новой сессии запросите прочитанные пути и вывод `node scripts/editorial.mjs diagnose`. Команда для независимого запуска из корня — `kilo run --agent chief-editor 'Прими роль главного редактора'`.

[AGENTS.md](https://kilo.ai/docs/customize/agents-md) · [Регистрация агентов](https://kilo.ai/docs/customize/custom-modes) · [Навыки](https://kilo.ai/docs/customize/skills) · [CLI](https://kilo.ai/docs/code-with-ai/platforms/cli-reference)
