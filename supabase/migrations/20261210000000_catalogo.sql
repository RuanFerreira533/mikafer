-- MikaFer: tabela de produtos do catálogo.
-- Como usar: colar tudo no SQL Editor do projeto e clicar em Run. Uma vez só.

begin;

create table public.produtos (
  id bigint generated always as identity primary key,
  nome text not null check (length(trim(nome)) between 1 and 120),
  categoria text not null check (categoria in ('Ferramentas', 'Máquinas', 'EPIs', 'Acessórios')),
  marca text,
  preco numeric(10,2) check (preco >= 0),  -- vazio = "Consultar preço"
  descricao text,
  specs json not null default '{}' check (json_typeof(specs) = 'object'),  -- json e não jsonb: mantém a ordem das linhas
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- quem pode cadastrar: só quem estiver nesta lista. Criar uma conta não dá acesso a nada.
create table public.equipe (
  user_id uuid primary key references auth.users (id) on delete cascade
);

alter table public.produtos enable row level security;
alter table public.equipe enable row level security;

revoke all on public.produtos, public.equipe from anon, authenticated;
grant select on public.produtos to anon, authenticated;
grant insert, update, delete on public.produtos to authenticated;
grant select on public.equipe to authenticated;

create policy "cada um ve a propria linha" on public.equipe
  for select to authenticated using (user_id = (select auth.uid()));

create policy "visitante ve os ativos" on public.produtos
  for select to anon using (ativo);

create policy "logado ve os ativos, equipe ve todos" on public.produtos
  for select to authenticated
  using (ativo or exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe cadastra" on public.produtos
  for insert to authenticated
  with check (exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe edita" on public.produtos
  for update to authenticated
  using (exists (select 1 from public.equipe where user_id = (select auth.uid())))
  with check (exists (select 1 from public.equipe where user_id = (select auth.uid())));

create policy "equipe apaga" on public.produtos
  for delete to authenticated
  using (exists (select 1 from public.equipe where user_id = (select auth.uid())));

-- produtos de exemplo, para o catálogo não ficar vazio
insert into public.produtos (nome, categoria, marca, descricao, specs) values
  ('Jogo de soquetes', 'Ferramentas', 'Gedore', 'Soquetes de várias medidas para apertar e soltar porcas e parafusos.', '{"Uso":"Mecânica e manutenção","Medidas":"Consulte a loja"}'),
  ('Jogo de chaves fixas', 'Ferramentas', 'Gedore', 'Chaves de boca em várias medidas para o aperto do dia a dia.', '{"Uso":"Mecânica e manutenção","Medidas":"Consulte a loja"}'),
  ('Alicate universal', 'Ferramentas', 'Tramontina', 'Segura, dobra e corta arames e fios.', '{"Uso":"Elétrica e uso geral","Tamanho":"Consulte a loja"}'),
  ('Saca-polia', 'Ferramentas', null, 'Retira polias, engrenagens e rolamentos sem danificar o eixo.', '{"Uso":"Mecânica","Abertura":"Consulte a loja"}'),
  ('Jogo de brocas', 'Ferramentas', null, 'Brocas em várias medidas para furar.', '{"Material":"Consulte a loja","Medidas":"Consulte a loja"}'),
  ('Pá de bico', 'Ferramentas', 'Tramontina', 'Para cavar e mexer terra, areia e massa.', '{"Uso":"Obra e jardim","Cabo":"Consulte a loja"}'),
  ('Chave de impacto a bateria 48 V', 'Máquinas', null, 'Solta e aperta parafusos pesados sem precisar de tomada.', '{"Tensão":"48 V","Torque":"320 ou 480 N.m, conforme o modelo","Alimentação":"Bateria"}'),
  ('Serra de corte 14"', 'Máquinas', null, 'Corta perfis e tubos na bancada.', '{"Disco":"14 polegadas","Potência":"Consulte a loja"}'),
  ('Motor elétrico 3 CV', 'Máquinas', null, 'Motor para acionar máquinas e equipamentos.', '{"Potência":"3 CV","Tensão e rotação":"Consulte a loja"}'),
  ('Macaco jacaré 2 t', 'Máquinas', null, 'Levanta o veículo para manutenção e troca de pneu.', '{"Capacidade":"2 toneladas","Tipo":"Hidráulico, com rodas"}'),
  ('Máscara de solda', 'EPIs', null, 'Protege os olhos e o rosto durante a solda.', '{"Tipo de lente":"Consulte a loja","Certificado (CA)":"Consulte a loja"}'),
  ('Luva de segurança', 'EPIs', 'Vonder', 'Protege as mãos no manuseio de peças e materiais.', '{"Tamanhos":"Consulte a loja","Certificado (CA)":"Consulte a loja"}'),
  ('Botina de segurança', 'EPIs', null, 'Calçado de proteção para obra e oficina.', '{"Numeração":"Consulte a loja","Certificado (CA)":"Consulte a loja"}'),
  ('Óculos de proteção', 'EPIs', 'Vonder', 'Protege os olhos contra respingos e partículas.', '{"Lente":"Consulte a loja","Certificado (CA)":"Consulte a loja"}'),
  ('Abafador de ruído', 'EPIs', null, 'Reduz o barulho de máquinas e ferramentas.', '{"Atenuação":"Consulte a loja","Certificado (CA)":"Consulte a loja"}'),
  ('Respirador', 'EPIs', null, 'Protege contra poeira e vapores, conforme o filtro.', '{"Filtro":"Consulte a loja","Certificado (CA)":"Consulte a loja"}'),
  ('Parafusos e porcas', 'Acessórios', null, 'Fixação em vários tipos e tamanhos.', '{"Medidas":"Várias, diga a sua","Material":"Consulte a loja"}'),
  ('Porca olhal', 'Acessórios', null, 'Porca com argola para içar e prender cargas.', '{"Medida da rosca":"Consulte a loja","Carga máxima":"Consulte a loja"}'),
  ('Rolamento', 'Acessórios', null, 'Peça de reposição para eixos de máquinas e veículos.', '{"Medida ou código":"Mande o da peça antiga"}'),
  ('Correia', 'Acessórios', null, 'Correia de transmissão para motores e máquinas.', '{"Perfil e comprimento":"Mande o da peça antiga"}'),
  ('Polia de ferro fundido', 'Acessórios', null, 'Transmite a força do motor pela correia.', '{"Material":"Ferro fundido","Diâmetro e canais":"Consulte a loja"}'),
  ('Arame MIG sem gás', 'Acessórios', null, 'Arame para solda MIG que dispensa o cilindro de gás.', '{"Gás":"Não precisa","Bitola e peso do rolo":"Consulte a loja"}'),
  ('Graxa de lítio', 'Acessórios', null, 'Lubrifica rolamentos, pinos e articulações.', '{"Base":"Lítio","Embalagem":"Consulte a loja"}'),
  ('Óleo hidráulico 68', 'Acessórios', null, 'Para sistemas hidráulicos de máquinas e equipamentos.', '{"Viscosidade":"ISO 68","Embalagem":"Consulte a loja"}');

commit;

-- confere: deve mostrar 24
select count(*) as produtos from public.produtos;
