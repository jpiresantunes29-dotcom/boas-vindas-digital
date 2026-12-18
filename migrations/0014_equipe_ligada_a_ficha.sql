-- Quem é da equipe passa a ter a sua ficha de membro ligada ao acesso:
-- uma pessoa, uma ficha. A tela da equipe mostra quem já fez o cadastro.
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.equipe
  add column if not exists pessoa_id uuid references public.pessoas (id) on delete set null,
  add column if not exists precisa_ficha boolean not null default true;

create unique index if not exists equipe_pessoa_idx
  on public.equipe (pessoa_id)
  where pessoa_id is not null;

comment on column public.equipe.pessoa_id is
  'Ficha (visitante ou membro) da mesma pessoa. Nulo = ainda sem ficha ligada.';
comment on column public.equipe.precisa_ficha is
  'Falso para quem não é membro da igreja (criador do sistema, conta da igreja): não conta como cadastro faltando.';

-- O criador do sistema não é membro da Aliança.
update public.equipe set precisa_ficha = false where criador and precisa_ficha;

-- Liga quem já tem ficha: mesmo celular e mesmo primeiro nome, sem ambiguidade.
update public.equipe e
set pessoa_id = achada.id
from (
  select e2.id as equipe_id, min(p.id::text)::uuid as id, count(*) as quantas
  from public.equipe e2
  join public.pessoas p
    on p.celular = e2.celular
   and lower(split_part(btrim(p.nome), ' ', 1)) = lower(split_part(btrim(e2.nome), ' ', 1))
  where e2.pessoa_id is null
  group by e2.id
) achada
where e.id = achada.equipe_id
  and achada.quantas = 1
  and e.pessoa_id is null
  and not exists (select 1 from public.equipe outra where outra.pessoa_id = achada.id);
