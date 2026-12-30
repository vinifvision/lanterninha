-- Lanterninha de Ouro: regras para a votação ser justa.
-- 1) Só vale votar em filme marcado como visto na sua conta.
-- 2) Só vota quem já marcou pelo menos 5 filmes como vistos, de qualquer ano.
-- Como usar: rode depois do supabase-ouro.sql. No painel do Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez sem problema. Não apaga nenhum voto e não guarda nenhum dado novo.

-- Quantos filmes você já viu ("Quero ver" não conta)
create or replace function public.ouro_seen_count()
returns integer
language sql stable set search_path = '' as $$
  select count(*)::integer from public.films f
  where f.user_id = auth.uid() and coalesce(f.data->>'st', '') <> 'want';
$$;

-- Você já viu este filme? ("m123" é a chave do filme 123 do TMDB na tabela films)
create or replace function public.ouro_saw(film integer)
returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.films f
    where f.user_id = auth.uid() and f.key = 'm' || film and coalesce(f.data->>'st', '') <> 'want'
  );
$$;

revoke all on function public.ouro_seen_count() from public, anon;
revoke all on function public.ouro_saw(integer) from public, anon;
grant execute on function public.ouro_seen_count() to authenticated;
grant execute on function public.ouro_saw(integer) to authenticated;

-- A regra de votar (RLS) ganha as duas condições. Vale também para quem tentar mandar o voto por fora do app.
drop policy if exists "ouro_votes: votar" on public.ouro_votes;
create policy "ouro_votes: votar" on public.ouro_votes
  for insert to authenticated with check (
    user_id = auth.uid()
    and public.ouro_open(edition)
    and public.ouro_seen_count() >= 5
    and public.ouro_saw(film_id)
  );

-- O envio confere antes, para o app conseguir explicar o que faltou.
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
  insert into public.ouro_votes (edition, category, film_id, person_id, info)
  select ed, v->>'category', (v->>'film_id')::integer, (v->>'person_id')::integer, coalesce(v->'info', '{}'::jsonb)
  from jsonb_array_elements(votes) v;
end;
$$;
revoke all on function public.ouro_send(text, jsonb) from public, anon;
grant execute on function public.ouro_send(text, jsonb) to authenticated;
