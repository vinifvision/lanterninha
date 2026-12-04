-- Validação no banco: data de quando viu o filme não pode estar no futuro.
-- O app já corrige isso (pastDate), mas o banco é a última barreira:
-- qualquer um com a chave anon pode mandar dados direto pela API, sem passar pelo app.
-- Folga de 1 dia: no Brasil à noite, o "hoje" do servidor (UTC) já é amanhã.
-- NOT VALID: vale para o que entrar daqui em diante, sem travar por dados antigos.

alter table public.films
  add constraint films_d_nao_futura
  check (data->>'d' is null or data->>'d' <= to_char(now() + interval '1 day', 'YYYY-MM-DD'))
  not valid;

alter table public.cine_tags
  add constraint cine_tags_seen_nao_futura
  check (seen is null or seen <= to_char(now() + interval '1 day', 'YYYY-MM-DD'))
  not valid;
