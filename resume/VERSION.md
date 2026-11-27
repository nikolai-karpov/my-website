# Версия публичного резюме

Внутренний журнал. **В PDF / HTML для читателя версию не печатать** (ни в колонтитуле, ни в шапке).

| Поле             | Значение                                                                                                              |
| ---------------- | --------------------------------------------------------------------------------------------------------------------- |
| Версия           | `2026-11-27`                                                                                                          |
| Дата выпуска     | 2026-11-27                                                                                                            |
| Исходник         | [`Nikolai_Karpov_Resume.html`](Nikolai_Karpov_Resume.html) (+ [`Nikolai_Karpov_Resume.md`](Nikolai_Karpov_Resume.md)) |
| Сборка PDF       | `npm run resume:pdf` → [`Nikolai_Karpov_Resume.pdf`](Nikolai_Karpov_Resume.pdf)                                       |
| Канон для бандла | `~/Yandex.Disk.localized/Трудоустройство/Резюме/IT/Руководитель_направления_AI-решений.pdf` (копия собранного PDF)    |
| Артефакты сайта  | `downloads/Nikolai_Karpov_Resume.pdf`, `downloads/nikolai-karpov-resume-portfolio.zip`                                |

## Что в этой версии

- Пересборка с нуля: убран экспорт HH (пол, возраст, зарплата, штампы, логотип, UTM).
- Обезличивание: SoftLab → IT-компания банковского сектора; Синтек/Обнинскоргсинтез → промышленный холдинг.
- ИП: конвейер IT-разработки, обвязка «Владелец → оркестратор → агенты», SaaS-демо на [dev.pir-s.ru](https://dev.pir-s.ru).
- Портфолио в контактах: [nikolai-karpov.github.io/my-website](https://nikolai-karpov.github.io/my-website/).
- ПИРС: должность без «по IT»; отрасль — проектно-изыскательская; результат — платформа [pir-s.ru](https://pir-s.ru).
- Курс «Внедрение AI в архитектурно-строительное проектирование» — выпускная работа ТГУ 2025, не опыт ПИРС.
- Рекомендации с ФИО сохранены (Синтек в рекомендациях — «промышленный холдинг»).

## Выпуск

```bash
npm run resume:pdf
cp resume/Nikolai_Karpov_Resume.pdf ~/Yandex.Disk.localized/Трудоустройство/Резюме/IT/Руководитель_направления_AI-решений.pdf
cp resume/Nikolai_Karpov_Resume.md ~/Yandex.Disk.localized/Трудоустройство/Резюме/IT/Руководитель_направления_AI-решений.md
npm run bundle:sync
cp resume/Nikolai_Karpov_Resume.pdf downloads/Nikolai_Karpov_Resume.pdf
npm run bundle:check && npm run bundle:verify
```

Деплой сайта — только по отдельной команде владельца.

## Контрольные суммы выпуска

Зафиксировано при выпуске `2026-11-27` (внутренний журнал, не в PDF):

- `Nikolai_Karpov_Resume.pdf` SHA-256: `7e1a7185d5db8c6b3f2d3ed03c0e92004d7649c6833eb5701ede66da91f4e95c`
- bytes: 487485
- pages: 2
