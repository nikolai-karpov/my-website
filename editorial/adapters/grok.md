# Grok

**Grok Build на Mac.** Из корня запустите `grok` и напишите «Прими роль главного редактора». Проверьте доверие к checkout через `grok inspect --json`. До выдачи доверия проверьте, какие проектные настройки клиент собирается загрузить.

- **Автоматически** — `AGENTS.md` и доступные проектные регистрации в доверенном каталоге. Каталоги автопоиска навыков различаются у Terminal UI и Agents Window.
- **По запросу** — каноническая роль и навыки через реестр, Node.js CLI и разрешённый checkpoint. Можно запустить `grok --agent chief-editor`, если версия и доступ к модели позволяют.
- **Регистрация** — `.grok/agents/*.md` для Terminal UI. Адаптеры `.cursor/agents/*.md` подходят для совместимого Agents Window. Дочерняя сессия получает ID роли и границы текущего задания.
- **Grok как модель другого клиента** следует механизму обнаружения этого клиента. Браузерный Grok работает с доступными ему вложениями и облачными инструментами. Grok Bot Desktop использует отдельный bridge, если он включён и разрешён. Его доступ к каталогу и правилам требует собственной проверки.

В новой сессии запросите версию CLI, прочитанные пути и `node scripts/editorial.mjs diagnose`. Для браузерного Grok с разрешённой копией инструкций используйте «Прочитай приложенный AGENTS.md и действуй по его ссылкам в доступном проекте. Прими роль главного редактора». Рабочую память не прикладывайте.

[AGENTS.md](https://docs.grok.com/build/features/project-rules) · [Навыки Terminal UI](https://docs.grok.com/build/features/skills-plugins-marketplaces) · [Субагенты и формат](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-agent/README.md) · [Grok Bot](https://docs.grok.com/grok-bot/security)
