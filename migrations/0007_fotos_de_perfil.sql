-- Foto de perfil das fichas. A imagem fica numa tabela à parte para as
-- listas de pessoas não carregarem fotos sem precisar.
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.pessoas
  add column if not exists foto_em timestamptz;

comment on column public.pessoas.foto_em is
  'Quando a foto de perfil foi trocada. Nulo = sem foto (mostra as iniciais).';

create table if not exists public.fotos (
  pessoa_id uuid primary key references public.pessoas (id) on delete cascade,
  -- JPEG já reduzido no celular (até ~300 KB), em base64.
  imagem text not null,
  atualizada_em timestamptz not null default now()
);

alter table public.fotos enable row level security;
