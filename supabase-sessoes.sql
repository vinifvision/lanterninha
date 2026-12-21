-- Lanterninha: guardar cada vez que você viu um filme (o "Revi").
-- As vezes anteriores ficam dentro do próprio filme (films.data, campo "old"), então não há tabela nova
-- e as regras de acesso (RLS) da tabela films continuam valendo do mesmo jeito.
-- O que muda: o limite de tamanho de um filme sobe de 32 KB para 256 KB,
-- porque um filme revisto pode ter várias reviews. O app guarda no máximo 30 vezes anteriores.
-- Como usar: no painel do Supabase, abra "SQL Editor", cole tudo isto e clique em "Run".
-- Pode rodar mais de uma vez sem problema. Não mexe em nenhum filme já salvo.

alter table public.films
  drop constraint if exists films_data_shape,
  add constraint films_data_shape
  check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 256000)
  not valid;
