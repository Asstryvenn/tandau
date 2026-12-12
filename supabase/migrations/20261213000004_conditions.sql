-- Catalog of "conditions of my return". Ids are used by the matching code
-- (src/lib/match/types.ts); screen texts live in src/i18n/messages/*.json,
-- titles here are for reports and the admin.
insert into conditions (id, rule, title_ru, title_kk, sort) values
  ('field',        'field',         'Работа в моей сфере',                       'Өз саламдағы жұмыс',                         10),
  ('salary_from',  'salary',        'Зарплата не ниже моей планки',              'Жалақы менің деңгейімнен төмен емес',         20),
  ('try_first',    'opportunities', 'Попробовать работу до выбора профессии',    'Мамандық таңдамай тұрып жұмысты байқап көру', 30),
  ('mentor',       'mentor',        'Поговорить с тем, кто уже работает здесь',  'Мұнда жұмыс істейтін адаммен сөйлесу',        40),
  ('study_nearby', 'study',         'Учиться недалеко от дома',                  'Үйге жақын жерде оқу',                         50),
  ('housing',      'cost',          'Понимать, сколько стоит жить отдельно',     'Бөлек тұру қанша тұратынын түсіну',            60),
  ('community',    'self_check',    'Свои люди и занятия по душе',               'Өз ортам және ұнайтын іс',                     70)
on conflict (id) do nothing;

-- City average salary: used by "salary_from" when there is no data by profession.
-- Not shown in the home list (is_published = false), read by key.
insert into facts (key, value_text, measure_ru, measure_kk, geo_ru, geo_kk, period, source_name, source_url, source_type, caveat_ru, caveat_kk, place_id, sort, is_published) values
('temirtau_avg_salary', '371 118 ₸',
 'средняя зарплата в Темиртау', 'Теміртаудағы орташа жалақы',
 'город Темиртау', 'Теміртау қаласы', 'III кв. 2024',
 'Институт экономических исследований, «Моногорода: Темиртау», 13.03.2025', 'https://eri.kz/ru/Issledovanija_instituta/Regionalnye_issledovanija/Monogoroda/id=7201/arch=2025_3', 'analytics',
 'Средняя по городу: не по профессии и не для начинающих.', 'Қала бойынша орташа: мамандық бойынша емес және жаңадан бастағандар үшін емес.',
 'temirtau', 100, false)
on conflict (key) do nothing;
