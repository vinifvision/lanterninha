-- Lanterninha: anel de "review nova" nos rostos dos amigos (dinâmica do Stories).
-- Guarda até quando você já viu as reviews de cada amigo. Uma linha por amigo.
-- Como usar: no painel do Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez sem problema. Só cria coisas novas, não mexe no que já existe.

create table if not exists public.friend_seen (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,   -- quem viu
  friend_id uuid not null references auth.users(id) on delete cascade,                    -- de quem viu
  seen_until timestamptz not null,   -- data da review mais nova que você já abriu desse amigo
  primary key (user_id, friend_id),
  check (user_id <> friend_id),
  check (seen_until <= now() + interval '1 day')
);

alter table public.friend_seen enable row level security;

-- Ler: só as suas próprias linhas
drop policy if exists "friend_seen: ler" on public.friend_seen;
create policy "friend_seen: ler" on public.friend_seen
  for select using (user_id = auth.uid());

-- Marcar como visto: só em seu próprio nome e só para um amigo
drop policy if exists "friend_seen: marcar" on public.friend_seen;
create policy "friend_seen: marcar" on public.friend_seen
  for insert with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
        and ((f.requester = auth.uid() and f.addressee = friend_id) or (f.requester = friend_id and f.addressee = auth.uid()))
    )
  );

-- Atualizar: só as suas próprias linhas
drop policy if exists "friend_seen: atualizar" on public.friend_seen;
create policy "friend_seen: atualizar" on public.friend_seen
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());
