-- Lanterninha de Ouro: as edições da premiação e os votos.
-- Como usar: no painel do Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez sem problema. Só cria coisas novas, não mexe no que já existe.

-- 1) As edições e as datas de cada uma. O prazo mora aqui, e o app lê daqui.
create table if not exists public.ouro_editions (
  id text primary key check (id ~ '^[a-z0-9]{4,10}$'),
  opens_at timestamptz not null,    -- abre a votação
  closes_at timestamptz not null,   -- fecha a votação
  result_at timestamptz not null,   -- hora do resultado
  check (opens_at < closes_at),
  check (id = 'teste' or result_at >= closes_at)
);

-- O -03:00 é o horário de Recife. "teste" fica sempre aberta e guarda os votos de teste separados.
insert into public.ouro_editions (id, opens_at, closes_at, result_at) values
  ('2026',  '2027-01-01 00:00-03:00', '2027-01-16 00:00-03:00', '2027-01-16 19:00-03:00'),
  ('teste', '2026-12-01 00:00-03:00', '2027-03-01 00:00-03:00', '2026-12-01 00:00-03:00')
on conflict (id) do nothing;

alter table public.ouro_editions enable row level security;
revoke all on public.ouro_editions from anon, authenticated;
grant select on public.ouro_editions to anon, authenticated;

-- As datas são públicas. Não há regra de escrita: só você muda, pelo painel.
drop policy if exists "ouro_editions: ler" on public.ouro_editions;
create policy "ouro_editions: ler" on public.ouro_editions
  for select using (true);

-- 2) A votação desta edição está aberta agora? Quem responde é o relógio do banco, não o do celular.
create or replace function public.ouro_open(ed text)
returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.ouro_editions e
    where e.id = ed and now() >= e.opens_at and now() < e.closes_at
  );
$$;
revoke all on function public.ouro_open(text) from public, anon;
grant execute on function public.ouro_open(text) to authenticated;

-- 3) Os votos: um por pessoa, por edição e por categoria.
create table if not exists public.ouro_votes (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  edition text not null references public.ouro_editions(id) on delete cascade,
  category text not null check (category in
    ('foto','roteiro','trilha','design','surpresa','decepcao','atriz','ator','dir','nac','ano')),
  film_id integer not null check (film_id > 0),   -- id do filme no TMDB
  person_id integer check (person_id > 0),        -- id da pessoa no TMDB (só atriz, ator e direção)
  info jsonb not null default '{}' check (jsonb_typeof(info) = 'object' and pg_column_size(info) < 1500),
  sent_at timestamptz not null default now(),
  primary key (user_id, edition, category),
  check ((category in ('atriz','ator','dir')) = (person_id is not null))
);

alter table public.ouro_votes enable row level security;
revoke all on public.ouro_votes from anon, authenticated;
grant select, insert, delete on public.ouro_votes to authenticated;

-- Ler: só os seus, a qualquer momento
drop policy if exists "ouro_votes: ler os seus" on public.ouro_votes;
create policy "ouro_votes: ler os seus" on public.ouro_votes
  for select to authenticated using (user_id = auth.uid());

-- Votar: só no seu nome e só com a votação aberta
drop policy if exists "ouro_votes: votar" on public.ouro_votes;
create policy "ouro_votes: votar" on public.ouro_votes
  for insert to authenticated with check (user_id = auth.uid() and public.ouro_open(edition));

-- Tirar: só os seus e só com a votação aberta
drop policy if exists "ouro_votes: tirar" on public.ouro_votes;
create policy "ouro_votes: tirar" on public.ouro_votes
  for delete to authenticated using (user_id = auth.uid() and public.ouro_open(edition));

-- 4) Enviar: troca todos os seus votos de uma vez. Se algo falhar no meio, os antigos continuam.
create or replace function public.ouro_send(ed text, votes jsonb)
returns void
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'sem_conta'; end if;
  if not public.ouro_open(ed) then raise exception 'votacao_fechada'; end if;
  if not exists (select 1 from jsonb_array_elements(votes) v where v->>'category' <> 'decepcao') then
    raise exception 'sem_voto';
  end if;
  delete from public.ouro_votes where user_id = auth.uid() and edition = ed;
  insert into public.ouro_votes (edition, category, film_id, person_id, info)
  select ed, v->>'category', (v->>'film_id')::integer, (v->>'person_id')::integer, coalesce(v->'info', '{}'::jsonb)
  from jsonb_array_elements(votes) v;
end;
$$;
revoke all on function public.ouro_send(text, jsonb) from public, anon;
grant execute on function public.ouro_send(text, jsonb) to authenticated;
