-- A ficha da pessoa passa a guardar o que o visitante já respondia e o membro
-- não tinha onde marcar: estado civil, tipo de moradia e como conheceu a igreja.
-- O cadastro de visitante continua levando esses dados para a ficha.
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.pessoas
  add column if not exists estado_civil text,
  add column if not exists tipo_moradia text,
  add column if not exists como_conheceu text,
  add column if not exists como_conheceu_outro text,
  add column if not exists convidado_por text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pessoas_estado_civil_check') then
    alter table public.pessoas add constraint pessoas_estado_civil_check
      check (estado_civil in ('solteiro', 'namorando', 'casado', 'viuvo', 'divorciado'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pessoas_tipo_moradia_check') then
    alter table public.pessoas add constraint pessoas_tipo_moradia_check
      check (tipo_moradia in ('casa', 'apartamento', 'condominio'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pessoas_como_conheceu_check') then
    alter table public.pessoas add constraint pessoas_como_conheceu_check
      check (como_conheceu in ('redes_sociais', 'convite', 'internet', 'outro'));
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- O cadastro de visitante leva os campos novos para a ficha
-- ---------------------------------------------------------------------------

create or replace function public.sincronizar_pessoa(v public.visitantes)
returns void
language plpgsql
set search_path = public
as $$
begin
  insert into pessoas as p (
    nome, celular, email, sexo, data_nascimento, endereco, numero, complemento,
    bairro, cidade, cep, pedido_oracao, pediu_visita_em, receber_mensagens,
    estado_civil, tipo_moradia, como_conheceu, como_conheceu_outro, convidado_por, created_at
  )
  values (
    btrim(v.nome), v.celular, v.email, v.sexo, v.data_nascimento, v.endereco,
    nullif(v.numero, ''), v.complemento, v.bairro, v.cidade, v.cep, v.pedido_oracao,
    case when v.deseja_receber_visita then v.created_at end,
    coalesce(v.aceita_mensagens, true),
    v.estado_civil, v.tipo_moradia, v.como_conheceu, v.como_conheceu_outro, v.convidado_por,
    v.created_at
  )
  on conflict (celular, chave_nome, (coalesce(data_nascimento, date '0001-01-01')))
  do update set
    email = coalesce(excluded.email, p.email),
    sexo = coalesce(excluded.sexo, p.sexo),
    endereco = excluded.endereco,
    numero = excluded.numero,
    complemento = excluded.complemento,
    bairro = excluded.bairro,
    cidade = excluded.cidade,
    cep = excluded.cep,
    pedido_oracao = coalesce(excluded.pedido_oracao, p.pedido_oracao),
    pediu_visita_em = coalesce(excluded.pediu_visita_em, p.pediu_visita_em),
    estado_civil = coalesce(excluded.estado_civil, p.estado_civil),
    tipo_moradia = coalesce(excluded.tipo_moradia, p.tipo_moradia),
    -- Como conheceu é a primeira resposta: uma ficha nova não a troca.
    como_conheceu = coalesce(p.como_conheceu, excluded.como_conheceu),
    como_conheceu_outro = case when p.como_conheceu is null then excluded.como_conheceu_outro else p.como_conheceu_outro end,
    convidado_por = case when p.como_conheceu is null then excluded.convidado_por else p.convidado_por end,
    -- Não marcar a caixinha de novo não cancela um aceite anterior.
    receber_mensagens = p.receber_mensagens or coalesce(v.aceita_mensagens, false),
    updated_at = now();
end;
$$;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.sincronizar_pessoa(public.visitantes) from public, anon, authenticated;
    grant execute on function public.sincronizar_pessoa(public.visitantes) to service_role;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Traz para as fichas existentes o que os visitantes já tinham respondido
-- ---------------------------------------------------------------------------

-- Estado civil e moradia: a resposta mais recente. Como conheceu: a primeira.
update public.pessoas p
set
  estado_civil = coalesce(p.estado_civil, recente.estado_civil),
  tipo_moradia = coalesce(p.tipo_moradia, recente.tipo_moradia)
from (
  select distinct on (v.celular, lower(regexp_replace(btrim(v.nome), '\s+', ' ', 'g')), v.data_nascimento)
    v.celular, lower(regexp_replace(btrim(v.nome), '\s+', ' ', 'g')) as chave_nome, v.data_nascimento,
    v.estado_civil, v.tipo_moradia
  from public.visitantes v
  order by v.celular, lower(regexp_replace(btrim(v.nome), '\s+', ' ', 'g')), v.data_nascimento, v.created_at desc
) recente
where p.celular = recente.celular
  and p.chave_nome = recente.chave_nome
  and p.data_nascimento is not distinct from recente.data_nascimento;

update public.pessoas p
set
  como_conheceu = primeira.como_conheceu,
  como_conheceu_outro = primeira.como_conheceu_outro,
  convidado_por = primeira.convidado_por
from (
  select distinct on (v.celular, lower(regexp_replace(btrim(v.nome), '\s+', ' ', 'g')), v.data_nascimento)
    v.celular, lower(regexp_replace(btrim(v.nome), '\s+', ' ', 'g')) as chave_nome, v.data_nascimento,
    v.como_conheceu, v.como_conheceu_outro, v.convidado_por
  from public.visitantes v
  where v.como_conheceu is not null
  order by v.celular, lower(regexp_replace(btrim(v.nome), '\s+', ' ', 'g')), v.data_nascimento, v.created_at
) primeira
where p.como_conheceu is null
  and p.celular = primeira.celular
  and p.chave_nome = primeira.chave_nome
  and p.data_nascimento is not distinct from primeira.data_nascimento;

comment on column public.pessoas.estado_civil is 'Estado civil, respondido no cadastro de visitante ou de membro.';
comment on column public.pessoas.tipo_moradia is 'Casa, apartamento ou condomínio — ajuda o casal na visita.';
comment on column public.pessoas.como_conheceu is 'Como a pessoa conheceu a igreja (primeira resposta).';
