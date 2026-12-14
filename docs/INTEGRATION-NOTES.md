# Интеграция `main` (функции Нурали) и `claude/laughing-archimedes-0jr4ob`

Подготовил Жанәділ (Claude Code), 14.12.2026. Код `main` — коммит `09121f8`, наша ветка — `7436dc5`, общий предок — `f9ddca9`. Здесь только чтение и рекомендации: слияние, перенумерацию и применение миграций делает один человек по команде Жанболата.

## 1. Ревью безопасности семи функций (`git diff f9ddca9 origin/main`)

Обозначения: ✅ — в порядке; ⚠️ — исправить при слиянии; ℹ️ — заметка.

| Маршрут | Кто вызывает | Владелец | Лимит | zod | Ошибки | Лишние поля / анонимность | Демо ↔ реальное |
|---|---|---|---|---|---|---|---|
| `POST /api/opportunity-demand` (анонимный запрос при пустом списке) | любой, сессия не нужна | — | ✅ 30/ч на IP | ✅ `strictObject`: uuid, интерес и вид из каталогов, время из списка | ✅ `handle()` | ✅ без сессии, без текста, только дата (`recorded_on`) | ✅ с cookie команды/жюри или из тестовой сессии не записывается (`test: true`) |
| `GET /api/admin/opportunity-demand` | только `admin` (`requireActor`) | — | ℹ️ нет (как у других чтений админки) | — | ✅ | ✅ только группы от 3 запросов (`MIN_DEMAND_GROUP`), `private, no-store` | ✅ жюри не видит |
| `GET /api/lesson` (запись с классного часа) | любой | — | ℹ️ нет (публичное чтение, как `/api/opportunities`) | ✅ язык | ✅ | ✅ id, название, хозяин, время, места, возраст | ✅ тестовое исключено всегда (`not g.is_demo and not o.is_demo`) |
| `GET /api/opportunities/next` (следующая проба) | школьник с сессией, иначе `401` | своя сессия | ℹ️ нет | ✅ язык | ✅ | ✅ только превью приглашений, `private, no-store` | ⚠️ кандидаты из `listOpenOpportunities` без фильтра видимости (см. ниже) |
| `GET /api/opportunities/[id]` (альтернативы закрытого) | любой | — | ℹ️ нет | ✅ uuid → иначе `404`, язык | ✅ | ✅ закрытое/прошедшее отдаётся без содержимого, только причина | ⚠️ тестовое приглашение отдаётся любому по id |
| `GET /api/org/opportunities/[id]` (повтор пробы) | кабинет работодателя | ✅ `o.org_id = orgId`, организация проверена, вид согласован | ℹ️ нет | ✅ uuid | ✅ | ✅ только поля шаблона, без броней | ✅ свои строки |
| `POST /api/org/opportunities` + `publicationId` | кабинет | ✅ повтор с тем же id возвращает только своё приглашение (`org_id = orgId`), чужой id → `409` | — | ✅ uuid, `groupReview` с проверкой | ✅ | ✅ | ✅ `is_demo` наследуется от организации |
| `POST /api/bookings` + `timePreference` | школьник | своя сессия | ✅ 20/ч | ✅ enum | ✅ `400` для наставника | ✅ | ⚠️ в `main` нет правила `demo_mismatch` (его нет во всём `main`) |
| `PATCH /api/org/bookings/:id` `confirm` при запросе другого времени | кабинет | ✅ | — | ✅ | ✅ `409 time_proposal_required`, текст kk/ru есть | ✅ родительская отметка сбрасывается при новом времени | ✅ |

Проверено чтением кода. Ссылки продолжения (`/start?opportunity=…`, `/restore?opportunity=…`) пропускают только uuid, поэтому открытого редиректа нет. Уведомление о записи уходит только при новой брони (`parentToken`), так что повтор по ключу второе сообщение не шлёт.

### Что обязательно сделать при слиянии

1. **Правило «тестовое видят только свои» (решения 103–104) должно накрыть новые запросы.** В нашей ветке `listOpenOpportunities`, `getOpenOpportunity`, `listTeenOrgs`, `loadPlaceSnapshot`, `listCareerPaths` требуют `{ showDemo }`, так что TypeScript сам покажет все места. Конкретно:
   - `getInvitationAvailability(id, locale)` → добавить `visibility`: тестовое приглашение для настоящего зрителя — `null` (→ `404`), альтернативы — через `listOpenOpportunities(placeId, locale, visibility)`. Маршрут `/api/opportunities/[id]` передаёт `requestSeesDemo(request)`, страница `/o/[id]` — `pageSeesDemo()`.
   - `getNextInvitations(session, locale)` → `listOpenOpportunities(session.placeId, locale, { showDemo: session.isDemo })`. Логика Нурали и так подбирает тестовые после тестовой встречи и настоящие после настоящей; фильтр видимости это закрепляет.
   - Страница плаката: `getOpenOpportunity(id, locale, { showDemo: await pageSeesDemo() })`. Для скрытого id плакат уже показывает общий заголовок без названия — так и оставить.
   - `listLessonInvitations` уже исключает тестовое — менять не нужно. Следствие для жюри: блок «записаться с урока» появится только когда будут настоящие организации с групповыми приглашениями.
2. **`createBooking`** — взять нашу сигнатуру `(session, opportunityId, input, { showDemo })` с проверкой `demo_mismatch` и добавить в неё транзакцию и `timePreference` из `main` (подробно в разделе 3).
3. **`/api/opportunity-demand`** — признак теста можно оставить как есть (`staff !== null || session?.isDemo`): в нашей ветке тестовые сессии существуют, и проверка начнёт работать по назначению. В `main` есть тест для cookie жюри; тест «тестовая сессия без cookie → `test: true`» стоит добавить после слияния.

### Заметки (не блокируют)

- Публичные чтения (`/api/lesson`, `/api/opportunities/[id]`) без лимита — так же, как `/api/opportunities`. Данные публичные, запросы дешёвые; при нагрузке поможет Vercel Firewall.
- `/api/org/opportunities/[id]` GET без `cache-control` — ответ зависит от cookie и Vercel его не кэширует, но `private, no-store` был бы аккуратнее.
- Плакат строит адрес QR из `x-forwarded-host`/`host` (было и до этого). На Vercel `host` выставляет платформа; локально подмена влияет только на того, кто её делает.

## 2. Ревью трёх миграций Нурали

| Файл в `main` | Что делает | RLS / права | Замечания |
|---|---|---|---|
| `20261214000010_booking_time_preference.sql` | `bookings.time_preference text check in ('after_school','weekend')` | ✅ таблица уже под RLS, новых прав нет | ⚠️ **номер занят** нашей `20261214000010_indexes_booking_retry.sql`, которая уже применена в Supabase. Переименовать в `…13`. |
| `20261214000011_group_task_review.sql` | `opportunities.group_review boolean default false` + CHECK: только `micro_task`, организация, группа, дата, ≥2 мест, задание и адрес | ✅ без новых прав | ✅ существующие строки получают `false` и проходят проверку. CHECK совпадает с `qualifiesForGroupReview` в коде; если они разойдутся, нарушение дойдёт до клиента как `400 validation_failed` (наш `databaseError`). Переименовать в `…14`. |
| `20261214000012_opportunity_demand.sql` | таблица `opportunity_demand` (uuid запроса, интерес, вид, время, дата) | ✅ `enable row level security`, `revoke all … from public, anon, authenticated`, политик нет | ✅ нет связи с сессией, нет свободного текста, нет времени точнее дня. ℹ️ нет срока хранения: данные обезличены, но можно добавить в `purge_expired()` удаление старше 90 дней. Переименовать в `…15`. |

Функций `security definer` и `grant execute` в этих миграциях нет. Тест `tests/db/migrations.test.ts` («RLS на всех таблицах») после слияния покроет и `opportunity_demand`.

**Порядок применения в Supabase** (делает один человек): переименовать в `…13`, `…14`, `…15` → прогнать тесты на PGlite → применить по порядку → проверить советник безопасности Supabase (ожидается только INFO «RLS включён, политик нет»).
