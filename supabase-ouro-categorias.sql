-- Lanterninha de Ouro: três categorias novas (terror, animacao e roubado). Passam a ser 14.
-- Como usar: rode depois do supabase-ouro.sql e do supabase-ouro-regras.sql. No Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez. Não apaga nenhum voto e não guarda nenhum dado novo.

begin;
alter table public.ouro_votes drop constraint if exists ouro_votes_category_check;
alter table public.ouro_votes add constraint ouro_votes_category_check check (category in
  ('foto','roteiro','trilha','design','surpresa','decepcao','terror','atriz','ator','animacao','dir','roubado','nac','ano'));
commit;
