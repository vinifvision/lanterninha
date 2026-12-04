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

-- Revisão das entradas (dezembro de 2026)

-- Foto de perfil: o banco só limitava o tamanho. Agora precisa ser uma imagem JPEG
-- embutida (o mesmo formato que o app envia), e não um link para outro site.
alter table public.profiles
  add constraint profiles_avatar_shape
  check (avatar is null or avatar = '' or avatar ~ '^data:image/jpeg;base64,[A-Za-z0-9+/=]+$')
  not valid;

-- Filmes: o banco aceitava qualquer coisa em "data", de qualquer tamanho.
-- Um filme com review de 5 mil letras ocupa menos de 25 KB; 32 KB dá folga.
alter table public.films
  add constraint films_data_shape
  check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 32000)
  not valid;

-- Chave do filme ("m123" ou "t:" + título de até 120 letras).
alter table public.films
  add constraint films_key_len
  check (char_length(key) between 1 and 200)
  not valid;
