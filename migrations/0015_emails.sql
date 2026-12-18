-- E-mails junto com o WhatsApp: assunto e texto próprios do e-mail do convite de culto.
-- texto_email vazio (nulo) = o mesmo texto do convite do WhatsApp.

alter table public.cultos
  add column if not exists assunto_email text not null default '{culto} hoje, às {horario}',
  add column if not exists texto_email text;
