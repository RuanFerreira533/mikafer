// Catálogo e lista de pedido enviada pelo WhatsApp.
// Os produtos vêm do Supabase da MikaFer. A chave "publishable" é pública mesmo: quem protege os dados
// são as regras do banco (supabase/migrations), que só deixam o visitante ler os produtos ativos.
const API = 'https://tvvyniqquxbiikmlthhd.supabase.co/rest/v1';
const CHAVE = 'sb_publishable_VZPBEK1vLuGgsAR_1mPsvw_srFaLCel';

const FOTOS = API.replace('/rest/v1', '/storage/v1/object/public/produtos');
const WHATS = 'https://wa.me/5511930853550';
const GUARDADO = 'mikafer-pedido';
const ICONES = {
  'Ferramentas': 'M4 5h11v7H4zM15 6.500h3v4h-3M18 8.500h3M8 12l-1.500 6M12 12l-1 6M5 18h8v3H5z',
  'Máquinas': 'M10.500 2.500h3l.5 2.600 1.700.7 2.200-1.500 2.100 2.100-1.500 2.200.7 1.700 2.600.5v3l-2.600.5-.7 1.700 1.500 2.200-2.100 2.100-2.200-1.500-1.700.7-.5 2.600h-3l-.5-2.600-1.700-.7-2.200 1.500L4 18.200 5.500 16l-.7-1.700-2.600-.5v-3l2.600-.5.7-1.700L4 6.400l2.100-2.100 2.200 1.500 1.700-.7zM15.300 12.300a3.300 3.300 0 1 1-6.600 0 3.300 3.300 0 0 1 6.600 0z',
  'EPIs': 'M12 2l8 3v6c0 5-3.500 9-8 11-4.500-2-8-6-8-11V5zM8.500 12l2.500 2.500 4.500-5',
  'Acessórios': 'M7.500 3.500h9L21 12l-4.500 8.500h-9L3 12zM15.500 12a3.500 3.500 0 1 1-7 0 3.500 3.500 0 0 1 7 0z',
};

let PRODUTOS = [];
let cartoes = null;  // null = ainda carregando

const $ = (id) => document.getElementById(id);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};
// "mascara" acha "Máscara"
const simples = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const rotulo = (p) => (p.marca ? `${p.nome} (${p.marca})` : p.nome);
function icone(categoria) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const traco = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  traco.setAttribute('d', ICONES[categoria]);
  svg.append(traco);
  return svg;
}

// a capa primeiro, depois as outras
const fotosDe = (p) => [p.foto, ...(p.mais_fotos || [])].filter(Boolean);

// sem foto, o ícone da categoria
function imagem(p, nome = fotosDe(p)[0]) {
  if (!nome) return icone(p.categoria);
  const img = el('img');
  // "img/..." é foto que vem junto com o site; o resto foi enviado pelo painel
  img.src = nome.startsWith('img/') ? nome : `${FOTOS}/${encodeURIComponent(nome)}`;
  img.alt = '';
  img.loading = 'lazy';
  return img;
}

// foto grande da janela, com as miniaturas embaixo quando há mais de uma
function galeria(p) {
  const fotos = fotosDe(p);
  const mostra = (i) => {
    $('detalhe-foto').replaceChildren(imagem(p, fotos[i]));
    [...$('detalhe-minis').children].forEach((b, n) => b.setAttribute('aria-pressed', String(n === i)));
  };
  $('detalhe-minis').hidden = fotos.length < 2;
  $('detalhe-minis').replaceChildren(...(fotos.length < 2 ? [] : fotos.map((nome, i) => {
    const b = el('button');
    b.type = 'button';
    b.setAttribute('aria-label', `Foto ${i + 1} de ${fotos.length}`);
    b.append(imagem(p, nome));
    b.addEventListener('click', () => mostra(i));
    return b;
  })));
  mostra(0);
}

// ---------- a lista de pedido: código do produto → quantidade, guardada no aparelho ----------
const pedido = new Map();

function recuperaPedido() {
  try {
    for (const [id, qtd] of JSON.parse(localStorage.getItem(GUARDADO) || '[]')) {
      if (PRODUTOS.some((p) => p.id === id) && Number.isInteger(qtd) && qtd > 0 && qtd <= 999) pedido.set(id, qtd);
    }
  } catch { /* lista guardada ilegível ou armazenamento bloqueado: começa vazia */ }
}

function muda(p, qtd) {
  if (qtd > 0) pedido.set(p.id, Math.min(qtd, 999));
  else pedido.delete(p.id);
  try { localStorage.setItem(GUARDADO, JSON.stringify([...pedido])); } catch { /* vale só até fechar a página */ }
  desenhaPedido();
  document.querySelectorAll('[data-acao]').forEach((area) => {
    if (area.dataset.acao === String(p.id)) preencheAcao(area, p);
  });
}

// − 2 +
function contador(p, depois) {
  const caixa = el('div', 'contador');
  const botao = (sinal, passo, texto) => {
    const b = el('button', null, sinal);
    b.type = 'button';
    b.dataset.passo = passo;
    b.setAttribute('aria-label', `${texto} ${p.nome}`);
    b.addEventListener('click', () => { muda(p, (pedido.get(p.id) || 0) + passo); depois(passo); });
    return b;
  };
  caixa.append(botao('−', -1, 'Tirar um de'), el('span', null, pedido.get(p.id)), botao('+', 1, 'Pôr mais um de'));
  return caixa;
}

// no cartão: "Adicionar" ou o contador
function preencheAcao(area, p) {
  // o botão clicado é trocado; devolve o foco para quem usa teclado
  const foca = (passo) => (area.querySelector(`[data-passo="${passo}"]`) || area.querySelector('button'))?.focus();
  if (pedido.has(p.id)) { area.replaceChildren(contador(p, foca)); return; }
  const b = el('button', 'adicionar', 'Adicionar');
  b.type = 'button';
  b.setAttribute('aria-label', `Adicionar ${p.nome} ao pedido`);
  b.addEventListener('click', () => { muda(p, 1); foca(1); });
  area.replaceChildren(b);
}

function desenhaPedido() {
  const itens = PRODUTOS.filter((p) => pedido.has(p.id));
  const total = [...pedido.values()].reduce((a, b) => a + b, 0);

  $('abrir-pedido').hidden = !total;
  $('abrir-pedido').textContent = `Meu pedido (${total})`;
  $('pedido-vazio').hidden = !!total;
  $('enviar').hidden = !total;
  $('pedido-lista').replaceChildren(...itens.map((p) => {
    const li = el('li');
    li.dataset.id = p.id;
    li.append(el('span', null, rotulo(p)), contador(p, (passo) => {
      ($('pedido-lista').querySelector(`li[data-id="${p.id}"] [data-passo="${passo}"]`) || $('fechar-pedido')).focus();
    }));
    return li;
  }));
  const linhas = itens.map((p) => `• ${pedido.get(p.id)}x ${rotulo(p)}`).join('\n');
  $('enviar').href = `${WHATS}?text=${encodeURIComponent(`Olá! Montei este pedido no site:\n${linhas}\nPode me passar preço e disponibilidade?`)}`;
}

// ---------- especificações de um produto ----------
function abreDetalhe(p) {
  galeria(p);
  $('detalhe-cat').textContent = [p.categoria, p.marca].filter(Boolean).join(' · ');
  $('detalhe-nome').textContent = p.nome;
  $('detalhe-descricao').textContent = p.descricao || '';
  $('detalhe-specs').replaceChildren(...Object.entries({ ...(p.marca && { Marca: p.marca }), Categoria: p.categoria, ...p.specs }).map(([campo, valor]) => {
    const linha = el('div');
    linha.append(el('dt', null, campo), el('dd', null, valor));
    return linha;
  }));
  $('detalhe-acao').dataset.acao = p.id;  // muda() atualiza aqui e no cartão
  preencheAcao($('detalhe-acao'), p);
  $('detalhe-whats').href = `${WHATS}?text=${encodeURIComponent(`Olá! Tenho uma dúvida sobre: ${rotulo(p)}.`)}`;
  $('detalhe').showModal();
  $('detalhe').scrollTop = 0;
}

// ---------- produtos, busca e filtros ----------
function cartao(p) {
  const li = el('li', 'produto');
  const foto = el('div', 'produto-foto');
  foto.append(imagem(p));

  const area = el('div', 'produto-acao');
  area.dataset.acao = p.id;
  preencheAcao(area, p);

  const corpo = el('div', 'produto-corpo');
  // o botão do nome cobre o cartão inteiro (CSS): clicar em qualquer lugar abre as especificações
  const titulo = el('h2');
  const ver = el('button', 'ver', p.nome);
  ver.type = 'button';
  ver.setAttribute('aria-haspopup', 'dialog');
  ver.addEventListener('click', () => abreDetalhe(p));
  titulo.append(ver);
  corpo.append(el('span', 'produto-cat', [p.categoria, p.marca].filter(Boolean).join(' · ')), titulo, area);
  li.append(foto, corpo);
  return { p, li, texto: simples(`${p.nome} ${p.categoria} ${p.marca || ''}`) };
}

const categorias = Object.keys(ICONES);
const daUrl = new URLSearchParams(location.search).get('categoria');
let categoria = categorias.includes(daUrl) ? daUrl : '';

function filtra() {
  if (!cartoes) return;
  const termo = $('busca').value.trim();
  const palavras = simples(termo).split(/\s+/).filter(Boolean);
  const marca = $('marca').value;
  let n = 0;
  for (const c of cartoes) {
    const mostra = (!categoria || c.p.categoria === categoria) && (!marca || c.p.marca === marca) && palavras.every((x) => c.texto.includes(x));
    c.li.hidden = !mostra;
    if (mostra) n++;
  }
  $('contagem').textContent = n === 1 ? '1 produto' : `${n} produtos`;
  $('vazio').hidden = n > 0;
  $('perguntar').href = `${WHATS}?text=${encodeURIComponent(termo ? `Olá! Vocês têm "${termo}"?` : 'Olá! Procuro um produto que não achei no site.')}`;
}

const chips = ['', ...categorias].map((c) => {
  const b = el('button', null, c || 'Todos');
  b.type = 'button';
  b.setAttribute('aria-pressed', String(c === categoria));
  b.addEventListener('click', () => {
    categoria = c;
    chips.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    filtra();
  });
  return b;
});
$('filtros').append(...chips);

$('busca').value = new URLSearchParams(location.search).get('busca') || '';  // veio da busca da página inicial
$('busca').addEventListener('input', filtra);
$('marca').addEventListener('change', filtra);
$('abrir-pedido').addEventListener('click', () => $('pedido').showModal());
$('fechar-pedido').addEventListener('click', () => $('pedido').close());
$('fechar-detalhe').addEventListener('click', () => $('detalhe').close());
// lupa: com o mouse em cima da foto, ela amplia no ponto onde ele está (no celular vale o zoom de pinça)
$('detalhe-foto').addEventListener('pointermove', (e) => {
  const img = $('detalhe-foto').querySelector('img');
  if (!img || e.pointerType !== 'mouse') return;
  const r = $('detalhe-foto').getBoundingClientRect();
  img.style.transformOrigin = `${(e.clientX - r.left) / r.width * 100}% ${(e.clientY - r.top) / r.height * 100}%`;
  img.style.transform = 'scale(2.5)';
});
$('detalhe-foto').addEventListener('pointerleave', () => {
  const img = $('detalhe-foto').querySelector('img');
  if (img) img.style.transform = '';
});
// clicar fora da janela fecha
for (const janela of [$('pedido'), $('detalhe')]) {
  janela.addEventListener('click', (e) => { if (e.target === janela) janela.close(); });
}

async function carrega() {
  $('contagem').textContent = 'Carregando produtos...';
  try {
    // shortcut: traz tudo de uma vez, e a API corta em 1000 linhas. Paginar quando o cadastro chegar perto disso.
    // select=* entrega toda coluna de produtos ao visitante: o estoque fica em outra tabela, só da equipe.
    const r = await fetch(`${API}/produtos?select=*&ativo=eq.true&order=id`,
      { headers: { apikey: CHAVE }, signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    PRODUTOS = await r.json();
  } catch (erro) {
    console.error('Catálogo:', erro);
    $('contagem').textContent = '';
    $('vazio').querySelector('p').textContent = 'Não deu para carregar os produtos agora. Fale com a loja pelo WhatsApp.';
    $('perguntar').href = `${WHATS}?text=${encodeURIComponent('Olá! Quero saber de um produto.')}`;
    $('vazio').hidden = false;
    return;
  }

  recuperaPedido();
  cartoes = PRODUTOS.map(cartao);
  $('produtos').append(...cartoes.map((c) => c.li));
  const marcas = [...new Set(PRODUTOS.map((p) => p.marca).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  $('marca').append(...marcas.map((m) => new Option(m, m)));
  desenhaPedido();
  filtra();
  // veio de um produto da página inicial: já abre ele
  const aberto = PRODUTOS.find((p) => String(p.id) === new URLSearchParams(location.search).get('produto'));
  if (aberto) abreDetalhe(aberto);
}

carrega();
