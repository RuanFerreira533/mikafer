// oito produtos do catálogo na página inicial (só os que têm a foto que vai junto com o site)
fetch('https://tvvyniqquxbiikmlthhd.supabase.co/rest/v1/produtos?select=id,nome,categoria,foto&ativo=eq.true&foto=like.img/*&order=id&limit=8',
  { headers: { apikey: 'sb_publishable_VZPBEK1vLuGgsAR_1mPsvw_srFaLCel' } })
  .then((r) => (r.ok ? r.json() : []))
  .then((produtos) => {
    document.getElementById('vitrine-lista').append(...produtos.map((p) => {
      const li = document.createElement('li');
      const a = document.createElement('a');
      const img = new Image();
      a.href = `catalogo.html?produto=${p.id}`;
      img.src = p.foto;
      img.alt = '';
      img.loading = 'lazy';
      const tipo = document.createElement('small');
      tipo.textContent = p.categoria;
      const nome = document.createElement('strong');
      nome.textContent = p.nome;
      a.append(img, tipo, nome);
      li.append(a);
      return li;
    }));
  })
  .catch(() => {});

// no celular, o WhatsApp fixo só aparece depois que a busca do topo saem da tela
const zap = document.querySelector('.zap');
new IntersectionObserver(([botoes]) => zap.classList.toggle('fora', botoes.isIntersecting))
  .observe(document.querySelector('.busca'));
