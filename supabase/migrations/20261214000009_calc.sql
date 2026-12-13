-- Calculator "stay or go" and the 1-3-5 ladder: official figures with source and date.
-- Every number below was opened in the source file on 13.12.2026 (see docs/research/calc.md).

-- How a monthly cost was worked out from the source (area × price per m², share of the minimum, trips × fare).
alter table cost_items add column if not exists basis_ru text check (char_length(basis_ru) <= 300);
alter table cost_items add column if not exists basis_kk text check (char_length(basis_kk) <= 300);
create unique index if not exists cost_items_place_item_idx on cost_items (place_id, item) where not is_demo;

-- Wages by industry: the median (half earn less) for the region or city, and the city mean where it exists.
create table if not exists wage_stats (
  id uuid primary key default gen_random_uuid(),
  place_id text not null references places (id),
  industry text not null check (industry in ('all', 'industry', 'construction', 'trade', 'transport', 'hospitality', 'it', 'education', 'health', 'arts')),
  measure text not null check (measure in ('median', 'mean')),
  amount int not null check (amount > 0),
  period text not null check (char_length(period) <= 40),
  source text not null check (char_length(source) between 2 and 300),
  source_url text not null,
  as_of date not null,
  geo_level geo_level not null,
  is_demo boolean not null default false,
  unique (place_id, industry, measure)
);
alter table wage_stats enable row level security;

-- A team-entered path (from a call with an employer) can point to an industry for the calculator.
alter table career_paths add column if not exists industry text
  check (industry in ('all', 'industry', 'construction', 'trade', 'transport', 'hospitality', 'it', 'education', 'health', 'arts'));
alter table career_paths add column if not exists source_note text check (char_length(source_note) <= 300);

-- Costs ----------------------------------------------------------------------
insert into cost_items (place_id, item, amount_min, amount_max, source, source_url, as_of, geo_level, basis_ru, basis_kk) values
('temirtau', 'rent_1room', 153300, 204400,
 'БНС, «Цены на рынке жилья», ноябрь 2026: аренда в Караганде', 'https://stat.gov.kz/api/iblock/element/358660/file/ru/', '2026-11-30', 'region',
 'Караганда: 5 110 ₸ за м² в месяц × 30–40 м². Темиртау в таблице нет, берём Караганду (14 км).',
 'Қарағанды: айына 1 м² үшін 5 110 ₸ × 30–40 м². Кестеде Теміртау жоқ, Қарағандыны аламыз (14 км).'),
('astana', 'rent_1room', 188430, 251240,
 'БНС, «Цены на рынке жилья», ноябрь 2026: аренда в Астане', 'https://stat.gov.kz/api/iblock/element/358660/file/ru/', '2026-11-30', 'city',
 'Астана: 6 281 ₸ за м² в месяц × 30–40 м².', 'Астана: айына 1 м² үшін 6 281 ₸ × 30–40 м².'),
('almaty', 'rent_1room', 186780, 249040,
 'БНС, «Цены на рынке жилья», ноябрь 2026: аренда в Алматы', 'https://stat.gov.kz/api/iblock/element/358660/file/ru/', '2026-11-30', 'city',
 'Алматы: 6 226 ₸ за м² в месяц × 30–40 м².', 'Алматы: айына 1 м² үшін 6 226 ₸ × 30–40 м².'),
('temirtau', 'food', 35938, 45296,
 'БНС, прожиточный минимум, III кв. 2026: Карагандинская область', 'https://stat.gov.kz/api/iblock/element/348039/file/ru/', '2026-09-30', 'region',
 'Продукты = 55% прожиточного минимума взрослого (женщины 65 342 ₸, мужчины 82 356 ₸). Это минимум, а не средние траты.',
 'Азық-түлік = ересектің ең төменгі күнкөріс деңгейінің 55%-ы (әйелдер 65 342 ₸, ерлер 82 356 ₸). Бұл орташа шығын емес, ең аз шама.'),
('astana', 'food', 38912, 49024,
 'БНС, прожиточный минимум, III кв. 2026: Астана', 'https://stat.gov.kz/api/iblock/element/348039/file/ru/', '2026-09-30', 'city',
 'Продукты = 55% прожиточного минимума взрослого (женщины 70 749 ₸, мужчины 89 134 ₸). Это минимум, а не средние траты.',
 'Азық-түлік = ересектің ең төменгі күнкөріс деңгейінің 55%-ы (әйелдер 70 749 ₸, ерлер 89 134 ₸). Бұл орташа шығын емес, ең аз шама.'),
('almaty', 'food', 41796, 52671,
 'БНС, прожиточный минимум, III кв. 2026: Алматы', 'https://stat.gov.kz/api/iblock/element/348039/file/ru/', '2026-09-30', 'city',
 'Продукты = 55% прожиточного минимума взрослого (женщины 75 992 ₸, мужчины 95 765 ₸). Это минимум, а не средние траты.',
 'Азық-түлік = ересектің ең төменгі күнкөріс деңгейінің 55%-ы (әйелдер 75 992 ₸, ерлер 95 765 ₸). Бұл орташа шығын емес, ең аз шама.'),
('temirtau', 'transport', 4400, 6000,
 '«Индустриальная Караганда», 06.03.2025: проезд в Темиртау с 1 апреля 2025', 'https://inkaraganda.kz/novosti/regiony/stoimost-proezda-v-avtobusah-temirtau-povysitsja-s-1-aprelja/', '2025-04-01', 'city',
 '100 ₸ за поездку по карте ONAY! × 44–60 поездок в месяц.', 'ONAY! картасымен бір жол 100 ₸ × айына 44–60 жол.'),
('astana', 'transport', 6600, 9000,
 'AIR Press, 15.10.2026: постановление акимата Астаны о тарифах', 'https://airpress.kz/social/astana-nalichnaya-oplata-proezda-tarify-avtobusy/', '2026-10-15', 'city',
 '150 ₸ за поездку безналично × 44–60 поездок в месяц.', 'Қолма-қолсыз бір жол 150 ₸ × айына 44–60 жол.'),
('almaty', 'transport', 5280, 7200,
 'AIR Press, 01.11.2026: тарифы акимата Алматы', 'https://airpress.kz/social/stoimost-proezda-v-almaty/', '2026-11-01', 'city',
 '120 ₸ за поездку × 44–60 поездок в месяц (проездной без ограничений — 9 900 ₸).',
 'Бір жол 120 ₸ × айына 44–60 жол (шексіз жол жүру билеті — 9 900 ₸).')
on conflict do nothing;

-- Wages ----------------------------------------------------------------------
insert into wage_stats (place_id, industry, measure, amount, period, source, source_url, as_of, geo_level)
select p.place_id, v.industry, 'median', case p.place_id when 'temirtau' then v.kar when 'astana' then v.ast else v.alm end,
       '2026', 'БНС: медианная зарплата по видам деятельности и регионам, 2026 (без малых предприятий)',
       'https://stat.gov.kz/api/iblock/element/472667/file/ru/', '2026-11-02',
       case p.place_id when 'temirtau' then 'region'::geo_level else 'city'::geo_level end
from (values ('temirtau'), ('astana'), ('almaty')) as p (place_id)
cross join (values
  ('all', 364788, 444729, 429633),
  ('industry', 521186, 513019, 466404),
  ('construction', 477108, 579375, 499430),
  ('trade', 308695, 362475, 466867),
  ('transport', 471830, 536345, 520802),
  ('hospitality', 286944, 356722, 413476),
  ('it', 390294, 754825, 548024),
  ('education', 274892, 366631, 349647),
  ('health', 289508, 335070, 350273),
  ('arts', 236721, 432000, 363326)
) as v (industry, kar, ast, alm)
on conflict (place_id, industry, measure) do nothing;

insert into wage_stats (place_id, industry, measure, amount, period, source, source_url, as_of, geo_level)
select 'temirtau', v.industry, 'mean', v.amount, 'III кв. 2026',
       'БНС, Карагандинская обл.: среднемесячная зарплата по видам деятельности по городам, III кв. 2026',
       'https://stat.gov.kz/api/iblock/element/region/43087/file/ru/', '2026-09-30', 'city'
from (values
  ('industry', 546248), ('construction', 504864), ('trade', 451175), ('transport', 537977), ('hospitality', 271051),
  ('it', 165000), ('education', 298442), ('health', 292604), ('arts', 261127)
) as v (industry, amount)
on conflict (place_id, industry, measure) do nothing;
