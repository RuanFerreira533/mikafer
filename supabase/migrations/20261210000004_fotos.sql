-- MikaFer: mais de uma foto por produto. A coluna "foto" continua sendo a capa; as outras ficam aqui.
-- Colar no SQL Editor e clicar em Run. Não mexe nas fotos que já existem.

alter table public.produtos
  add column if not exists mais_fotos text[] not null default '{}' check (cardinality(mais_fotos) <= 7);

select 'pronto' as resultado;
