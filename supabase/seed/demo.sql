-- Test data for the demo. Every row is is_demo = true and is shown with the
-- "ТЕСТОВЫЕ ДАННЫЕ / СЫНАҚ ДЕРЕКТЕРІ" badge. Names say "Демо" so nobody can
-- mistake them for real Temirtau organizations. Remove with reset_demo().
with o as (
  insert into orgs (place_id, name, kind, description_ru, description_kk, address_text, tags, safe_formats, host_first_name,
                    complaint_channel, verified_status, verified_by, verified_at, source, is_demo)
  values
  ('temirtau', 'Демо: IT-студия', 'business', 'Тестовая организация: делает сайты и чат-ботов для местного бизнеса.',
   'Сынақ ұйымы: жергілікті бизнеске сайттар мен чат-боттар жасайды.', 'Темиртау (тестовый адрес)', '{it,creative,business}',
   '{job_shadow,micro_task}', 'Демо', 'через модератора Таңдау', 'verified', 'demo seed', now(), 'тестовые данные', true),
  ('temirtau', 'Демо: клиника', 'clinic', 'Тестовая организация: частная клиника, приём терапевта и лаборатория.',
   'Сынақ ұйымы: жеке клиника, терапевт қабылдауы және зертхана.', 'Темиртау (тестовый адрес)', '{medicine,service}',
   '{job_shadow,excursion}', 'Демо', 'через модератора Таңдау', 'verified', 'demo seed', now(), 'тестовые данные', true),
  ('temirtau', 'Демо: сервис ремонта авто', 'business', 'Тестовая организация: диагностика и ремонт автомобилей.',
   'Сынақ ұйымы: көлік диагностикасы мен жөндеу.', 'Темиртау (тестовый адрес)', '{engineering,service,business}',
   '{job_shadow}', 'Демо', 'через модератора Таңдау', 'verified', 'demo seed', now(), 'тестовые данные', true)
  returning id, name
)
insert into opportunities (place_id, org_id, kind, title_ru, title_kk, description_ru, description_kk, task_brief, tags,
                           starts_at, duration_minutes, capacity, location_text, group_format, is_demo)
select 'temirtau', o.id, v.kind::opp_kind, v.title_ru, v.title_kk, v.descr_ru, v.descr_kk, v.brief, v.tags::text[],
       date_trunc('day', now()) + (v.days || ' days')::interval + interval '10 hours' - interval '5 hours',
       v.minutes, v.capacity, 'Темиртау (тестовый адрес)', v.fmt, true
from o
join (values
  ('Демо: IT-студия', 'job_shadow', 'Полдня с разработчиком', 'Әзірлеушімен жарты күн',
   'Посмотришь, как делают сайт для заказчика, и попробуешь поправить страницу сам.',
   'Тапсырыс берушіге сайт қалай жасалатынын көріп, бетті өзің түзетіп көресің.', null, '{it,creative}', 5, 180, 3, 'group'),
  ('Демо: IT-студия', 'micro_task', 'Задача: текст для чат-бота кафе', 'Тапсырма: кафеге арналған чат-бот мәтіні',
   'Напиши 5 ответов чат-бота на частые вопросы гостей. Разработчик разберёт твой вариант по видеосвязи.',
   'Қонақтардың жиі қоятын сұрақтарына чат-боттың 5 жауабын жаз. Әзірлеуші нұсқаңды бейнебайланыста талдайды.',
   'Кафе часто спрашивают: часы работы, доставка, меню для детей. Напиши ответы до 300 знаков.', '{it,business,creative}', 3, 60, 5, 'online'),
  ('Демо: клиника', 'job_shadow', 'Утро в клинике: регистратура и лаборатория', 'Клиникадағы таң: тіркеу бөлімі және зертхана',
   'Увидишь, как устроен приём пациентов и что делает лаборант. Без контакта с пациентами.',
   'Науқастарды қабылдау қалай ұйымдастырылғанын және зертханашы не істейтінін көресің. Науқастармен байланыссыз.', null, '{medicine}', 8, 150, 2, 'group'),
  ('Демо: сервис ремонта авто', 'job_shadow', 'Диагностика машины своими глазами', 'Көлік диагностикасын өз көзіңмен көр',
   'Мастер покажет компьютерную диагностику и объяснит, как стать автоэлектриком.',
   'Шебер компьютерлік диагностиканы көрсетіп, автоэлектрик қалай болуға болатынын түсіндіреді.', null, '{engineering}', 12, 120, 3, 'group')
) as v(org_name, kind, title_ru, title_kk, descr_ru, descr_kk, brief, tags, days, minutes, capacity, fmt) on v.org_name = o.name;
