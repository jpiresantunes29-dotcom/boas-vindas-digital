-- Criador do sistema: responsável que faz a manutenção, mas não vai às
-- visitas nem recebe os avisos do dia a dia.
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.equipe
  add column if not exists criador boolean not null default false;

comment on column public.equipe.criador is
  'Quem mantém o sistema: tem acesso de responsável, fica fora de "Quem vai" e dos avisos.';
