// A pessoa é uma sequência de quadros: 00 olha para baixo, 24 olha para a câmera, 48 olha para cima.
// A cada instante ela procura o bloco de conteúdo da vez e o acompanha com a cabeça e os olhos.
{
  const TOTAL = 49, MEIO = 24, X = 384, Y = 84;
  const caixa = document.getElementById('pessoa'), tela = caixa.querySelector('canvas'), c = tela.getContext('2d');
  const alvos = [...document.querySelectorAll('.alvo')];
  const parada = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const abre = (nome, vezes = 6) => new Promise(ok => {                                     // tenta de novo se a rede falhar
    const i = new Image(); i.onload = () => ok(i);
    i.onerror = () => vezes > 1 ? setTimeout(() => abre(nome, vezes - 1).then(ok), 250) : ok(null);
    i.src = `pessoa/${nome}.webp`;
  });
  const quadros = [], pisca = []; let corpo = null, ultimo = null;

  function desenha(img) {
    if (!img || img === ultimo) return; ultimo = img;
    c.clearRect(0, 0, 1296, 1620); c.drawImage(corpo, 0, 0); c.drawImage(img, X, Y);
  }
  const quadroPerto = n => { for (let d = 0; d < TOTAL; d++) { if (quadros[n - d]) return quadros[n - d]; if (quadros[n + d]) return quadros[n + d]; } };

  const noCelular = () => getComputedStyle(lado).zIndex === '1', lado = document.querySelector('.lado');
  // para onde olhar: -1 embaixo, 0 câmera, 1 em cima
  function olhar() {
    const a = innerHeight, emPe = noCelular(); let perto = 9;
    for (const el of alvos) {                                                                // o bloco mais alto que ainda dá para ler
      const r = el.getBoundingClientRect(), y = (r.top + Math.min(r.height, a * .5) / 2) / a;
      if (y > (emPe ? .1 : .2) && y < perto) perto = y;
    }
    return perto === 9 ? 0 : Math.max(-1, Math.min(1, emPe ? (.62 - perto) / .36 : (.46 - perto) / .3));
  }

  // no celular, cada linha só aparece quando já subiu acima da cabeça
  const linhas = [...document.querySelectorAll('.hero .dir>*,.bloco.alvo>*,.item,.foto,details,footer>*')]; let limpo = true;
  function revela() {
    if (!noCelular()) { if (!limpo) linhas.forEach(l => { l.style.opacity = ''; }); limpo = true; return; }
    limpo = false; const topo = caixa.getBoundingClientRect().top + caixa.offsetHeight * .05;
    const m = linhas.map(l => l.getBoundingClientRect().bottom);
    linhas.forEach((l, i) => { l.style.opacity = Math.max(0, Math.min(1, (topo + 46 - m[i]) / 60)).toFixed(2); });
  }

  let pose = 0, vel = 0, antes = performance.now(), rolou = 0, piscaEm = 1500, mouseY = 0, mouseT = -1e5;
  addEventListener('scroll', () => { rolou = performance.now(); }, { passive: true });
  addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { mouseY = e.clientY / innerHeight; mouseT = performance.now(); } });

  function anima(agora) {
    requestAnimationFrame(anima);
    const dt = Math.min(.05, (agora - antes) / 1000); antes = agora;
    const quieto = agora - rolou, t = agora / 1000;
    let meta = olhar();
    if (quieto > 900 && agora - mouseT < 2500) meta = Math.max(-1, Math.min(1, (.46 - mouseY) / .4));
    else if (scrollY < 40 || (quieto > 1600 && (quieto - 1600) % 6500 < 3800)) meta = 0;   // volta a olhar para quem está lendo
    meta += Math.sin(t * .8) * .035 + Math.sin(t * .37) * .03;
    vel += ((meta - pose) * 62 - vel * 14.5) * dt; pose += vel * dt;                          // mola: cabeça tem peso
    const n = Math.max(0, Math.min(TOTAL - 1, Math.round(MEIO + pose * MEIO)));

    let img = quadroPerto(n);
    if (agora > piscaEm + 200) piscaEm = agora + (Math.random() < .2 ? 160 : 1800 + Math.random() * 3000);
    if (agora > piscaEm && Math.abs(n - MEIO) <= 3) img = pisca[[0, 1, 2, 2, 1, 0][Math.min(5, (agora - piscaEm) / 34 | 0)]] || img;
    desenha(img); revela();
    const r = Math.sin(t * 1.5);
    caixa.style.transform = `scale(${1 + r * .0012},${1 + r * .0035})`;                       // respiração
  }

  // marca no menu a seção que está na tela
  const itens = [...document.querySelectorAll('nav a:not(.btn)')];
  const vigia = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) itens.forEach(i => i.classList.toggle('aqui', i.hash === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50%' });
  document.querySelectorAll('section').forEach(s => vigia.observe(s));

  if (!parada) (async () => {
    corpo = await abre('corpo'); quadros[MEIO] = await abre('24');
    if (!corpo || !quadros[MEIO]) return;
    desenha(quadros[MEIO]); caixa.classList.add('pronta'); requestAnimationFrame(anima);
    // primeiro poucos quadros espalhados, depois o resto
    for (const passo of [12, 6, 3, 1]) {
      const lote = []; for (let i = 0; i < TOTAL; i += passo) if (!quadros[i]) lote.push(abre(String(i).padStart(2, '0')).then(q => { quadros[i] = q; }));
      await Promise.all(lote);
      if (passo === 6) [0, 1, 2].forEach(k => abre('p' + k).then(q => { pisca[k] = q; }));
    }
  })();
}
