-- Equipe de visitas e aniversários.
-- Pode ser executada mais de uma vez sem duplicar nada.

-- ---------------------------------------------------------------------------
-- Cadastro de visitantes
-- ---------------------------------------------------------------------------

alter table public.visitantes
  add column if not exists cep text,
  add column if not exists aceita_whatsapp boolean not null default false,
  add column if not exists consentimento_privacidade_em timestamptz,
  add column if not exists aceita_mensagens boolean;

comment on column public.visitantes.aceita_mensagens is
  'Aceite de mensagens da igreja (aniversário). Nulo = cadastro anterior à caixinha.';

-- ---------------------------------------------------------------------------
-- Pessoas: uma ficha por visitante ou membro
-- ---------------------------------------------------------------------------

create table if not exists public.pessoas (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  chave_nome text generated always as (lower(regexp_replace(btrim(nome), '\s+', ' ', 'g'))) stored,
  celular text not null default '',
  email text,
  tipo text not null default 'visitante' check (tipo in ('visitante', 'membro')),
  sexo text check (sexo in ('masculino', 'feminino')),
  data_nascimento date,
  endereco text,
  numero text,
  complemento text,
  bairro text,
  cidade text,
  cep text,
  pedido_oracao text,
  pediu_visita_em timestamptz,
  observacoes text,
  receber_mensagens boolean not null default true,
  parou_mensagens_em timestamptz,
  autorizacao_responsavel boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Mesma pessoa = mesmo celular, nome e nascimento.
create unique index if not exists pessoas_unica_idx
  on public.pessoas (celular, chave_nome, (coalesce(data_nascimento, date '0001-01-01')));

-- ---------------------------------------------------------------------------
-- Equipe e sessões
-- ---------------------------------------------------------------------------

create table if not exists public.equipe (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  celular text not null unique,
  papel text not null check (papel in ('responsavel', 'visitador')),
  senha_hash text not null,
  ativo boolean not null default true,
  falhas_login integer not null default 0,
  bloqueado_ate timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.sessoes (
  token_hash text primary key,
  equipe_id uuid not null references public.equipe (id) on delete cascade,
  expira_em timestamptz not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Visitas
-- ---------------------------------------------------------------------------

create table if not exists public.visitas (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null references public.pessoas (id) on delete cascade,
  data date not null,
  hora time not null,
  endereco text not null,
  observacao text,
  situacao text not null default 'marcada'
    check (situacao in ('marcada', 'confirmada', 'realizada', 'remarcar', 'cancelada')),
  lembrete_enviado_em timestamptz,
  criado_por uuid references public.equipe (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists visitas_data_idx on public.visitas (data);
create index if not exists visitas_pessoa_idx on public.visitas (pessoa_id);

create table if not exists public.visita_responsaveis (
  visita_id uuid not null references public.visitas (id) on delete cascade,
  equipe_id uuid not null references public.equipe (id) on delete cascade,
  resposta text not null default 'pendente' check (resposta in ('pendente', 'vou', 'nao_posso')),
  respondeu_em timestamptz,
  primary key (visita_id, equipe_id)
);

create table if not exists public.relatos (
  id uuid primary key default gen_random_uuid(),
  visita_id uuid not null references public.visitas (id) on delete cascade,
  equipe_id uuid references public.equipe (id) on delete set null,
  resultado text not null check (resultado in ('realizada', 'remarcar', 'nao_aconteceu')),
  texto text,
  proximo_passo text,
  created_at timestamptz not null default now()
);

create table if not exists public.pedidos_mudanca (
  id uuid primary key default gen_random_uuid(),
  visita_id uuid not null references public.visitas (id) on delete cascade,
  equipe_id uuid references public.equipe (id) on delete set null,
  texto text not null,
  situacao text not null default 'pendente' check (situacao in ('pendente', 'aprovado', 'recusado')),
  decidido_em timestamptz,
  decidido_por uuid references public.equipe (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Mensagens, configurações e histórico
-- ---------------------------------------------------------------------------

create table if not exists public.mensagens (
  id uuid primary key default gen_random_uuid(),
  pessoa_id uuid not null references public.pessoas (id) on delete cascade,
  tipo text not null check (tipo in ('aniversario')),
  ano integer not null,
  situacao text not null check (situacao in ('enviando', 'enviada', 'falhou')),
  erro text,
  enviada_em timestamptz,
  created_at timestamptz not null default now(),
  -- Impede duas mensagens para a mesma pessoa no mesmo ano.
  unique (pessoa_id, tipo, ano)
);

create table if not exists public.configuracoes (
  chave text primary key,
  valor text not null
);

create table if not exists public.historico (
  id uuid primary key default gen_random_uuid(),
  equipe_id uuid references public.equipe (id) on delete set null,
  acao text not null,
  alvo_id uuid,
  created_at timestamptz not null default now()
);

-- Tudo fechado ao acesso anônimo: só o servidor (service role) lê e grava.
alter table public.pessoas enable row level security;
alter table public.equipe enable row level security;
alter table public.sessoes enable row level security;
alter table public.visitas enable row level security;
alter table public.visita_responsaveis enable row level security;
alter table public.relatos enable row level security;
alter table public.pedidos_mudanca enable row level security;
alter table public.mensagens enable row level security;
alter table public.configuracoes enable row level security;
alter table public.historico enable row level security;

-- ---------------------------------------------------------------------------
-- Cada cadastro de visitante vira (ou atualiza) uma pessoa
-- ---------------------------------------------------------------------------

create or replace function public.sincronizar_pessoa(v public.visitantes)
returns void
language plpgsql
set search_path = public
as $$
begin
  insert into pessoas as p (
    nome, celular, email, sexo, data_nascimento, endereco, numero, complemento,
    bairro, cidade, cep, pedido_oracao, pediu_visita_em, receber_mensagens, created_at
  )
  values (
    btrim(v.nome), v.celular, v.email, v.sexo, v.data_nascimento, v.endereco,
    nullif(v.numero, ''), v.complemento, v.bairro, v.cidade, v.cep, v.pedido_oracao,
    case when v.deseja_receber_visita then v.created_at end,
    coalesce(v.aceita_mensagens, true), v.created_at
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
    -- Não marcar a caixinha de novo não cancela um aceite anterior.
    receber_mensagens = p.receber_mensagens or coalesce(v.aceita_mensagens, false),
    updated_at = now();
end;
$$;

create or replace function public.apos_cadastro_visitante()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  begin
    perform sincronizar_pessoa(new);
  exception when others then
    -- Uma falha aqui nunca pode impedir o cadastro do visitante.
    raise warning 'Pessoa não sincronizada para o visitante %: %', new.id, sqlerrm;
  end;
  return new;
end;
$$;

drop trigger if exists visitantes_sincroniza_pessoa on public.visitantes;
create trigger visitantes_sincroniza_pessoa
  after insert on public.visitantes
  for each row execute function public.apos_cadastro_visitante();

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.sincronizar_pessoa(public.visitantes) from public, anon, authenticated;
    grant execute on function public.sincronizar_pessoa(public.visitantes) to service_role;
  end if;
end;
$$;

-- Traz para as fichas quem já tinha se cadastrado.
do $$
begin
  if not exists (select 1 from public.pessoas) then
    perform public.sincronizar_pessoa(v) from public.visitantes v order by v.created_at;
  end if;
end;
$$;
