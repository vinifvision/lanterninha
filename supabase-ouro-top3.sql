-- Lanterninha de Ouro: até 3 escolhas por categoria, em ordem.
-- Como usar: no Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Rode depois de supabase-ouro.sql, supabase-ouro-regras.sql e supabase-ouro-categorias.sql.
-- Pode rodar mais de uma vez. Não apaga nenhum voto: os que já existem viram o 1º lugar.

begin;

-- 1) O lugar de cada escolha: 1, 2 ou 3. A decepção só tem o 1.
alter table public.ouro_votes add column if not exists place smallint not null default 1;
alter table public.ouro_votes drop constraint if exists ouro_votes_place_check;
alter table public.ouro_votes add constraint ouro_votes_place_check
  check (place between 1 and 3 and (category <> 'decepcao' or place = 1));

-- 2) Antes cabia um voto por categoria. Agora cabe um por lugar.
alter table public.ouro_votes drop constraint if exists ouro_votes_pkey;
alter table public.ouro_votes add constraint ouro_votes_pkey primary key (user_id, edition, category, place);

-- 3) A mesma escolha não pode ocupar dois lugares.
create unique index if not exists ouro_votes_sem_repetir
  on public.ouro_votes (user_id, edition, category, film_id, coalesce(person_id, 0));

-- 4) Enviar: igual ao de antes, agora com o lugar. O banco renumera (1, 2, 3), então nunca sobra um 2º sem 1º.
create or replace function public.ouro_send(ed text, votes jsonb)
returns void
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sem_conta'; end if;
  if not public.ouro_open(ed) then raise exception 'votacao_fechada'; end if;
  if not exists (select 1 from jsonb_array_elements(votes) v where v->>'category' <> 'decepcao') then
    raise exception 'sem_voto';
  end if;
  if public.ouro_seen_count() < 5 then raise exception 'poucos_filmes'; end if;
  if exists (select 1 from jsonb_array_elements(votes) v where not public.ouro_saw((v->>'film_id')::integer)) then
    raise exception 'filme_nao_visto';
  end if;
  delete from public.ouro_votes where user_id = auth.uid() and edition = ed;
  insert into public.ouro_votes (edition, category, place, film_id, person_id, info)
  select ed, v->>'category',
    row_number() over (partition by v->>'category' order by coalesce((v->>'place')::integer, 1), n),
    (v->>'film_id')::integer, (v->>'person_id')::integer, coalesce(v->'info', '{}'::jsonb)
  from jsonb_array_elements(votes) with ordinality as t(v, n);
end;
$$;
revoke all on function public.ouro_send(text, jsonb) from public, anon;
grant execute on function public.ouro_send(text, jsonb) to authenticated;

commit;
