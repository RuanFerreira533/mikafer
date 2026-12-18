// Entrada animada. Sem este arquivo, ou com "reduzir movimento" ligado no aparelho, a página aparece direto.
const raiz = document.documentElement;

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  raiz.classList.add('anima');  // antes do primeiro desenho, para o texto não piscar

  // abertura só na chegada ao site: não repete ao voltar do catálogo nem ao recarregar a aba
  let jaEntrou = document.referrer.startsWith(location.origin);
  try {
    jaEntrou = jaEntrou || !!sessionStorage.getItem('mikafer-entrou');
    sessionStorage.setItem('mikafer-entrou', '1');
  } catch { /* armazenamento bloqueado: vale só o referrer */ }
  if (!jaEntrou) raiz.classList.add('entrada');

  document.addEventListener('DOMContentLoaded', () => {
    // título: cada palavra ganha uma "janela" própria e sobe na sua vez
    let ordem = 0;
    const divide = (no) => [...no.childNodes].forEach((filho) => {
      if (filho.nodeType !== Node.TEXT_NODE) return divide(filho);
      filho.replaceWith(...filho.textContent.split(/(\s+)/).filter(Boolean).map((parte) => {
        if (!parte.trim()) return parte;
        const janela = document.createElement('span');
        const palavra = document.createElement('span');
        janela.className = 'palavra';
        palavra.textContent = parte;
        palavra.style.setProperty('--i', ordem++);
        janela.append(palavra);
        return janela;
      }));
    });
    divide(document.querySelector('h1'));

    // carrossel sem emenda: uma segunda cópia da lista entra quando a primeira sai
    const trilho = document.querySelector('.carrossel-trilho');
    [...trilho.children].forEach((item) => {
      const copia = item.cloneNode(true);
      copia.setAttribute('aria-hidden', 'true');
      trilho.append(copia);
    });

    // blocos abaixo do hero entram quando aparecem na tela
    const olho = new IntersectionObserver((itens) => itens.forEach((item) => {
      if (!item.isIntersecting) return;
      item.target.classList.add('visto');
      olho.unobserve(item.target);
    }), { threshold: .2 });
    document.querySelectorAll('.surge').forEach((bloco) => olho.observe(bloco));

    const abertura = document.querySelector('.abertura');
    abertura.addEventListener('animationend', (e) => { if (e.target === abertura) abertura.remove(); });

    // a cortina só sobe com a foto pronta (para não engasgar), mas nunca espera mais que 1,5 s
    Promise.race([
      document.querySelector('.hero-foto').decode().catch(() => {}),
      new Promise((ok) => setTimeout(ok, 1500)),
    ]).then(() => raiz.classList.add('pronto'));
  });
}
