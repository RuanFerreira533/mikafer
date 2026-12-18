-- MikaFer: estoque. Código do produto, quantidade, custo e histórico de entradas e baixas.
-- Colar no SQL Editor e clicar em Run (uma vez só). Não mexe nos produtos já cadastrados.
-- Fica em tabelas separadas, só da equipe: o visitante do site não enxerga estoque nem custo.

begin;

create table public.estoque (
  produto_id bigint primary key references public.produtos (id) on delete cascade,
  codigo text unique check (length(codigo) between 1 and 40),
  unidade text not null default 'un' check (unidade in ('un', 'par', 'cx', 'pct', 'kg', 'm', 'L')),
  quantidade numeric(12,3) not null default 0 check (quantidade >= 0),
  minimo numeric(12,3) not null default 0 check (minimo >= 0),
  custo numeric(10,2) check (custo >= 0)
);

create table public.movimentos (
  id bigint generated always as identity primary key,
  produto_id bigint not null references public.produtos (id) on delete cascade,
  quantidade numeric(12,3) not null check (quantidade <> 0),  -- positiva entra, negativa sai
  motivo text not null check (length(motivo) between 1 and 60),
  saldo numeric(12,3) not null,  -- preenchido pelo banco
  criado_em timestamptz not null default now()
);

create index movimentos_produto on public.movimentos (produto_id);
create index movimentos_data on public.movimentos (criado_em desc);

-- cada lançamento atualiza o saldo junto; baixa maior que o estoque é recusada (quantidade >= 0)
create function public.aplica_movimento() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.estoque (produto_id) values (new.produto_id) on conflict (produto_id) do nothing;
  update public.estoque set quantidade = quantidade + new.quantidade
    where produto_id = new.produto_id
    returning quantidade into new.saldo;
  return new;
end $$;

create trigger aplica_movimento before insert on public.movimentos
  for each row execute function public.aplica_movimento();

alter table public.estoque enable row level security;
alter table public.movimentos enable row level security;

revoke all on public.estoque, public.movimentos from anon, authenticated;
grant select, insert, update on public.estoque to authenticated;
grant select, insert on public.movimentos to authenticated;

create policy "equipe cuida do estoque" on public.estoque
  for all to authenticated
  using (exists (select 1 from public.equipe where user_id = (select auth.uid())))
  with check (exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe ve o historico" on public.movimentos
  for select to authenticated
  using (exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe lanca no historico" on public.movimentos
  for insert to authenticated
  with check (exists (select 1 from public.equipe where user_id = (select auth.uid())));

commit;

select 'pronto' as resultado;
