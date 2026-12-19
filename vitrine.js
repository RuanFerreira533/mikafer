// Produtos na página inicial: abas por categoria e "Ver mais". Cada cartão abre o produto no catálogo.
// A chave "publishable" é pública: quem protege os dados são as regras do banco (supabase/migrations).
const API = 'https://tvvyniqquxbiikmlthhd.supabase.co/rest/v1';
const CHAVE = 'sb_publishable_VZPBEK1vLuGgsAR_1mPsvw_srFaLCel';
const FOTOS = API.replace('/rest/v1', '/storage/v1/object/public/produtos');
const LINHAS = 5;

const abas = document.getElementById('vitrine-abas');
const lista = document.getElementById('vitrine-lista');
const mais = document.getElementById('vitrine-mais');
const aviso = document.getElementById('vitrine-aviso');
let produtos = [];
let categoria = '';
let mostrando = 0;

const colunas = () => getComputedStyle(lista).gridTemplateColumns.split(' ').length;

function cartao(p) {
  const li = document.createElement('li');
  li.className = 'produto';
  const foto = document.createElement('div');
  foto.className = 'produto-foto';
  const capa = p.foto || (p.mais_fotos || [])[0];
  if (capa) {
    const img = document.createElement('img');
    img.src = capa.startsWith('img/') ? capa : `${FOTOS}/${encodeURIComponent(capa)}`;
    img.alt = '';
    img.loading = 'lazy';
    foto.append(img);
  }
  const corpo = document.createElement('div');
  corpo.className = 'produto-corpo';
  const cat = document.createElement('span');
  cat.className = 'produto-cat';
  cat.textContent = [p.categoria, p.marca].filter(Boolean).join(' · ');
  const nome = document.createElement('h3');
  const link = document.createElement('a');
  link.href = `catalogo.html?produto=${p.id}`;  // o link cobre o cartão inteiro (CSS)
  link.textContent = p.nome;
  nome.append(link);
  corpo.append(cat, nome);
  li.append(foto, corpo);
  return li;
}

function desenha() {
  const doGrupo = produtos.filter((p) => !categoria || p.categoria === categoria);
  lista.replaceChildren(...doGrupo.slice(0, mostrando).map(cartao));
  mais.hidden = mostrando >= doGrupo.length;
}

function escolhe(nova) {
  categoria = nova;
  mostrando = colunas() * LINHAS;
  [...abas.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.categoria === nova)));
  desenha();
}

mais.addEventListener('click', () => {
  mostrando += colunas() * LINHAS;
  desenha();
});

try {
  const r = await fetch(`${API}/produtos?select=id,nome,marca,categoria,foto,mais_fotos&ativo=eq.true&order=id`,
    { headers: { apikey: CHAVE }, signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  produtos = await r.json();
  const categorias = ['Ferramentas', 'Máquinas', 'EPIs', 'Acessórios'].filter((c) => produtos.some((p) => p.categoria === c));
  abas.append(...['', ...categorias].map((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.dataset.categoria = c;
    b.textContent = c || 'Todos';
    b.addEventListener('click', () => escolhe(c));
    return b;
  }));
  escolhe('');
} catch (erro) {
  console.error('Vitrine:', erro);
  aviso.hidden = false;
}
