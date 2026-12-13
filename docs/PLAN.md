# Таңдау / Tandau — план реализации

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Школьник 9–11 класса из выбранного места за 5 минут без регистрации видит, что из его «условий возвращения» уже есть дома, и бронирует реальный контакт с местной организацией или земляком; продукт считает «было 0 контактов → стало N».

**Architecture:** Один Next.js-проект (App Router) на Vercel (fra1): страницы на серверных компонентах + route handlers `/api/*`. Данные — Postgres в Supabase (Франкфурт), доступ **только с сервера** через `postgres.js` по пулеру; в браузер не уходят ни ключи БД, ни supabase-js. Вся «умная» логика — чистые TypeScript-функции (сопоставление условий, автомат статусов брони, калькулятор, метрики, SUS), покрытые unit-тестами.

**Tech Stack:** Next.js 16 + TypeScript + Tailwind CSS v4, встроенный i18n Next (`[lang]` + JSON-словари, kk/ru), postgres.js, zod, Supabase Postgres 17 (+RLS), Vitest + PGlite (Postgres в WASM для тестов БД), Playwright, Telegram Bot API (fetch), Leaflet (лениво, только экран карты), qrcode, next/og.

**Spec:** бриф команды «ПРОМПТ ДЛЯ CLAUDE CODE — Youthera Hackathon 2026» (первое сообщение сессии). Обязательные требования перенесены в разделы «Глобальные ограничения» и задачи ниже. Решения — в `docs/DECISIONS.md`.

---

## Место: Темиртау (Карагандинская обл.)

Выбрано командой 12.12. Моногород, 175 758 жителей на 1.01.2026 (−5,2% за 5 лет), 14 км до Караганды (одна агломерация), 200 км до Астаны. Проверенные цифры и список организаций для звонков — `docs/research/temirtau.md`. В `places`: `temirtau` (активное место), `astana` и `almaty` (только для сравнения в калькуляторе). Команда живёт в Астане: интервью по телефону и в чате, поездка в Темиртау — по возможности в воскресенье.

---

## Global Constraints

- Интерфейс полностью на **kk и ru**; в UI нет «сырых» ключей i18n; переключатель языка доступен на каждом экране, выбор запоминается (cookie `NEXT_LOCALE`).
- Школьник анонимен. Разрешённые поля сессии — **только**: `place_id, lang, grade_band ('9'|'10'|'11'), interests text[], baseline_contacts, nickname (необязательно, ≤24 симв.)`. Никаких ФИО, телефонов, геолокации, школы, IP в открытом виде.
- Каждая цифра/запись данных имеет `source, source_url, as_of, geo_level ('city'|'region'|'country'), is_demo` и показывается с бейджем «реальное / тестовое / на дату».
- Ни одной придуманной организации, человека, цитаты или цифры. Тестовые строки: `is_demo = true` + видимый бейдж **«ТЕСТОВЫЕ ДАННЫЕ» / «СЫНАҚ ДЕРЕКТЕРІ»**.
- Бюджет: первая загрузка ≤ 150 КБ JS (gzip); LCP < 2,5 с на Slow 4G + CPU 4×; Lighthouse mobile Performance и Accessibility ≥ 90.
- Зоны нажатия ≥ 44 px; контраст WCAG AA; `prefers-reduced-motion` уважается; анимируются только `transform` и `opacity`.
- Каждый эндпоинт: zod-валидация, корректный HTTP-код, единый формат ошибки `{ "error": { "code": string, "messageKey": string } }`, минимум 2 теста (успех + ошибка).
- Секреты только в env (Vercel / `.env.local`); в репозитории `.env.example` без значений. Репозиторий публичный.
- Тон: без давления. Пути «остаться» и «уехать» показываются с одинаковым визуальным весом. Слова «открыто возможностей», не «потеряно».
- Шрифты: Montserrat (текст), Unbounded (заголовки); строка проверки глифов `Әә Ғғ Ққ Ңң Өө Ұұ Үү Һһ Іі` должна рендериться без подмены.
- Время в UI — в часовом поясе места (Казахстан: единый UTC+5 с 01.03.2024).
- Цикл каждой задачи: падающий тест → запуск (FAIL) → минимальная реализация → запуск (PASS) → коммит. Сообщения коммитов на английском, понятные.
- Заморозка: после 14.12 23:59 и до 15.12 17:00 продакшен не меняется.

## Review Focus

1. **Длинные казахские слова на экране 360 px** (кнопки, чипы) → текст переносится, нет горизонтальной прокрутки. Тест: e2e `kk-360-no-overflow` в Task 11 (`scrollWidth <= 360` на всех основных экранах).
2. **Двойное нажатие «Забронировать» на медленной сети** → одна бронь, а не две. Тест: `POST /api/bookings` с одинаковым `idempotencyKey` дважды → тот же `id`, 1 строка (Task 4).
3. **Старый QR/ссылка на прошедший или заполненный слот** → карточка показывает «мест нет / уже прошло» и похожие варианты; бронь → 409 с понятным текстом. Тест в Task 4.
4. **Школьник очистил браузер / другой телефон** → вход по коду восстановления; без кода приложение не падает, а предлагает начать заново. Тест в Task 1.
5. **Устройство в другом часовом поясе / старые tzdata** → время слота всегда в UTC+5 места. Тест `formatSlotTime` в Task 4.

---

## Архитектура

```
Телефон школьника / родителя / работодателя (PWA, kk|ru)
        │  HTML (RSC) + немного JS; service worker кэширует оболочку и последние данные
        ▼
Next.js на Vercel (fra1)
  ├─ страницы  src/app/[locale]/**            (серверные компоненты)
  ├─ API       src/app/api/**/route.ts        (zod → сервис → SQL)
  ├─ логика    src/lib/**                     (чистые функции, unit-тесты)
  └─ сервер    src/server/**                  (db, сессии, роли, лимиты, telegram)
        │ postgres.js, параметризованные запросы, пулер Supabase (transaction mode)
        ▼
Supabase Postgres 17 (Франкфурт): таблицы + RLS (anon/authenticated: доступ запрещён)
        + SQL-функции: book_opportunity (атомарная бронь), hit_rate_limit, reset_demo
Telegram Bot API ◄── уведомления работодателю, кнопки «Подтвердить/Отклонить» (webhook)
```

**Роли и доступ**

| Роль | Как входит | Что может |
|---|---|---|
| Школьник | без регистрации: httpOnly-cookie `tandau_sid` (случайный токен, в БД — sha256) + код восстановления | свои условия, брони, отзывы |
| Родитель | одноразовая ссылка `/p/<token>` (в БД — хэш, срок 14 дней) | видит карточку безопасности, жмёт «Я в курсе» |
| Работодатель | ссылка `/org/login/<token>` от модератора → cookie на 30 дней; или Telegram | свои слоты и заявки своей организации |
| Демо (жюри) | пароль из README | создаёт/удаляет **только** `is_demo`-данные, читает всё публичное |
| Админ (команда) | секретный пароль (хэш в env) | всё: верификация, блокировка, импорт, журнал доказательств |

## Структура репозитория

```
src/app/[locale]/            экраны (см. «Экраны»)
src/app/api/                 route handlers (см. «API»)
src/components/ui/           дизайн-система: Button, Card, Chip, DataBadge, Sheet, Toast, Field, Segmented, Skeleton, EmptyState
src/components/features/     экранные блоки (OpportunityCard, ConditionPicker, PathCard, ParentSafetyCard…)
src/lib/                     чистая логика: match/, booking/state.ts, calc/, metrics/, sus.ts, format.ts, lite.ts, offline/queue.ts, validation/
src/server/                  db.ts, http.ts, session.ts, auth.ts, rate-limit.ts, telegram.ts, repos/*.ts
src/i18n/                    routing.ts, request.ts
messages/ru.json, messages/kk.json
supabase/migrations/*.sql    схема, RLS, функции (применяются в прод через Supabase MCP, локально — scripts/migrate.ts)
supabase/seed/demo.sql       тестовые данные (все is_demo = true)
scripts/                     migrate.ts, dev-local.ts (PGlite-сервер + миграции + демо + next dev)
public/sw.js, public/icons/  service worker и иконки
tests/unit, tests/api, tests/db, tests/e2e
docs/                        PLAN, DECISIONS, ARCHITECTURE, API, DEFENSE, AI-USAGE, QA, I18N
```

## Схема БД (минимум)

Перечисления: `opp_kind = job_shadow | micro_task | excursion | mentor_call | volunteer`; `verify_status = pending | verified | blocked`; `booking_status = requested | time_proposed | confirmed | declined | cancelled | completed | no_show`; `geo_level = city | region | country`.

| Таблица | Ключевые поля |
|---|---|
| `places` | `id text pk` (slug), `name_ru, name_kk, region_ru, region_kk, lat, lng, is_active, is_comparison` (Астана/Алматы — только для сравнения в калькуляторе) |
| `orgs` | `id uuid, place_id, name, kind, description_ru/kk, address_text, lat, lng, tags text[], accepts_teens, safe_formats opp_kind[], host_first_name, contact_channel, contact_value, complaint_channel, verified_status, verified_by, verified_at, verification_note, telegram_chat_id, source, is_demo` |
| `mentors` | `id, place_id, first_name, profession_ru/kk, path ('returned'|'left'|'stayed'), city_now, story_ru/kk, contact_after_confirm, consent_at, moderation verify_status, is_demo` |
| `opportunities` | `id, place_id, org_id null, mentor_id null` (ровно один), `kind opp_kind, title_ru/kk, description_ru/kk, task_brief, tags, starts_at null, duration_minutes, capacity, location_text, group_format ('group'|'public_place'|'online'|'phone'), min_age, status ('draft'|'published'|'closed'), is_demo` |
| `career_paths` / `career_steps` | путь: `place_id, title_ru/kk, tags`; шаг: `path_id, year (1|3|5), role_ru/kk, salary_min, salary_max, vacancies, source, source_url, as_of, geo_level, is_demo` |
| `cost_items` | `place_id, item ('rent_1room'|'food'|'transport'), amount_min, amount_max, source, source_url, as_of, geo_level, is_demo` |
| `facts` | блок «Проблема и цифры»: `value_text, measure_ru/kk, geo_ru/kk, year, source_name, source_url, source_type, caveat_ru/kk, place_id null, verified_by_team` |
| `conditions` / `condition_tags` | каталог условий (`id slug, rule, title_ru/kk, icon, sort`) и теги, по которым условие сопоставляется |
| `student_sessions` | `id, token_hash, recovery_hash, place_id, lang, grade_band, interests, baseline_contacts, nickname, tracking_consent, created_at, expires_at (+180 дней), is_demo` |
| `student_conditions` | `session_id, condition_id, importance (1..3), param int null` |
| `bookings` | `id, opportunity_id, session_id, status, idempotency_key unique, nickname, answer_text, proposed_at, parent_token_hash, parent_token_expires_at, parent_ack_at, org_completed_at, is_demo` |
| `feedback` | `booking_id, author ('student'|'org'), learned, liked, barrier, rating, would_invite_again` |
| `complaints` | `target_type, target_id, reason, text (≤1000), session_id null, status` |
| `org_access_tokens` | `org_id, token_hash, expires_at, created_by` |
| `telegram_links` / `telegram_updates` | код привязки чата к организации; `update_id unique` (идемпотентность) |
| `survey_responses` | `survey_key, place_id, age_band, answers jsonb` |
| `metric_events` | `session_id, kind ('baseline'|'stay_intent_before'|'stay_intent_after'|'careers_named'), value` |
| `interviews`, `hypotheses`, `usability_sessions`, `usability_results`, `sus_responses` | журнал доказательств команды (F31), без имён респондентов |
| `rate_limits`, `audit_log` | лимиты (ключ = sha256(IP + соль дня + маршрут)); журнал действий админа/демо/работодателя |

RLS включён на **всех** таблицах, политик для `anon`/`authenticated` нет, права у них отозваны: даже утёкший anon-ключ ничего не читает. Приложение ходит в БД серверной ролью через пулер.

## Экраны (`/[locale]/…`)

| Экран | Путь | Приоритет |
|---|---|---|
| Приветствие: язык, место, «Начать», счётчик открытых возможностей, блок «Проблема и цифры» | `/` | P0 |
| Онбординг, 3 вопроса (класс, интересы, базовый замер) | `/start` | P0 |
| Условия моего возвращения | `/conditions` | P0 |
| Результат: есть / не хватает / сегодня можно (+ «почему показано») | `/result` | P0 |
| Возможности: список и фильтры; карта | `/opportunities`, `/opportunities/map` | P0 / P1 |
| Карточка возможности + bottom sheet брони | `/o/[id]` | P0 |
| Статус брони + отзыв после события + ответ на задачу | `/b/[id]` | P0 |
| Мои пробы (паспорт проб), код восстановления | `/me` | P1 |
| «Мой путь»: два пути равного веса + картинка для пересылки | `/path` | P0 |
| Лестница 1–3–5 лет | `/ladder` | P1 |
| Калькулятор «остаться или уехать» | `/calc` | P1 |
| Родительская карточка безопасности | `/p/[token]` | P0 |
| Кабинет работодателя; безопасный формат (печать → PDF) | `/org`, `/org/safety` | P0 |
| Генератор урока профориентации | `/school/lesson` | P1 |
| Публичный дашборд метрик / недельный отчёт | `/report` | P0 |
| Анонимный мини-опрос | `/survey` | P1 |
| Админка: организации, слоты, наставники, данные, импорт CSV, жалобы, журнал доказательств, режим тестирования, демо | `/admin/**` | P0 / P1 |
| QR-плакат A4 | `/poster/[placeId]` | P1 |
| Политика данных, правила, офлайн, 404 | `/privacy`, `/rules`, `/offline` | P0 |

## API

| Метод и путь | Кто | Ответы |
|---|---|---|
| `GET /api/places` | все | 200 |
| `POST /api/sessions`, `GET /api/sessions/me`, `POST /api/sessions/restore` | школьник | 201+cookie / 200 / 400 / 404 / 429 |
| `GET /api/conditions`, `POST /api/conditions/match` | школьник | 200 / 400 / 401 |
| `GET /api/opportunities?place=&tags=&kind=`, `GET /api/opportunities/:id` | все | 200 / 404 |
| `POST /api/bookings`, `GET /api/bookings/:id`, `POST /api/bookings/:id/answer` | школьник | 201 / 200 / 400 / 404 / 409 / 429 |
| `PATCH /api/bookings/:id` `{action}` | школьник / работодатель / админ | 200 / 403 / 404 / 409 |
| `GET /api/parent/:token`, `POST /api/parent/ack` | родитель | 200 / 404 / 410 |
| `POST /api/feedback`, `POST /api/complaints`, `POST /api/survey` | школьник / работодатель | 201 / 400 / 429 |
| `GET /api/metrics`, `GET /api/calc` | все | 200 / 400 |
| `GET /api/og/path`, `GET /api/og/family`, `GET /api/qr` | все | 200 (PNG/SVG, без персональных данных) |
| `/api/admin/*`: login, orgs, opportunities, mentors, data, import, verify, complaints, research, export, demo/quick, demo/reset, telegram/set-webhook | админ / демо | 200 / 201 / 401 / 403 |
| `POST /api/telegram/webhook` | Telegram | 200 / 401 |

---

## Задачи (вертикальные срезы)

Порядок выполнения: **0 → 1 → 2 → 3 → 4 → 5 → 7 → 9 → 6 → 8 → 10 → 11**. P2 из брифа (F5 голосовые визитки, F9, F13, F15, F16, F20, F22, F24, F25) в план не входят: берём только если 0–11 готовы и стабильны. Граница «если не успеваем»: 0–7 и 9 обязательны; из 8 обязательны manifest + офлайн-страница + Lite-режим; 10 режется по пунктам (порядок: калькулятор → лестница → урок → опрос → карта).

### Task 0: Каркас, дизайн-система, i18n, БД-конвейер, деплой

**Files:** `package.json`, `next.config.ts`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx` (заглушка приветствия с реальным счётчиком = 0), `src/i18n/*`, `messages/{ru,kk}.json`, `src/app/globals.css` (токены: цвета светлой/тёмной темы, радиусы 20–28 px, тени, `--ease-out: cubic-bezier(0.22,1,0.36,1)`, пружина через `linear()`), `src/components/ui/*`, `src/server/db.ts`, `src/server/http.ts`, `supabase/migrations/0001_core.sql` (все таблицы, перечисления, RLS, отзыв прав anon/authenticated), `scripts/migrate.ts`, `scripts/dev-local.ts`, `vitest.config.ts`, `playwright.config.ts`, `.env.example`, `.gitignore`, `docs/*` (заготовки).

**Interfaces — Produces:**
- `sql` (postgres.js tagged template) из `src/server/db.ts`; `withTx<T>(fn: (tx) => Promise<T>): Promise<T>`.
- `route<S extends z.ZodTypeAny>(schema: S, fn: (input: z.infer<S>, req: NextRequest) => Promise<Response>)` и `HttpError(status: number, code: string, messageKey: string)` из `src/server/http.ts`.
- `<DataBadge kind="real"|"demo" asOf?: string source?: {name: string; url?: string} geoLevel?: GeoLevel />`.
- `createTestDb(): Promise<{ sql; close(): Promise<void> }>` в `tests/db/helpers.ts` (PGlite + все миграции + роли `anon`, `authenticated`).

**Tests:**
- `tests/unit/i18n-parity.test.ts` — множество ключей `ru.json` равно множеству ключей `kk.json`; ни одно значение не пустое.
- `tests/db/migrations.test.ts` — миграции применяются на PGlite; `select relname from pg_class where relkind='r' and relnamespace='public'::regnamespace and not relrowsecurity` → 0 строк; `set role anon; select * from bookings` → ошибка permission denied.
- `tests/e2e/smoke.spec.ts` — `/ru` и `/kk` открываются, строка `Әә Ғғ Ққ Ңң Өө Ұұ Үү Һһ Іі` видима, скриншот 360×800.

**Done:** `npm test` зелёный; превью-деплой Vercel открывается из инкогнито; миграция применена в Supabase (`list_tables` показывает таблицы); `get_advisors` без ERROR.

### Task 1: Анонимная сессия и онбординг (F27, первый замер метрики)

**Files:** `src/server/session.ts`, `src/lib/validation/session.ts`, `src/app/api/sessions/route.ts`, `src/app/api/sessions/me/route.ts`, `src/app/api/sessions/restore/route.ts`, `src/server/rate-limit.ts` (+ SQL-функция `hit_rate_limit` в миграции 0002), `src/app/[locale]/page.tsx`, `src/app/[locale]/start/page.tsx`, `src/components/features/OnboardingStepper.tsx`.

**Interfaces — Produces:**
- `createSession(input: SessionInput): Promise<{ sessionId: string; token: string; recoveryCode: string }>` — `recoveryCode` формата `XXXX-XXXX` (base32 без 0/O/1/I).
- `getSessionFromRequest(req): Promise<StudentSession | null>`.
- `rateLimit(key: string, limit: number, windowSec: number): Promise<boolean>`.
- `SessionInput = { placeId: string; lang: 'kk'|'ru'; gradeBand: '9'|'10'|'11'; interests: string[] /* 1..5 из каталога тегов */; baselineContacts: 0|1|2|3 /* 0, 1, 2–3, 4+ */; nickname?: string }`.

**Tests:**
- `tests/api/sessions.test.ts`: 201 + `Set-Cookie: tandau_sid=…; HttpOnly; Secure; SameSite=Lax`; 400 на неизвестный тег интереса; 400 на `gradeBand: '8'`; 429 на 21-е создание с одного IP за час; `restore` с верным кодом → 200 и новая cookie, с неверным → 404; `GET /me` без cookie → 401.
- `tests/db/session-pii.test.ts`: список колонок `student_sessions` в точности равен разрешённому (защита от случайного добавления PII).

### Task 2: Админка-минимум, роли, демо-режим (F19, F28, F29)

**Files:** `src/server/auth.ts`, `src/app/api/admin/**`, `src/app/[locale]/admin/**`, `supabase/migrations/0003_admin.sql` (функция `reset_demo()`), `supabase/seed/demo.sql`.

**Interfaces — Produces:**
- `requireActor(req, allowed: Array<'admin'|'demo'|'org'>): Promise<Actor>`; `Actor = { role: 'admin'|'demo'; } | { role: 'org'; orgId: string }`.
- `POST /api/admin/demo/quick` → `{ orgId, opportunityId, bookingId, parentUrl, orgLoginUrl }` (всё `is_demo`, одна транзакция) — «организация + слот + заявка за 60 секунд».
- `POST /api/admin/demo/reset` → `{ deleted: Record<table, number> }`.
- CSV-импорт организаций/слотов/зарплат/цен: заголовки фиксированы и описаны в `docs/API.md`; каждая строка получает `source` и `as_of`.
- Блок «Проблема и цифры»: Claude открывает каждый первоисточник из Приложения A брифа (Firecrawl), заносит в `facts` только проверенные цифры с тем, что именно они измеряют, географией, годом и ссылкой; непроверенное помечается и в UI не выводится.

**Tests:**
- демо-роль: `PATCH /api/admin/orgs/:realId {verified_status:'verified'}` → 403; создание организации демо-ролью всегда даёт `is_demo = true`, даже если в теле `is_demo: false`.
- `reset_demo()`: при 2 реальных и 3 демо-организациях со слотами и бронями после сброса остаются ровно 2 организации и их строки.
- CSV с пустым `source` → 400 с номером строки.

### Task 3: «Условия моего возвращения» → результат (F6, F28, F30-счётчик)

**Files:** `src/lib/match/types.ts`, `src/lib/match/match.ts`, `src/server/repos/place-snapshot.ts`, `src/app/api/conditions/**`, `src/app/[locale]/conditions/page.tsx`, `src/app/[locale]/result/page.tsx`, `supabase/migrations/0004_conditions.sql` (каталог условий на kk/ru).

Каталог условий (правило): `field:it|engineering|medicine|education|creative|business|service|law` (тот же список, что интересы в онбординге, `src/lib/catalog/interests.ts`) (field), `salary_from` (salary, параметр в тенге), `try_first` (opportunities), `mentor` (mentors), `study_nearby` (org_kind college/university), `housing` (cost — показывает диапазон аренды, статус `have` если есть данные), `community` (всегда `unknown` + «как проверить самому»).

**Interfaces — Produces:**
```ts
matchConditions(input: {
  conditions: { id: ConditionId; importance: 1|2|3; param?: number }[];
  interests: string[];
  data: PlaceSnapshot;   // opportunities, orgs, mentors, careerSteps, costItems активного места
  now: Date;
}): MatchResult

MatchResult = {
  verdicts: { conditionId; importance; status: 'have'|'missing'|'unknown';
              reason: { key: string; params: Record<string, string|number> };
              evidence: { kind: 'opportunity'|'career'|'mentor'|'org'|'cost'; id: string; title: string; isDemo: boolean; source?: SourceRef }[] }[];
  coverage: { have: number; total: number; weighted: number /* 0..1 по важности */ };
  today: { opportunityId: string; score: number; reasons: { key: string; params: Record<string, string|number> }[] }[]; // ≤ 3
}
```
Оценка «сегодня можно»: `score = 3·|теги ∩ (теги условий ∪ интересы)| + 2·[старт ≤ 14 дней] + 1·[организация проверена] − 0,5·[is_demo]`; исключаются прошедшие, заполненные, заблокированные; при равенстве — раньше по дате.

**Tests (`tests/unit/match.test.ts`):** `field:it` при слоте с тегом `it` → `have`, в evidence этот слот, reason `match.reason.tag` с названием организации; `salary_from: 400000` при максимуме 350000 → `missing`, в params ближайшая профессия и её зарплата; `community` → всегда `unknown`; заблокированная организация не попадает ни в evidence, ни в `today`; пустое место → все `missing`/`unknown`, `today = []`, без исключений; `coverage.weighted` при важностях (3 have, 1 missing) = 0,75.

### Task 4: Возможности, бронь, родитель, жалобы (F1, F2, F11, F14)

**Files:** `supabase/migrations/0005_booking.sql` (функция `book_opportunity` с `select … for update`), `src/lib/booking/state.ts`, `src/lib/format.ts`, `src/server/repos/bookings.ts`, `src/app/api/opportunities/**`, `src/app/api/bookings/**`, `src/app/api/parent/**`, `src/app/api/complaints/route.ts`, экраны `/opportunities`, `/o/[id]`, `/b/[id]`, `/p/[token]`, `src/components/ui/Sheet.tsx` (жест «потянуть вниз»).

**Interfaces — Produces:**
- `nextStatus(current: BookingStatus, action: BookingAction, actor: 'student'|'org'|'admin'): BookingStatus | null` (`null` = переход запрещён). `BookingAction = 'confirm'|'decline'|'propose_time'|'accept_time'|'cancel'|'complete'|'no_show'`.
- `createBooking(sessionId, opportunityId, { idempotencyKey: string; nickname?: string }): Promise<{ booking; parentUrl: string }>`.
- `formatSlotTime(iso: string, locale: 'kk'|'ru'): string` — всегда UTC+5.
- Бронь «готова» к встрече, когда `status = confirmed` **и** `parent_ack_at is not null`; работодатель видит «родитель в курсе: да/нет».
- Контакты школьника не собираются; контакт наставника (`contact_after_confirm`) показывается школьнику только после подтверждения.
- Переход «список → карточка» через View Transitions API (общий элемент — карточка), без него — обычный fade; кнопка «Пожаловаться» на карточке возможности и на родительской странице.

**Tests:**
- `tests/unit/booking-state.test.ts`: таблица всех переходов (например, `completed + decline → null`, `requested + confirm (org) → confirmed`, `requested + confirm (student) → null`).
- `tests/db/booking-capacity.test.ts`: вместимость 1, две параллельные брони → одна успешна, вторая `capacity_full`.
- `tests/api/bookings.test.ts`: повтор с тем же `idempotencyKey` → тот же id, в БД 1 строка; чужая сессия `GET /api/bookings/:id` → 404; прошедший слот → 409 `slot_past`; заполненный → 409 `capacity_full`; заполненное поле-ловушка (honeypot) → 400.
- `tests/api/parent.test.ts`: неверный токен → 404; просроченный → 410; повторный ack не меняет `parent_ack_at`.
- `tests/unit/format.test.ts`: `formatSlotTime('2026-12-14T05:00:00Z','ru')` → «14 декабря, 10:00».
- `tests/api/complaints.test.ts`: текст > 1000 символов → 400; успех → 201 и строка в `audit_log`.

### Task 5: Кабинет работодателя и безопасный формат (F17, F18)

**Files:** `src/app/[locale]/org/**`, `src/app/[locale]/org/login/[token]/route.ts`, `src/app/api/org/**`, `src/app/[locale]/org/safety/page.tsx` (печатная страница: чек-лист проверки, встреча в группе/публично, канал жалоб, ссылка на нормы труда с 14 лет на adilet.zan.kz).

**Interfaces — Consumes:** `nextStatus`, `requireActor`. **Produces:** `createOrgLoginLink(orgId): Promise<string>` (админ), создание слота за 3 шага (что → когда/сколько мест → формат и безопасность).

**Tests:** работодатель A `PATCH` бронь организации B → 404; `complete` для брони в статусе `requested` → 409; токен входа просрочен → страница «ссылка устарела, попросите новую»; слот с `min_age < 14` → 400.

### Task 7: Обратная связь, метрики, «Мой путь» (F3, F10, F12, F30)

**Files:** `src/lib/metrics/metrics.ts`, `src/server/repos/metrics.ts`, `src/app/api/feedback/route.ts`, `src/app/api/metrics/route.ts`, `src/app/api/og/{path,family}/route.tsx`, экраны `/me`, `/path`, `/report`.

**Interfaces — Produces:**
```ts
computeMetrics(rows: {
  sessions: { baselineContacts: number; createdAt: Date }[];
  bookings: { status: BookingStatus; sessionId: string; completedAt: Date | null; orgInvitedAgain: boolean | null }[];
  openOpportunities: number;
}, now: Date): {
  baselineMedian: number | null; contactsTotal: number; usersWithContact30d: number;
  contactsPerUser30d: number | null; reinviteRate: number | null; openOpportunities: number;
}
```
Контакт считается только при `status = completed` (подтвердил работодатель). Картинки `og/*` не содержат ника и других данных школьника.

**Tests (`tests/unit/metrics.test.ts`):** брони `confirmed` не считаются контактом; `reinviteRate` = приглашённые / завершённые с отзывом работодателя (без отзыва — не в знаменателе); нет данных → `null`, а не 0; медиана базового замера по [0,0,1,3] = 0,5. Компонентный тест `PathCard`: обе кнопки («Остаться», «Уехать») одного варианта и размера.

### Task 9: Журнал доказательств и режим тестирования (F31, F23)

**Files:** `src/lib/sus.ts`, `src/lib/export/markdown.ts`, `src/app/[locale]/admin/research/**`, `src/app/api/admin/research/**`, `src/app/api/admin/export/[kind]/route.ts`, `src/app/[locale]/survey/page.tsx`, `src/app/api/survey/route.ts`.

**Interfaces — Produces:** `susScore(answers: number[]): number` (ровно 10 ответов 1..5, иначе исключение; нечётные `x−1`, чётные `5−x`, сумма × 2,5); `toMarkdownTable(headers: string[], rows: string[][]): string`; режим тестирования: карточка задачи → «Старт» → таймер → «Справился: да / с подсказкой / нет» → «что мешало»; после 3 задач — SUS.

**Tests:** `susScore([5,1,5,1,5,1,5,1,5,1]) === 100`; `susScore(Array(10).fill(3)) === 50`; 9 ответов → исключение; экспорт интервью начинается ровно с `| № | дата | кто: возрастная группа и роль | как: лично/звонок/чат | главное дословно | что изменили в продукте |`; экспорт гипотез — `| № | гипотеза | кого спрашивали | что узнали | подтвердилась? | что изменили |`; экспорт тестов — `| № | кто: возраст и роль | задача | справился: да / с подсказкой / нет | время | что мешало |`; сводка опроса для README содержит размер выборки, способ набора, главный результат, ограничения.

### Task 6: Telegram-бот работодателя

**Files:** `src/server/telegram.ts`, `src/app/api/telegram/webhook/route.ts`, `src/app/api/admin/telegram/set-webhook/route.ts`, `supabase/migrations/0006_telegram.sql`.

**Interfaces — Produces:** `notify(event: { type: 'booking_created'|'parent_ack'|'booking_cancelled'; bookingId: string }): Promise<{ sent: boolean; skipped?: 'no_token'|'no_chat' }>`. Привязка: в кабинете кнопка «Подключить Telegram» → `t.me/<bot>?start=<код>` → `/start <код>` связывает чат с организацией. Кнопки в сообщении: «Подтвердить» / «Отклонить».

**Tests:** неверный заголовок `X-Telegram-Bot-Api-Secret-Token` → 401; повтор того же `update_id` обрабатывается один раз; нажатие кнопки из чата чужой организации → бронь не меняется; без `TELEGRAM_BOT_TOKEN` бронь всё равно 201, `notify` → `{ sent: false, skipped: 'no_token' }`.

### Task 8: PWA, офлайн, Lite-режим, QR (F26)

**Files:** `public/sw.js` (оболочка + stale-while-revalidate для `GET /api/opportunities*`, офлайн-страница), `src/app/manifest.ts`, `src/lib/offline/queue.ts` (IndexedDB), `src/lib/lite.ts`, `src/app/[locale]/offline/page.tsx`, `src/app/api/qr/route.ts`, `src/app/[locale]/poster/[placeId]/page.tsx`.

**Interfaces — Produces:** `enqueue(req: { url: string; body: unknown; idempotencyKey: string }): Promise<void>`; `flush(fetchFn): Promise<{ sent: number; dropped: number; kept: number }>`; `detectLite(nav): boolean` (saveData, effectiveType 2g/3g, deviceMemory ≤ 2) → атрибут `data-lite` на `<html>`.

**Tests:** очередь (fake-indexeddb): порядок сохраняется; ответ 4xx → запись удаляется (`dropped`); 5xx/сеть → остаётся (`kept`); `detectLite({connection:{saveData:true}})` → true; e2e: после загрузки списка `context.setOffline(true)` + перезагрузка → список виден из кэша.

### Task 10: P1-экраны — калькулятор, лестница, урок, карта

**Files:** `src/lib/calc/calc.ts`, `src/app/api/calc/route.ts`, `/calc`, `/ladder`, `src/lib/lesson.ts`, `/school/lesson`, `/opportunities/map` (Leaflet через `dynamic(..., { ssr: false })`).

**Interfaces — Produces:** `calcStayOrGo({ home: CostSnapshot; away: CostSnapshot; path: CareerPathWithSteps }): { home: Side; away: Side }`, `Side = { incomeStart: Range|null; income3y: Range|null; costs: Range|null; leftover: Range|null; sources: SourceRef[] }`, `Range = { min: number; max: number }`; `buildLesson(grade: '9'|'10'|'11', orgs: Org[], lang): Lesson` (детерминированный шаблон 45 минут, ≤ 3 проверенные организации с `accepts_teens`, последний пункт — запись на реальный «день на работе»).

**Tests:** `leftover.min = income.min − costs.max`, `leftover.max = income.max − costs.min`; нет данных о зарплате → `null` и подпись «нет данных», не 0; `buildLesson` не берёт непроверенные и заблокированные организации; карта не попадает в бандл главной страницы (проверка размера в Task 11).

### Task 11: Защита, качество, сдача

**Files:** `next.config.ts` (заголовки: CSP с nonce, `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors 'none'`, `Permissions-Policy`), `tests/e2e/full-scenario.spec.ts`, `tests/e2e/a11y.spec.ts` (axe), `lighthouserc.json`, `src/app/[locale]/{privacy,rules}/page.tsx` (kk/ru, простым языком), SQL-функция `purge_expired_sessions()` + ежедневный pg_cron, `README.md` (строго по шаблону кейса), `docs/ARCHITECTURE.md`, `docs/API.md`, `docs/DEFENSE.md`, `docs/AI-USAGE.md`, `docs/QA.md`, `docs/I18N.md`, `docs/SLIDES.md` (текст ≤ 10 слайдов), APK (Bubblewrap/TWA; запасной вариант — PWABuilder).

**Tests:** полный сценарий раздела 4 брифа на Pixel-подобном viewport с Slow 4G (онбординг → условия → результат → бронь → родитель «Я в курсе» → работодатель подтверждает и отмечает «состоялось» → отзывы → `/report` показывает +1 контакт); `kk-360-no-overflow`; axe без серьёзных нарушений; Lighthouse mobile ≥ 90/90; бандл первой загрузки ≤ 150 КБ gzip; Supabase `get_advisors` без ERROR; `git log -p | grep` по шаблонам секретов — пусто.

### Шаг сдачи: код в командный репозиторий hackathon.kz

Сдача YouthEra закрывается 14.12 в 23:59 (Алматы). По письму hackathon.kz от 12.12 код принимается **только через командный репозиторий, который открыли организаторы**, и только после того, как приглашение на GitHub к нему принято. Наш рабочий репозиторий `janbolat2009/suetologi` для сдачи сам по себе не считается.

1. **До 14.12 12:00.** Кто-то из команды принимает приглашение на GitHub к командному репозиторию и записывает его адрес в `docs/DECISIONS.md` [N: адрес не известен, в письме не проверен]. Если приглашения нет, написать организаторам сразу, не в последний вечер.
2. **До 14.12 18:00.** Проверить, что у принявшего есть право push. Сделать пробный push тестовой ветки, затем удалить её.
3. **Перед пушем.** Слить в итоговую ветку работу Таира, Нурали и Жанәділя. Прогнать `typecheck`, `lint`, `test`, `build`, `test:e2e`. Прогнать поиск секретов по всей истории: репозиторий публичный, значений из `.env` в нём быть не должно.
4. **Пуш.** Добавить командный репозиторий вторым remote (`git remote add hackathon <url>`) и отправить итоговую ветку: `git push hackathon <ветка>:main`, если организаторы не требуют другой ветки [N: проверить в письме]. Историю не переписывать и принудительно не пушить.
5. **Проверка.** Открыть командный репозиторий из окна без входа или под другим аккаунтом: на месте последний коммит, README по шаблону, `docs/`, живая ссылка. Ссылку на этот репозиторий вписать в форму сдачи.
6. **Ограничение этой сессии.** У Claude доступ только к `janbolat2009/suetologi`. Пуш в командный репозиторий должен сделать человек с принятым приглашением, либо репозиторий нужно сначала подключить к сессии.

---

## Расписание (UTC+5)

| Когда | Код (Claude + техлид) | Команда (не код) |
|---|---|---|
| Сб 22:30 – ночь | Task 0, 1 | Выбрать место; список контактов: ≥ 5 школьников 14–17 оттуда, 3–5 работодателей, 1 учитель/школа, 1 акимат/молодёжный центр |
| Вс 09:00–13:00 | Task 2, 3 → превью со сквозным началом | ≥ 3 интервью со школьниками (звонок/чат, дословные цитаты), 1–2 со второй стороной; звонки работодателям за согласием и реальным слотом |
| Вс 13:00–20:00 | Task 4, 5, 7 | Ввод реальных организаций через админку; таблица гипотез |
| Вс 20:00–24:00 | Task 9, 6 | Тестирование, раунд 1: 3 школьника × 3 задачи + SUS (можно по видеосвязи с демонстрацией экрана) |
| Пн 09:00–15:00 | Task 8, 10, исправления топ-3 проблем | Договорённость о пилоте (письмо/сообщение от школы или работодателя), стоимость на пользователя |
| Пн 15:00–20:00 | Task 11 | Раунд 2 тестирования после исправлений; презентация |
| Пн 20:00–22:00 | Финальный деплой, проверка ссылок из инкогнито, пуш в командный репозиторий hackathon.kz, сдача | Сдача формы на hackathon.kz |

## Работа команды — стартовые гипотезы для CustDev

Проверяются на интервью; хотя бы одна должна быть опровергнута, и это нормально.
1. Школьник не может назвать ни одного взрослого из своего места, кто работает по интересной ему профессии.
2. Главный барьер не нехватка информации, а неловкость самому написать или позвонить незнакомому взрослому.
3. Родители против проб у незнакомых взрослых, если не видят, кто и где встречает.
4. Местный работодатель готов бесплатно принять школьника на 3 часа, если формат безопасный и понятный.
5. Звонок земляку школьнику интереснее, чем визит на предприятие.

## Риски

| Риск | Что делаем |
|---|---|
| Нет реальных организаций к воскресенью | команда звонит в субботу/воскресенье утром; без них критерий MVP просядет |
| Токен бота / пароль БД попадут в чат или репозиторий | вводятся только в Vercel → Settings → Environment Variables |
| Bubblewrap не скачает Gradle/Maven в контейнере | PWA + APK через PWABuilder (делает человек в браузере, 5 минут) |
| Продакшен-деплой с ветки `main` требует слияния | в понедельник прошу разрешение на слияние в `main` или повышаю превью до продакшена |
| Казахские тексты пишет не носитель | `docs/I18N.md`: список строк на вычитку носителем |
