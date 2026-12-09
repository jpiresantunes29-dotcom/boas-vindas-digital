-- Mantém o servidor gratuito do WhatsApp (Render) acordado: ele dorme depois de
-- 15 minutos sem receber nada e, a cada vez que acorda, reconecta o WhatsApp
-- (notificação no celular e mensagens atrasadas). Um toque a cada 10 minutos
-- evita isso sem custo.
-- Pode ser executada mais de uma vez sem duplicar nada.

insert into public.configuracoes (chave, valor)
values ('url_whatsapp', 'https://evolution-aliancacrista.onrender.com')
on conflict (chave) do nothing;

do $$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     or not exists (select 1 from pg_extension where extname = 'pg_net') then
    raise notice 'pg_cron/pg_net indisponíveis: o servidor do WhatsApp continua podendo dormir.';
    return;
  end if;

  perform cron.schedule(
    'manter-whatsapp-acordado',
    '*/10 * * * *',
    $job$
      select net.http_get(
        url := (select valor from public.configuracoes where chave = 'url_whatsapp'),
        timeout_milliseconds := 30000
      );
    $job$
  );
end;
$$;
