-- Casais visitadores, pedidos de visita sem data e convites de culto.
-- Pode ser executada mais de uma vez sem duplicar nada.

-- ---------------------------------------------------------------------------
-- Casais: visitador só existe dentro de um casal (ele e ela)
-- ---------------------------------------------------------------------------

create table if not exists public.casais (
  id uuid primary key default gen_random_uuid(),
  ele_id uuid not null unique references public.equipe (id) on delete cascade,
  ela_id uuid not null unique references public.equipe (id) on delete cascade,
  ativo boolean not null default true,
  created_at timestamptz not null default now(),
  check (ele_id <> ela_id)
);

alter table public.casais enable row level security;

-- ---------------------------------------------------------------------------
-- Pedido de visita: nasce sem data e sem quem vai; o primeiro casal assume
-- ---------------------------------------------------------------------------

alter table public.visitas alter column data drop not null;
alter table public.visitas alter column hora drop not null;

alter table public.visitas
  add column if not exists casal_id uuid references public.casais (id) on delete set null,
  add column if not exists origem text,
  add column if not exists assumida_em timestamptz,
  add column if not exists lembrete_casais_em timestamptz,
  add column if not exists alerta_pastor_em timestamptz,
  add column if not exists lembrete_data_em timestamptz;

alter table public.visitas drop constraint if exists visitas_situacao_check;
alter table public.visitas add constraint visitas_situacao_check
  check (situacao in ('aguardando', 'em_contato', 'marcada', 'confirmada', 'realizada', 'remarcar', 'cancelada'));

-- Visita com dia marcado precisa de hora.
alter table public.visitas drop constraint if exists visitas_data_com_hora;
alter table public.visitas add constraint visitas_data_com_hora
  check ((data is null) = (hora is null));

create index if not exists visitas_situacao_idx on public.visitas (situacao);

-- Assinatura dos links pessoais que vão no WhatsApp ("Nós vamos").
insert into public.configuracoes (chave, valor)
values ('segredo_links', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (chave) do nothing;

-- ---------------------------------------------------------------------------
-- Convites de culto
-- ---------------------------------------------------------------------------

create table if not exists public.cultos (
  id text primary key,
  nome text not null,
  -- 0 = domingo ... 6 = sábado
  dia_semana integer not null check (dia_semana between 0 and 6),
  horario time not null,
  texto_convite text not null,
  texto_lembrete text not null,
  horas_antes integer not null default 3 check (horas_antes between 1 and 8),
  para_membros boolean not null default true,
  para_visitantes boolean not null default true,
  ativo boolean not null default false
);

insert into public.cultos (id, nome, dia_semana, horario, texto_convite, texto_lembrete)
values
  (
    'quarta', 'Culto TOPP', 3, '20:00',
    E'Oi, {nome}! 👋\n\nHoje tem {culto}, às {horario}, na Aliança Cristã Curitiba. Esperamos você lá! 🙏',
    E'{nome}, falta pouco! ⏰\n\nO {culto} começa às {horario}. Não esquece, estamos te esperando! 🙌'
  ),
  (
    'domingo', 'Culto da Família', 0, '19:00',
    E'Oi, {nome}! 👋\n\nHoje tem {culto}, às {horario}, na Aliança Cristã Curitiba. Esperamos você lá! 🙏',
    E'{nome}, falta pouco! ⏰\n\nO {culto} começa às {horario}. Não esquece, estamos te esperando! 🙌'
  )
on conflict (id) do nothing;

-- Imagem padrão de cada culto e a imagem de um dia específico (a da semana).
create table if not exists public.imagens_culto (
  id uuid primary key default gen_random_uuid(),
  culto_id text not null references public.cultos (id) on delete cascade,
  -- Nulo = imagem padrão do culto.
  para_dia date,
  -- JPEG já reduzido no celular, em base64.
  imagem text not null,
  atualizada_em timestamptz not null default now()
);

create unique index if not exists imagens_culto_unica_idx
  on public.imagens_culto (culto_id, (coalesce(para_dia, date '0001-01-01')));

-- Um envio por culto, dia e momento; cada pessoa com o seu resultado.
create table if not exists public.envios_culto (
  id uuid primary key default gen_random_uuid(),
  culto_id text not null references public.cultos (id) on delete cascade,
  dia date not null,
  momento text not null check (momento in ('convite', 'lembrete')),
  created_at timestamptz not null default now(),
  unique (culto_id, dia, momento)
);

create table if not exists public.envios_culto_pessoas (
  envio_id uuid not null references public.envios_culto (id) on delete cascade,
  pessoa_id uuid not null references public.pessoas (id) on delete cascade,
  situacao text not null default 'na_fila' check (situacao in ('na_fila', 'enviada', 'falhou')),
  primary key (envio_id, pessoa_id)
);

alter table public.cultos enable row level security;
alter table public.imagens_culto enable row level security;
alter table public.envios_culto enable row level security;
alter table public.envios_culto_pessoas enable row level security;

-- A fila guarda qual imagem vai junto com a mensagem (ex.: 'imagem_culto:<id>').
alter table public.fila_whatsapp add column if not exists midia text;

-- ---------------------------------------------------------------------------
-- Agendador: a cada 15 minutos o site confere convites e prazos dos pedidos
-- ---------------------------------------------------------------------------

insert into public.configuracoes (chave, valor)
values ('url_agendador', 'https://boas-vindas-digital.vercel.app/api/cron/agendador')
on conflict (chave) do nothing;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise notice 'pg_cron/pg_net indisponíveis: convites e prazos andam só pela tarefa diária.';
    return;
  end if;

  perform cron.schedule(
    'agendador',
    '*/15 * * * *',
    $job$
      select net.http_post(
        url := (select valor from public.configuracoes where chave = 'url_agendador'),
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-token-fila', (select valor from public.configuracoes where chave = 'token_fila')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
      );
    $job$
  );
end;
$$;
