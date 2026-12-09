-- Foto de perfil de quem é da equipe (cada um põe a sua em "Meu perfil").
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.equipe
  add column if not exists foto_em timestamptz;

create table if not exists public.fotos_equipe (
  equipe_id uuid primary key references public.equipe (id) on delete cascade,
  imagem text not null,
  atualizada_em timestamptz not null default now()
);

alter table public.fotos_equipe enable row level security;
