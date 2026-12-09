# Контракт приватных данных v1

Каноническая структура — пустой [workspace](templates/workspace.json). Схема обязательных полей ниже; валидатор — `scripts/editorial.mjs`. Формат JSON UTF-8, версия 1. Не добавлять рабочие записи в публичные templates. Все ID глобально уникальны во всех коллекциях; формат `PREFIX-NUMBER` или `PREFIX-SLUG`, заглавные латинские буквы/цифры/дефисы. Примеры ID — синтетические.

## Реестры

| Компонент | Место в private root | Поля записи (кроме id) |
|---|---|---|
| Источники | data.json:sources | kind, locator (точный путь/URL + раздел/строки), revision (SHA/version), checked_at, disclosure: public/private/unknown |
| Проверенные факты и экспертиза | data.json:facts | claim, source_id, evidence (точный поддерживающий фрагмент/результат проверки), scope, status: verified/author_reported/hypothesis/disputed/rejected |
| Банк идей и контент-план | data.json:items | title, channel: telegram/habr/vc, thesis, reader_problem, novel_angle, audience, writer, status, history[], claims[], dependencies[]; fact_ids[] при наличии связей для идеи; draft: строка при наличии текста |
| Серии | data.json:series | question, reader_outcome, status, item_ids[]; каждый item содержит series_id и положительный episode |
| Редакционная память | data.json:memory | rule, scope, source_id, status: proposed/accepted/rejected/superseded; decision_id для любого статуса кроме proposed; decision должен точно совпадать со status |
| Журнал решений | data.json:decisions | actor, at, target_id, decision, evidence |
| Восстановление сессии | data.json:sessions | goal, updated_at (ISO 8601), next_action; assignments{}, write_sets{}, versions{repo-relative-path: SHA256}; completed[], blockers[], active_items[]; previous_id и next_role для передачи при наличии |
| Голос | voice.json | status: unconfirmed/approved, entries[], evidence[], open_questions[] |
| Позиционирование | positioning.json | те же поля; каждый тезис с источником и границами применимости |
| Аудитория | audience.json | те же поля; сегмент, задача читателя, подтверждение/гипотеза |
| Рубрики | rubrics.json | те же поля; вопрос рубрики, границы и связанная цель |

Строковые обязательные поля не пустые. Массивы/объекты обязательны даже если пусты. Поле fact_ids необязательно. Если оно задано, все ID должны быть уникальными и существовать в facts на любой стадии, включая idea. На стадии idea допустим пустой draft; начиная с brief обязателен объект brief с goal, format, reviewer и непустыми acceptance[] и write_set[]. Формат содержимого моделей проверяется агентом; публичный check гарантирует только пустоту шаблонов. Неподтверждённое позиционирование/аудитория не выдаётся за утверждённые решения.

## Публикация и provenance

`claims` — массив `{fact_id, text}`: text дословно присутствует в draft; рядом с утверждением поставить `[[fact:FACT-001]]`. Маркер не заменяет проверку соответствия источнику. Независимый ревьюер размечает пропущенные factual claims: автоматическая проверка не умеет находить любой факт в естественном языке.

С review все claims должны ссылаться на verified/author_reported facts и sources с disclosure=public. Это поле означает разрешение на раскрытие, не просто доступность URL. Источник, допускающий приватные и публичные фрагменты, разделить на несколько записей с точными locator и разрешением. Не повышать слова автора до независимого verified. Проверка актуальности и достаточности источника остаётся обязанностью исследователя.

С review также требуется `duplicate_check: {checked_ids: [], verdict: unique/adaptation/development, reason, reviewer}`. Ссылки должны существовать; для adaptation обязателен adaptation_of. Агент сверяет смысл со всем релевантным архивом. Инструмент блокирует точный normalized thesis+channel и только предупреждает о межканальном совпадении. Разные заголовки не доказывают уникальность.

С owner_review требуется `review: {reviewer, verdict: accepted, content_hash, evidence}`. reviewer должен совпадать с brief.reviewer и отличаться от writer. Hash вычислить командой `hash ID`; он включает title, channel, draft, claims, используемые facts и sources, поэтому изменение доказательств тоже делает рецензию устаревшей.

С approved требуется `owner_approval: {actor: owner, at, evidence, content_hash, channel}`. Evidence — точная ссылка на фактическое согласование владельца, не «предполагается». Инструмент проверяет структуру, но не аутентифицирует человека: ложные approvals запрещены протоколом и независимым ревью. Не создавать approval от своего имени.

Для published дополнительно нужны HTTPS publication_url и `publish_permission: {actor: owner, at, evidence, content_hash}` — отдельное разрешение фактической отправки. Команда transition только записывает подтверждённое состояние после события, ничего не публикует.

## Переходы и запись

Допустимые переходы — только в [registry](registry.json): каждый history-элемент содержит from, to, at, actor, reason. Первая запись from=null, to=idea; последняя соответствует status. Запрещены прыжки через review/owner approval. Возврат на draft делает старые approvals непригодными при изменении hash.

```bash
node scripts/editorial.mjs lock
# Один назначенный писатель редактирует private data.json/модели.
node scripts/editorial.mjs validate
node scripts/editorial.mjs unlock
node scripts/editorial.mjs transition POST-001 research --actor chief-editor --reason 'Бриф принят'
node scripts/editorial.mjs hash POST-001
node scripts/editorial.mjs memory-propose MEM-001 --rule 'Предложение' --scope telegram --source SRC-001
node scripts/editorial.mjs index
node scripts/editorial.mjs context
```

Писатель обязан освободить собственную блокировку даже после неудачной проверки. При конфликте чтение разрешено, запись ждёт интегратора; чужой lock не удалять. CLI-мутации блокируют data.json атомарно и пишут через rename. Индекс — производный, data.json — источник истины. Рабочие файлы используют права 0600, root 0700 при создании; резервное копирование и шифрование обеспечивает подключённое хранилище.

## Интерфейс локального процесса

`loadData(root)` читает снимок `data.json`. `context(snapshot)` проверяет снимок и возвращает последний checkpoint и активные материалы. Для изменения снимка используйте `updateData(root, transform)` из `scripts/editorial.mjs`. Функция захватывает общую блокировку, читает свежие данные, передаёт их синхронному `transform`, проверяет полный результат и атомарно сохраняет его. Ошибка преобразования или валидации оставляет прежний снимок. Для переходов состояния материала внутри преобразования используйте `transition`. Эти функции предназначены для локального процесса на Mac владельца.

## Восстановление

Открыть разрешённые для среды материалы по [редакционному протоколу](AGENTS.md). В `assignments` указать исполнителя строкой для каждой роли, в `write_sets` — массив относительных путей файлов. В `versions` хранить относительные пути от корня checkout и SHA-256. При предупреждении о недоступной или изменившейся версии перечитать источник до работы с ним. Восстановить assignments, write_sets, completed, blockers и next_action, после нового действия сохранить checkpoint и проверить его через `validate`. При пустом checkpoint начать новую задачу с подтверждённых вводных.

### Контрольная точка и передача

Подготовьте JSON по [шаблону сессии](templates/session.md) внутри разрешённого локального хранилища. На каждый завершённый этап используйте новый ID. Путь к JSON передаётся относительно хранилища.

```bash
node scripts/editorial.mjs checkpoint checkpoints/start.json
node scripts/editorial.mjs handoff checkpoints/research.json --from SESSION-START --to researcher
node scripts/editorial.mjs context --session SESSION-RESEARCH
node scripts/editorial.mjs validate
```

`checkpoint FILE --from SESSION-ID` продолжает указанную цепочку. `handoff` дополнительно сохраняет `next_role`. Следующей сессии достаточно ID. `context` без ID восстанавливает последнюю точку. CLI проставляет `updated_at`, если его нет. Передача ссылается на более раннюю точку. У точки может быть один непосредственный преемник. При конфликте интегратор перечитывает состояния и выбирает единое продолжение. Повтор с тем же ID и содержимым безопасен, изменение сохранённой точки через CLI блокируется.

### Границы хранения и восстановление

Git определяет основной checkout и все зарегистрированные worktree текущего репозитория. При наличии независимого публичного клона добавьте его абсолютный путь в общий локальный Git-конфиг командой `git config --local --add editorial.publicRoot /absolute/public/clone`. CLI также проверит зарегистрированные worktree этого клона. Удалите устаревшую регистрацию перед следующей записью, если клон больше недоступен. Хранилище и резервные снимки держите вне всех этих путей.

Для резервирования захватите общую блокировку и снимите согласованную локальную копию данных, моделей и рабочих артефактов. Исключите временные файлы и `.write-lock`. Сохраните локальный Git без remote, если он ведётся. Восстанавливайте сначала в новый внешний каталог. Проверьте `validate`, восстановите нужный `context --session SESSION-ID`, сверив ID, назначения и следующее действие, и пересоберите `index`. После сверки переключите локальный `EDITORIAL_PRIVATE_ROOT` на восстановленный каталог.
