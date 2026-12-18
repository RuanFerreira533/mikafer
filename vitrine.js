// quatro produtos do catálogo na página inicial (só os que têm a foto que vai junto com o site)
fetch('https://tvvyniqquxbiikmlthhd.supabase.co/rest/v1/produtos?select=id,nome,foto&ativo=eq.true&foto=like.img/*&order=id&limit=4',
  { headers: { apikey: 'sb_publishable_VZPBEK1vLuGgsAR_1mPsvw_srFaLCel' } })
  .then((r) => (r.ok ? r.json() : []))
  .then((produtos) => {
    if (!produtos.length) return;  // sem banco, a seção fica escondida
    document.getElementById('vitrine-lista').append(...produtos.map((p) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const img = new Image();
      a.href = `catalogo.html?produto=${p.id}`;
      img.src = p.foto;
      img.alt = '';
      img.loading = 'lazy';
      a.append(img, p.nome);
      li.append(a);
      return li;
    }));
    document.getElementById('vitrine').hidden = false;
  })
  .catch(() => {});

// no celular, o WhatsApp fixo só aparece depois que os botões do topo saem da tela
const zap = document.querySelector('.zap');
new IntersectionObserver(([botoes]) => zap.classList.toggle('fora', botoes.isIntersecting))
  .observe(document.querySelector('.acoes'));
