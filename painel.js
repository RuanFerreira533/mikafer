// Área da loja: login, produtos e estoque, direto na API do Supabase.
// Quem decide o que pode ser feito é o banco (supabase/migrations): só usuário da tabela "equipe" grava.
const BASE = 'https://tvvyniqquxbiikmlthhd.supabase.co';
const CHAVE = 'sb_publishable_VZPBEK1vLuGgsAR_1mPsvw_srFaLCel';
const SESSAO = 'mikafer-sessao';
const MOTIVOS = {
  saida: ['Venda', 'Perda ou avaria', 'Uso da loja', 'Ajuste de contagem'],
  entrada: ['Compra', 'Devolução', 'Ajuste de contagem'],
};

const $ = (id) => document.getElementById(id);
const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};
const botao = (classe, texto, aoClicar) => {
  const b = el('button', classe, texto);
  b.type = 'button';
  b.addEventListener('click', aoClicar);
  return b;
};
const simples = (t) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
// "img/..." é foto que vem junto com o site; o resto foi enviado pelo painel
const urlFoto = (nome) => (nome.startsWith('img/') ? nome : `${BASE}/storage/v1/object/public/produtos/${encodeURIComponent(nome)}`);
const numero = (v) => Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 3 });
// a capa primeiro, depois as outras
const fotosDe = (p) => [p?.foto, ...(p?.mais_fotos || [])].filter(Boolean);
const comUnidade = (p, v = p.e.quantidade) => `${numero(v)} ${p.e.unidade}`;
// três casas, para 0,3 - 0,1 não virar 0,19999999999999998
const arredonda = (v) => Math.round(v * 1000) / 1000;

// ---------- sessão ----------
let sessao = null;
try { sessao = JSON.parse(localStorage.getItem(SESSAO)); } catch { /* começa deslogado */ }

function guarda(nova) {
  sessao = nova;
  try {
    if (nova) localStorage.setItem(SESSAO, JSON.stringify(nova));
    else localStorage.removeItem(SESSAO);
  } catch { /* sem armazenamento, o login vale só até fechar a página */ }
}

async function autentica(tipo, corpo) {
  const r = await fetch(`${BASE}/auth/v1/token?grant_type=${tipo}`,
    { method: 'POST', headers: { apikey: CHAVE, 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error_description || d.msg || `HTTP ${r.status}`), { status: r.status });
  guarda({ token: d.access_token, renova: d.refresh_token, vence: Date.now() + d.expires_in * 1000 });
}

function mostraLogin(aviso = '') {
  guarda(null);
  $('movimento').close();
  $('editor').close();
  $('gestao').hidden = true;
  $('sair').hidden = true;
  $('entrar').hidden = false;
  $('entrar-erro').textContent = aviso;
}

const acabou = () => { mostraLogin('Sua sessão acabou. Entre de novo.'); return new Error('Sua sessão acabou.'); };

async function api(caminho, opcoes = {}) {
  if (!sessao) throw acabou();
  if (Date.now() > sessao.vence - 60000) {
    // recusado pelo servidor = sessão morta; falha de rede não desloga ninguém
    try { await autentica('refresh_token', { refresh_token: sessao.renova }); } catch (e) { if (e.status) throw acabou(); throw e; }
  }
  const r = await fetch(BASE + caminho, { ...opcoes, headers: { apikey: CHAVE, Authorization: `Bearer ${sessao.token}`, ...opcoes.headers } });
  if (r.status === 401) throw acabou();
  const texto = await r.text();
  const d = texto ? JSON.parse(texto) : null;
  if (!r.ok) throw new Error(traduz(d?.message || `HTTP ${r.status}`));
  return d;
}

function traduz(mensagem) {
  if (mensagem.includes("'mais_fotos' column")) return 'O banco ainda não aceita várias fotos. Falta rodar o código das fotos no Supabase.';
  if (mensagem.includes('estoque_codigo_key')) return 'Já existe um produto com esse código.';
  if (mensagem.includes('estoque_quantidade_check')) return 'Não tem essa quantidade em estoque.';
  if (/relationship between 'produtos' and 'estoque'|public\.(estoque|movimentos)/.test(mensagem) && /find|exist/.test(mensagem)) {
    return 'O banco ainda não tem o estoque. Falta rodar o código do estoque no Supabase.';
  }
  return mensagem;
}

// grava e confere se alguma linha mudou: sem permissão o banco não dá erro, só não altera nada
async function grava(metodo, caminho, corpo, preferencia = '') {
  const linhas = await api(`/rest/v1/${caminho}`, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', Prefer: `return=representation${preferencia}` },
    body: corpo && JSON.stringify(corpo),
  });
  if (!linhas?.length) throw new Error('Nada foi alterado. Esta conta tem acesso à loja?');
  return linhas[0];
}

// ---------- produtos ----------
let produtos = [];  // cada um com .e = o estoque dele
const SEM_ESTOQUE = { codigo: null, unidade: 'un', quantidade: 0, minimo: 0 };

const situacao = (p) => {
  if (p.e.quantidade <= 0) return 'zerado';
  return p.e.minimo > 0 && p.e.quantidade <= p.e.minimo ? 'baixo' : 'ok';
};

const FILTROS = ['busca', 'f-categoria', 'f-marca', 'f-situacao', 'f-site', 'f-falta'];
const ORDENS = {
  nome: (a, b) => a.nome.localeCompare(b.nome, 'pt-BR'),
  estoque: (a, b) => a.e.quantidade - b.e.quantidade || ORDENS.nome(a, b),
  novos: (a, b) => b.id - a.id,
};

function filtrados() {
  const palavras = simples($('busca').value).split(/\s+/).filter(Boolean);
  const [categoria, marca, estoque, site, falta] = FILTROS.slice(1).map((id) => $(id).value);
  return produtos.filter((p) => {
    const texto = simples(`${p.nome} ${p.marca || ''} ${p.categoria} ${p.e.codigo || ''}`);
    if (!palavras.every((x) => texto.includes(x))) return false;
    if (categoria && p.categoria !== categoria) return false;
    if (marca && p.marca !== marca) return false;
    if (estoque === 'com' && p.e.quantidade <= 0) return false;
    if ((estoque === 'baixo' || estoque === 'zerado') && situacao(p) !== estoque) return false;
    if (site && p.ativo !== (site === 'sim')) return false;
    if (falta === 'foto' && p.foto) return false;
    if (falta === 'codigo' && p.e.codigo) return false;
    return true;
  }).sort(ORDENS[$('ordem').value]);
}

function linha(p) {
  const li = el('li', 'item');

  const abrir = botao('linha', null, () => abre(p));
  const mini = el('span', 'mini');
  if (p.foto) {
    const img = el('img');
    img.src = urlFoto(p.foto); img.alt = ''; img.loading = 'lazy';
    mini.append(img);
  } else mini.textContent = 'sem foto';
  const nome = el('span', 'linha-nome');
  const titulo = el('strong', null, p.nome);
  if (!p.ativo) titulo.append(el('span', 'oculto', 'Oculto'));
  nome.append(titulo, el('small', null, [p.e.codigo && `Cód. ${p.e.codigo}`, p.categoria, p.marca].filter(Boolean).join(' · ')));
  abrir.append(mini, nome);

  const s = situacao(p);
  const selo = el('span', `selo ${s}`, s === 'zerado' ? 'Sem estoque' : s === 'baixo' ? `Baixo: ${comUnidade(p)}` : comUnidade(p));

  const acoes = el('div', 'item-acoes');
  const baixa = botao('sec', 'Dar baixa', () => abreMovimento(p, 'saida'));
  baixa.disabled = p.e.quantidade <= 0;
  const entrada = botao('sec', 'Entrada', () => abreMovimento(p, 'entrada'));
  baixa.setAttribute('aria-label', `Dar baixa em ${p.nome}`);
  entrada.setAttribute('aria-label', `Entrada de ${p.nome}`);
  acoes.append(baixa, entrada);

  li.append(abrir, selo, acoes);
  return li;
}

function desenha() {
  const achados = filtrados();
  $('contagem').textContent = achados.length === 1 ? '1 produto' : `${achados.length} produtos`;
  $('limpar').hidden = !FILTROS.some((id) => $(id).value);
  $('lista').replaceChildren(...achados.map(linha));
}

function resumo() {
  $('r-total').textContent = produtos.length;
  $('r-baixo').textContent = produtos.filter((p) => situacao(p) === 'baixo').length;
  $('r-zerado').textContent = produtos.filter((p) => situacao(p) === 'zerado').length;
}

function marcas() {
  const lista = [...new Set(produtos.map((p) => p.marca).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  const escolhida = $('f-marca').value;
  $('f-marca').replaceChildren(new Option('Todas as marcas', ''), ...lista.map((m) => new Option(m, m)));
  $('f-marca').value = lista.includes(escolhida) ? escolhida : '';
  $('marcas').replaceChildren(...lista.map((m) => new Option(m, m)));
}

async function carrega() {
  if (!produtos.length) $('contagem').textContent = 'Carregando...';
  try {
    // shortcut: traz tudo de uma vez, e a API corta em 1000 linhas. Paginar quando o cadastro chegar perto disso.
    const linhas = await api('/rest/v1/produtos?select=*,estoque(*)&order=nome');
    produtos = linhas.map((p) => ({ ...p, e: { ...SEM_ESTOQUE, ...[].concat(p.estoque || [])[0] } }));
    marcas();
    resumo();
    desenha();
    if (!$('ver-historico').hidden) await carregaHistorico();
  } catch (e) {
    $('contagem').textContent = `Não deu para carregar: ${e.message}`;
  }
}

// ---------- histórico ----------
async function carregaHistorico() {
  $('historico-aviso').textContent = 'Carregando...';
  try {
    // shortcut: só os 100 últimos lançamentos. Filtro por data quando a loja pedir.
    const itens = await api('/rest/v1/movimentos?select=*,produtos(nome)&order=id.desc&limit=100');
    $('historico-aviso').textContent = itens.length ? 'Últimos lançamentos' : 'Nenhuma entrada ou baixa ainda.';
    $('historico').replaceChildren(...itens.map((m) => {
      const li = el('li');
      const quando = el('time', null, new Date(m.criado_em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
      quando.dateTime = m.criado_em;
      const oque = el('span');
      oque.append(el('strong', null, m.produtos?.nome || 'Produto apagado'), el('small', null, m.motivo));
      li.append(quando, oque,
        el('span', m.quantidade > 0 ? 'entrou' : 'saiu', `${m.quantidade > 0 ? '+' : ''}${numero(m.quantidade)}`),
        el('span', 'ficou', `ficou ${numero(m.saldo)}`));
      return li;
    }));
  } catch (e) {
    $('historico').replaceChildren();
    $('historico-aviso').textContent = `Não deu para carregar: ${e.message}`;
  }
}

function aba(qual) {
  for (const nome of ['produtos', 'historico']) {
    $(`ver-${nome}`).hidden = nome !== qual;
    $(`aba-${nome}`).setAttribute('aria-pressed', String(nome === qual));
  }
  if (qual === 'historico') carregaHistorico();
}

async function entra() {
  try {
    const eu = await api('/rest/v1/equipe?select=user_id');
    if (!eu.length) { mostraLogin('Esta conta não tem acesso à loja.'); return; }
  } catch (e) {
    if (sessao) mostraLogin(`Não deu para entrar: ${e.message}`);
    return;
  }
  $('entrar').hidden = true;
  $('gestao').hidden = false;
  $('sair').hidden = false;
  await carrega();
}

// ---------- números digitados ----------
// "12,5", "12.5" e "1.234" viram número; vazio vira null
function leQtd(texto) {
  let t = texto.replace(/\s/g, '');
  if (!t) return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^\d+(\.\d{1,3})?$/.test(t)) throw new Error('Quantidade inválida. Exemplo: 10 ou 2,5');
  return Number(t);
}

// ---------- cadastro ----------
const form = $('produto');
const campo = form.elements;
let editando = null;  // null = produto novo

function linhaSpec(nome = '', valor = '') {
  const caixa = el('div', 'spec');
  const entrada = (v, rotulo, exemplo) => {
    const i = el('input');
    i.value = v; i.placeholder = exemplo; i.setAttribute('aria-label', rotulo);
    return i;
  };
  const tirar = botao(null, '✕', () => caixa.remove());
  tirar.setAttribute('aria-label', 'Tirar especificação');
  caixa.append(entrada(nome, 'Nome da especificação', 'Ex.: Tensão'), entrada(valor, 'Valor da especificação', 'Ex.: 220 V'), tirar);
  return caixa;
}

function leSpecs() {
  return Object.fromEntries([...$('specs').children].map((caixa) => {
    const [nome, valor] = [...caixa.querySelectorAll('input')].map((i) => i.value.trim());
    if (!nome && !valor) return null;
    if (!nome || !valor) throw new Error('Preencha os dois campos de cada especificação.');
    return [nome, valor];
  }).filter(Boolean));
}

const MAX_FOTOS = 8;
let fotos = [];  // na ordem da tela, a primeira é a capa: { nome } já enviada, ou { arquivo } escolhida agora

function desenhaFotos() {
  const capa = fotos[0];
  $('previa').hidden = !capa;
  if (capa) $('previa').src = capa.previa;
  else $('previa').removeAttribute('src');
  $('foto-texto').textContent = fotos.length ? 'Adicionar fotos' : 'Escolher fotos';
  $('minis').hidden = !fotos.length;
  $('minis').replaceChildren(...fotos.map((f, i) => {
    const li = el('li');
    const usar = botao('mini-foto', null, () => { fotos.splice(i, 1); fotos.unshift(f); desenhaFotos(); });
    usar.setAttribute('aria-label', i ? `Usar a foto ${i + 1} como capa` : 'Foto de capa');
    const img = el('img');
    img.src = f.previa; img.alt = '';
    usar.append(img);
    if (!i) usar.append(el('span', null, 'Capa'));
    const tirar = botao('tirar', '✕', () => { fotos.splice(i, 1); desenhaFotos(); });
    tirar.setAttribute('aria-label', `Tirar a foto ${i + 1}`);
    li.append(usar, tirar);
    return li;
  }));
}

// produto salvo mostra o saldo e os botões; produto novo pede a quantidade inicial
function mostraSaldo(p) {
  $('campo-inicial').hidden = !!p;
  $('saldo').hidden = !p;
  if (!p) return;
  $('saldo-valor').textContent = comUnidade(p);
  $('editor-baixa').disabled = p.e.quantidade <= 0;
}

function abre(p) {
  editando = p;
  form.reset();
  $('erro').textContent = '';
  $('editor-titulo').textContent = p ? 'Editar produto' : 'Novo produto';
  const e = p?.e || SEM_ESTOQUE;
  campo.nome.value = p?.nome || '';
  campo.codigo.value = e.codigo || '';
  campo.categoria.value = p?.categoria || 'Ferramentas';
  campo.marca.value = p?.marca || '';
  campo.unidade.value = e.unidade;
  campo.minimo.value = e.minimo ? String(e.minimo).replace('.', ',') : '';
  campo.descricao.value = p?.descricao || '';
  campo.ativo.checked = p ? p.ativo : true;
  const specs = Object.entries(p?.specs || {});
  $('specs').replaceChildren(...(specs.length ? specs.map(([k, v]) => linhaSpec(k, v)) : [linhaSpec()]));
  fotos = fotosDe(p).map((nome) => ({ nome, previa: urlFoto(nome) }));
  desenhaFotos();
  mostraSaldo(p);
  $('apagar').hidden = !p;
  $('editor').showModal();
  form.querySelector('.editor-corpo').scrollTop = 0;
}

// reduz a foto do celular antes de enviar (máximo 900 px)
async function enviaFoto(arquivo) {
  const imagem = await createImageBitmap(arquivo).catch(() => { throw new Error('Não consegui abrir essa foto. Use JPG ou PNG.'); });
  const escala = Math.min(1, 900 / Math.max(imagem.width, imagem.height));
  const tela = el('canvas');
  tela.width = Math.round(imagem.width * escala);
  tela.height = Math.round(imagem.height * escala);
  tela.getContext('2d').drawImage(imagem, 0, 0, tela.width, tela.height);
  const blob = await new Promise((ok) => tela.toBlob(ok, 'image/webp', .82));
  const nome = `${crypto.randomUUID()}.${blob.type.split('/')[1]}`;
  await api(`/storage/v1/object/produtos/${nome}`, { method: 'POST', headers: { 'Content-Type': blob.type }, body: blob });
  return nome;
}

// foto que sobrou sem produto; se falhar, só ocupa espaço
const apagaFoto = (nome) => api(`/storage/v1/object/produtos/${encodeURIComponent(nome)}`, { method: 'DELETE' }).catch(() => {});

const ocupado = (sim) => { $('salvar').disabled = $('apagar').disabled = sim; $('salvar').textContent = sim ? 'Salvando...' : 'Salvar'; };

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('erro').textContent = '';
  ocupado(true);
  const antes = editando;
  const enviadas = [];  // fotos que subiram mas ainda não estão em nenhum produto
  let salvouProduto = false;
  try {
    const nome = campo.nome.value.trim();
    if (!nome) throw new Error('Escreva o nome do produto.');
    const codigo = campo.codigo.value.trim() || null;
    if (codigo && produtos.some((p) => p.id !== antes?.id && p.e.codigo?.toLowerCase() === codigo.toLowerCase())) {
      throw new Error('Já existe um produto com esse código.');
    }
    const dados = {
      nome,
      categoria: campo.categoria.value,
      marca: campo.marca.value.trim() || null,
      descricao: campo.descricao.value.trim() || null,
      specs: leSpecs(),
      ativo: campo.ativo.checked,
    };
    const controle = { codigo, unidade: campo.unidade.value, minimo: leQtd(campo.minimo.value) ?? 0 };
    const inicial = $('campo-inicial').hidden ? 0 : leQtd(campo.inicial.value) || 0;

    for (const f of fotos.filter((x) => !x.nome)) {
      f.nome = await enviaFoto(f.arquivo);
      enviadas.push(f);
    }
    const nomes = fotos.map((f) => f.nome);
    const antigas = fotosDe(antes);
    if (nomes.join() !== antigas.join()) {
      dados.foto = nomes[0] || null;
      // só manda a lista quando precisa: produto de uma foto salva mesmo sem a coluna nova no banco
      if (nomes.length > 1 || antes?.mais_fotos?.length) dados.mais_fotos = nomes.slice(1);
    }
    const salvo = await grava(antes ? 'PATCH' : 'POST', antes ? `produtos?id=eq.${antes.id}` : 'produtos', dados);
    salvouProduto = true;
    antigas.filter((n) => !nomes.includes(n)).forEach(apagaFoto);
    enviadas.length = 0;
    // se o estoque falhar daqui para baixo, salvar de novo edita este produto em vez de criar outro
    editando = { ...salvo, e: antes?.e || SEM_ESTOQUE };
    await grava('POST', 'estoque?on_conflict=produto_id', { produto_id: salvo.id, ...controle }, ',resolution=merge-duplicates');
    if (inicial > 0) await grava('POST', 'movimentos', { produto_id: salvo.id, quantidade: inicial, motivo: 'Estoque inicial' });
    $('editor').close();
    await carrega();
  } catch (erro) {
    for (const f of enviadas) { apagaFoto(f.nome); delete f.nome; }  // salvar de novo envia outra vez
    $('erro').textContent = salvouProduto ? `O produto foi salvo, mas o estoque não: ${erro.message}` : erro.message;
    if (salvouProduto) carrega();
  } finally {
    ocupado(false);
  }
});

$('apagar').addEventListener('click', async () => {
  const p = editando;
  if (!confirm(`Apagar "${p.nome}"? O estoque e o histórico dele somem junto, e não dá para desfazer. Para só tirar do site, desmarque "Mostrar no site".`)) return;
  ocupado(true);
  try {
    await grava('DELETE', `produtos?id=eq.${p.id}`);
    fotosDe(p).forEach(apagaFoto);
    $('editor').close();
    await carrega();
  } catch (erro) {
    $('erro').textContent = erro.message;
  } finally {
    ocupado(false);
  }
});

campo.foto.addEventListener('change', () => {
  const escolhidas = [...campo.foto.files];
  campo.foto.value = '';  // escolher o mesmo arquivo de novo também conta
  const cabem = escolhidas.slice(0, MAX_FOTOS - fotos.length);
  fotos.push(...cabem.map((arquivo) => ({ arquivo, previa: URL.createObjectURL(arquivo) })));
  $('erro').textContent = cabem.length < escolhidas.length ? `Cada produto aceita até ${MAX_FOTOS} fotos.` : '';
  desenhaFotos();
});
$('mais-spec').addEventListener('click', () => {
  const nova = linhaSpec();
  $('specs').append(nova);
  nova.querySelector('input').focus();
});

// ---------- entradas e baixas ----------
const lancar = $('lancar');
let movendo = null;

function trocaTipo() {
  const tipo = lancar.elements.tipo.value;
  lancar.elements.motivo.replaceChildren(...MOTIVOS[tipo].map((m) => new Option(m, m)));
  mostraPrevia();
}

function mostraPrevia() {
  const saida = lancar.elements.tipo.value === 'saida';
  let texto = `Hoje tem ${comUnidade(movendo)} em estoque.`;
  try {
    const q = leQtd(lancar.elements.qtd.value);
    if (q) {
      const depois = arredonda(movendo.e.quantidade + (saida ? -q : q));
      texto = depois < 0 ? `Só tem ${comUnidade(movendo)} em estoque.` : `O estoque vai de ${numero(movendo.e.quantidade)} para ${comUnidade(movendo, depois)}.`;
    }
  } catch { /* ainda digitando */ }
  $('mov-previa').textContent = texto;
}

function abreMovimento(p, tipo) {
  movendo = p;
  lancar.reset();
  lancar.elements.tipo.value = tipo;
  $('mov-produto').textContent = p.nome;
  $('mov-erro').textContent = '';
  trocaTipo();
  $('movimento').showModal();
  lancar.elements.qtd.focus();
}

lancar.addEventListener('input', (e) => { if (e.target.name === 'qtd') { $('mov-erro').textContent = ''; mostraPrevia(); } });
lancar.addEventListener('change', (e) => { if (e.target.name === 'tipo') trocaTipo(); });
lancar.addEventListener('submit', async (e) => {
  e.preventDefault();
  $('mov-erro').textContent = '';
  $('confirmar').disabled = true;  // dois toques não lançam duas vezes
  try {
    const q = leQtd(lancar.elements.qtd.value);
    if (!q) throw new Error('Digite a quantidade.');
    const saida = lancar.elements.tipo.value === 'saida';
    if (saida && q > movendo.e.quantidade) throw new Error(`Só tem ${comUnidade(movendo)} em estoque.`);
    await grava('POST', 'movimentos', { produto_id: movendo.id, quantidade: saida ? -q : q, motivo: lancar.elements.motivo.value });
    $('movimento').close();
    await carrega();
    if ($('editor').open) {
      editando = produtos.find((p) => p.id === editando.id) || editando;
      mostraSaldo(editando);
    }
  } catch (erro) {
    $('mov-erro').textContent = erro.message;
  } finally {
    $('confirmar').disabled = false;
  }
});
$('editor-baixa').addEventListener('click', () => abreMovimento(editando, 'saida'));
$('editor-entrada').addEventListener('click', () => abreMovimento(editando, 'entrada'));

// ---------- tela ----------
$('novo').addEventListener('click', () => abre(null));
$('fechar').addEventListener('click', () => $('editor').close());
$('mov-fechar').addEventListener('click', () => $('movimento').close());
// clicar fora fecha sem salvar; o clique tem que começar fora, para arrastar um texto não fechar a janela
for (const janela of [$('editor'), $('movimento')]) {
  let comecouFora = false;
  janela.addEventListener('pointerdown', (e) => { comecouFora = e.target === janela; });
  janela.addEventListener('click', (e) => { if (comecouFora && e.target === janela) janela.close(); });
}

for (const id of FILTROS) $(id).addEventListener('input', desenha);
$('ordem').addEventListener('input', desenha);
$('limpar').addEventListener('click', () => {
  for (const id of FILTROS) $(id).value = '';
  desenha();
});
$('aba-produtos').addEventListener('click', () => aba('produtos'));
$('aba-historico').addEventListener('click', () => aba('historico'));
// os cartões do resumo filtram a lista
document.querySelectorAll('[data-situacao]').forEach((cartao) => cartao.addEventListener('click', () => {
  for (const id of FILTROS) $(id).value = '';
  $('f-situacao').value = cartao.dataset.situacao;
  aba('produtos');
  desenha();
}));

$('entrar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const entrar = $('entrar').querySelector('button');
  entrar.disabled = true;
  $('entrar-erro').textContent = '';
  const dados = $('entrar').elements;
  try {
    await autentica('password', { email: dados.email.value.trim(), password: dados.senha.value });
    $('entrar').reset();
    await entra();
  } catch (erro) {
    $('entrar-erro').textContent = erro.status === 400 ? 'E-mail ou senha errados.' : `Não deu para entrar: ${erro.message}`;
  } finally {
    entrar.disabled = false;
  }
});

$('sair').addEventListener('click', () => {
  fetch(`${BASE}/auth/v1/logout`, { method: 'POST', headers: { apikey: CHAVE, Authorization: `Bearer ${sessao?.token}` } }).catch(() => {});
  produtos = [];
  mostraLogin();
});

if (sessao) entra();
else $('entrar').hidden = false;
