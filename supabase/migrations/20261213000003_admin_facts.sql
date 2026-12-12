-- Removes every test (demo) row. Real organizations, students and evidence stay.
-- Returns how many rows went from each table.
create or replace function reset_demo()
returns jsonb
language plpgsql
set search_path = public, pg_temp
as $$
declare
  result jsonb := '{}'::jsonb;
  n int;
begin
  delete from bookings where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('bookings', n);
  delete from opportunities where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('opportunities', n);
  delete from mentors where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('mentors', n);
  delete from orgs where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('orgs', n);
  delete from career_paths where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('career_paths', n);
  delete from career_steps where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('career_steps', n);
  delete from cost_items where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('cost_items', n);
  delete from facts where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('facts', n);
  delete from student_sessions where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('student_sessions', n);
  delete from survey_responses where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('survey_responses', n);
  delete from interviews where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('interviews', n);
  delete from hypotheses where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('hypotheses', n);
  delete from usability_sessions where is_demo; get diagnostics n = row_count; result := result || jsonb_build_object('usability_sessions', n);
  return result;
end;
$$;
revoke all on function reset_demo() from public, anon, authenticated;

-- Verified numbers (see docs/research/temirtau.md). Each says what it measures,
-- for which territory and when, and links to the source. Not demo data.
insert into facts (key, value_text, measure_ru, measure_kk, geo_ru, geo_kk, period, source_name, source_url, source_type, caveat_ru, caveat_kk, place_id, sort) values
('temirtau_population_5y', '−5,2%',
 'жителей стало в Темиртау за 5 лет: 175 758 человек на 1 января 2026 года, на 9 651 меньше, чем в 2021-м',
 'Теміртау тұрғындары 5 жылда азайды: 2026 жылғы 1 қаңтарда 175 758 адам, 2021 жылмен салыстырғанда 9 651 адамға аз',
 'город Темиртау', 'Теміртау қаласы', '01.01.2021 → 01.01.2026',
 'Бюро национальной статистики (таблица через QazAtlas)', 'https://qazatlas.kz/ru/city/temirtau/naselenie', 'official',
 null, null, 'temirtau', 10),
('temirtau_sme_growth', '+11%',
 'малых и средних предприятий стало в Темиртау за два года: 10 366 → 11 555. Работа есть не только на комбинате',
 'Теміртауда шағын және орта кәсіпорын екі жылда көбейді: 10 366 → 11 555. Жұмыс тек комбинатта емес',
 'город Темиртау', 'Теміртау қаласы', '2022 → 2024',
 'Институт экономических исследований, «Моногорода: Темиртау», 13.03.2025', 'https://eri.kz/ru/Issledovanija_instituta/Regionalnye_issledovanija/Monogoroda/id=7201/arch=2025_3', 'analytics',
 null, null, 'temirtau', 20),
('juz40_not_returning', '57,4%',
 'участников опроса школьников не планируют возвращаться в родной регион после учёбы',
 'оқушылар сауалнамасына қатысқандардың оқудан кейін туған өңіріне оралуды жоспарламайды',
 'Казахстан, онлайн-опрос', 'Қазақстан, онлайн-сауалнама', '22.10.2026',
 'Опрос JUZ40 в пересказе DigitalBusiness.kz', 'https://digitalbusiness.kz/2026-10-22/issledovanie-shkolnikov-v-kazahstane-viyavilo-problemu-o-kotoroy-redko-govoryat-vsluh/', 'survey',
 '13 246 школьников, 98,2% из 11 класса; выборка не репрезентативна, отдельно по Темиртау данных нет.',
 '13 246 оқушы, 98,2%-ы 11-сыныптан; іріктеме репрезентативті емес, Теміртау бойынша бөлек дерек жоқ.',
 null, 30),
('juz40_barriers', '51,3%',
 'участников того же опроса среди препятствий для возвращения назвали мало возможностей для карьерного роста; 46,1% — нехватку рабочих мест',
 'сол сауалнамаға қатысқандардың оралуға кедергі ретінде мансаптық өсу мүмкіндігінің аздығын атады; 46,1%-ы — жұмыс орнының жетіспеуін',
 'Казахстан, онлайн-опрос', 'Қазақстан, онлайн-сауалнама', '22.10.2026',
 'Опрос JUZ40 в пересказе DigitalBusiness.kz', 'https://digitalbusiness.kz/2026-10-22/issledovanie-shkolnikov-v-kazahstane-viyavilo-problemu-o-kotoroy-redko-govoryat-vsluh/', 'survey',
 'Тот же опрос и те же ограничения выборки.', 'Сол сауалнама, іріктеменің шектеулері де сол.',
 null, 40),
('karaganda_migration_2026', '−2 476',
 'человек — миграционное сальдо Карагандинской области за январь–август 2026 года: уехало больше, чем приехало',
 'адам — Қарағанды облысының 2026 жылғы қаңтар–тамыздағы көші-қон сальдосы: кеткендер келгендерден көп',
 'Карагандинская область', 'Қарағанды облысы', '01.2026 → 08.2026',
 'Бюро национальной статистики, страница региона', 'https://stat.gov.kz/ru/region/karagandy/', 'official',
 'Цифра по области, не по Темиртау. Разбивки по возрасту нет.', 'Облыс бойынша дерек, Теміртау бойынша емес. Жас бойынша бөлінбеген.',
 null, 50);
