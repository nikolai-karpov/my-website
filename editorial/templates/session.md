# Checkpoint новой сессии

Канон — запись sessions в private data.json; этот шаблон помогает собрать данные.

- ID / updated_at:
- Goal:
- Active items:
- Assignments / write sets / версии источников SHA256:
- Completed + evidence:
- Blockers + уже проверенные безопасные варианты:
- Next action:

Минимальная JSON-запись для `checkpoint FILE` или `handoff FILE`:

```json
{
  "id": "SESSION-RESEARCH",
  "goal": "Проверить синтетический тезис",
  "assignments": {"researcher": "local-session"},
  "write_sets": {"researcher": ["reviews/example.md"]},
  "versions": {},
  "completed": ["Разрешённый источник найден"],
  "blockers": [],
  "active_items": [],
  "next_action": "Сопоставить тезис с источником"
}
```

CLI заполняет `updated_at`. Предшественника и следующую роль задавайте флагами `--from` и `--to`.
