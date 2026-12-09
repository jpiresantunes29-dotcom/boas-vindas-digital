-- Cargo de destaque de alguém da equipe (ex.: "Pastor sênior"), mostrado ao lado
-- do papel. Quem tem cargo, como o criador do sistema, só é alterado por si mesmo.
-- Pode ser executada mais de uma vez sem duplicar nada.

alter table public.equipe
  add column if not exists cargo text;
