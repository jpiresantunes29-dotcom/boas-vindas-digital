-- Quando o visitante marca "Outro" em "Como conheceu a igreja?", ele escreve aqui
-- como foi. Fica vazio nas outras respostas.
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.visitantes
  add column if not exists como_conheceu_outro text;

comment on column public.visitantes.como_conheceu_outro is
  'Texto escrito pelo visitante quando como_conheceu = outro.';
