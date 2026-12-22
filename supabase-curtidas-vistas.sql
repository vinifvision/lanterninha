-- Lanterninha: aviso "Fulano curtiu sua review".
-- Guarda até quando você já viu as curtidas de cada review sua. Uma linha por filme, e só você lê.
-- Como usar: no painel do Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez sem problema. Só cria coisas novas, não mexe no que já existe.

create table if not exists public.likes_seen (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  film_key text not null check (char_length(film_key) between 1 and 200),
  seen_until timestamptz not null check (seen_until <= now() + interval '1 day'),
  primary key (user_id, film_key)
);

alter table public.likes_seen enable row level security;
grant select, insert, update on public.likes_seen to authenticated;

-- Ler, marcar e atualizar: só as suas linhas
drop policy if exists "likes_seen: ler" on public.likes_seen;
create policy "likes_seen: ler" on public.likes_seen
  for select using (user_id = auth.uid());

drop policy if exists "likes_seen: marcar" on public.likes_seen;
create policy "likes_seen: marcar" on public.likes_seen
  for insert with check (user_id = auth.uid());

drop policy if exists "likes_seen: atualizar" on public.likes_seen;
create policy "likes_seen: atualizar" on public.likes_seen
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
