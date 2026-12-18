-- MikaFer: 12 anúncios com produtos reais, tirados dos posts do Instagram @mikafer_si (fotos em img/produtos).
-- Colar no SQL Editor e clicar em Run. Pode rodar de novo sem duplicar.
-- Os 24 exemplos não são apagados, só saem do site (dá para ligar de novo no painel).

begin;

update public.produtos set ativo = false where id <= 24;

insert into public.produtos (nome, categoria, marca, descricao, specs, foto)
select nome, categoria, marca, descricao, specs::json, foto
from (values
  ('Jogo de chave soquete 23 peças', 'Ferramentas', null,
   'Kit completo para oficina e uso profissional, nas marcas Mayle e Tramontina.',
   '{"Peças": "23", "Encaixe": "1/2\"", "Soquetes": "Estriados", "Marcas": "Mayle e Tramontina"}',
   'img/produtos/jogo-soquetes.webp'),
  ('Roçadeira elétrica 220 V', 'Máquinas', 'Beaver',
   'Leve e ergonômica, para gramados, jardins e terrenos em geral.',
   '{"Motor": "Elétrico", "Tensão": "220 V", "Uso": "Gramados, jardins e terrenos"}',
   'img/produtos/rocadeira.webp'),
  ('Óculos de solda automático SMC6', 'EPIs', 'Intech Machine',
   'Escurece sozinho com o arco da solda. Bom para locais de difícil acesso.',
   '{"Modelo": "SMC6", "Escurecimento": "DIN11", "Proteção": "Ultravioleta e infravermelho", "Haste": "Flexível e ajustável"}',
   'img/produtos/oculos-solda.webp'),
  ('Porca olhal', 'Acessórios', null,
   'Alta resistência, ideal para içamento e movimentação de cargas.',
   '{"Uso": "Içamento e movimentação de cargas", "Medidas": "Várias, como a M16"}',
   'img/produtos/porca-olhal.webp'),
  ('Saca-polia 3 garras', 'Ferramentas', 'Gedore',
   'Para remover polias, rolamentos e engrenagens.',
   '{"Garras": "3", "Uso": "Polias, rolamentos e engrenagens"}',
   'img/produtos/saca-polia.webp'),
  ('Graxa de chassi MP-2, balde 10 kg', 'Acessórios', 'Rolter',
   'Graxa lubrificante para rolamentos e múltiplas aplicações.',
   '{"Tipo": "MP-2", "Embalagem": "Balde de 10 kg", "Proteção": "Contra ferrugem e corrosão"}',
   'img/produtos/graxa-chassi.webp'),
  ('Carrinho de mão', 'Ferramentas', null,
   'Resistente e prático, para obras, sítios e serviços em geral.',
   '{"Uso": "Obras, sítios e serviços em geral"}',
   'img/produtos/carrinho-de-mao.webp'),
  ('Engraxadeira 14 kg', 'Máquinas', 'Lubefer',
   'Praticidade para a lubrificação no dia a dia.',
   '{"Capacidade": "14 kg"}',
   'img/produtos/engraxadeira.webp'),
  ('Alicate para anéis externos', 'Ferramentas', 'Gedore',
   'Para anéis externos, com encaixe por fora.',
   '{"Referência": "R2775-4061", "Uso": "Anéis externos"}',
   'img/produtos/alicate-externo.webp'),
  ('Alicate para anéis internos', 'Ferramentas', 'Gedore',
   'Para anéis internos, com encaixe por dentro.',
   '{"Referência": "R2775-4051", "Uso": "Anéis internos"}',
   'img/produtos/alicate-interno.webp'),
  ('Pá de bico', 'Ferramentas', 'Pandolfo',
   'Resistente e durável, para obras, jardinagem e serviços em geral.',
   '{"Cabo": "Madeira", "Uso": "Obra e jardim"}',
   'img/produtos/pa-pandolfo.webp'),
  ('Tacho de ferro fundido 60 cm', 'Acessórios', null,
   'Super resistente, para diversas receitas, com alças de madeira.',
   '{"Diâmetro": "60 cm", "Material": "Ferro fundido", "Alças": "Madeira"}',
   'img/produtos/tacho.webp')
) as novo (nome, categoria, marca, descricao, specs, foto)
where not exists (select 1 from public.produtos p where p.foto = novo.foto);

commit;

select count(*) as anuncios from public.produtos where foto like 'img/produtos/%';
