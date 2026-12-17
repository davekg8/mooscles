-- Semaine 9 complète : le challenge se termine le dimanche 20 décembre 2026 (au lieu du jeudi 17).
alter table public.daily_entries drop constraint daily_entries_date_check;
alter table public.daily_entries add constraint daily_entries_date_check
  check (date between '2026-10-19' and '2026-12-20');
