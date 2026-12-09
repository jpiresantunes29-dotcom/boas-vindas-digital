-- Fila de WhatsApp: mensagens que não saíram porque o servidor gratuito estava
-- dormindo ficam guardadas e são reenviadas sozinhas.
-- Pode ser executada mais de uma vez sem duplicar nada.

-- ---------------------------------------------------------------------------
-- Tabela da fila
-- ---------------------------------------------------------------------------

create table if not exists public.fila_whatsapp (
  id uuid primary key default gen_random_uuid(),
  destino text not null,
  texto text not null,
  -- Liga a mensagem a quem precisa do resultado, ex.: 'aniversario:<pessoa>:<ano>'.
  origem text,
  situacao text not null default 'pendente'
    check (situacao in ('pendente', 'enviando', 'enviada', 'desistiu')),
  tentativas integer not null default 1,
  proxima_em timestamptz not null default now(),
  tentou_em timestamptz,
  erro text,
  enviada_em timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists fila_whatsapp_pendentes_idx
  on public.fila_whatsapp (proxima_em) where situacao = 'pendente';

alter table public.fila_whatsapp enable row level security;

-- Aniversário guardado na fila aparece na tela como "sai em alguns minutos".
alter table public.mensagens drop constraint if exists mensagens_situacao_check;
alter table public.mensagens add constraint mensagens_situacao_check
  check (situacao in ('enviando', 'na_fila', 'enviada', 'falhou'));

-- ---------------------------------------------------------------------------
-- Endereço e token da rodada (o token é criado aqui e ninguém precisa vê-lo)
-- ---------------------------------------------------------------------------

insert into public.configuracoes (chave, valor)
values
  ('url_fila', 'https://boas-vindas-digital.vercel.app/api/whatsapp/fila'),
  ('token_fila', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (chave) do nothing;

-- ---------------------------------------------------------------------------
-- Agendador: a cada 2 minutos, só chama o site se houver mensagem esperando
-- ---------------------------------------------------------------------------

do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron')
     or not exists (select 1 from pg_available_extensions where name = 'pg_net') then
    raise notice 'pg_cron/pg_net indisponíveis: a fila anda só pela tarefa diária.';
    return;
  end if;

  create extension if not exists pg_net with schema extensions;
  create extension if not exists pg_cron with schema pg_catalog;

  perform cron.schedule(
    'fila-whatsapp',
    '*/2 * * * *',
    $job$
      select net.http_post(
        url := (select valor from public.configuracoes where chave = 'url_fila'),
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'x-token-fila', (select valor from public.configuracoes where chave = 'token_fila')
        ),
        body := '{}'::jsonb,
        timeout_milliseconds := 10000
      )
      where exists (
        select 1 from public.fila_whatsapp
        where (situacao = 'pendente' and proxima_em <= now())
           -- Envio interrompido no meio também precisa de uma rodada para voltar à fila.
           or (situacao = 'enviando' and tentou_em < now() - interval '10 minutes')
      );
    $job$
  );
end;
$$;
