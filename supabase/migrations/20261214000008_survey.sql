-- Ninth-graders can be 13: the anonymous survey gets a 12-13 age band.
alter table survey_responses drop constraint if exists survey_responses_age_band_check;
alter table survey_responses add constraint survey_responses_age_band_check check (age_band in ('12-13', '14-15', '16-17', '18+'));
create index if not exists survey_responses_key_idx on survey_responses (survey_key, place_id) where not is_demo;
