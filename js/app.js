/* Acervo, lightbox, cursor e textos do site */
(function () {
  const $ = s => document.querySelector(s);
  const P = window.PROJETOS || [], S = window.SITE || {};
  const WI = window.WI = window.WI || {};
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------- textos / contatos ---------- */
  document.querySelectorAll('[data-s]').forEach(n => { const v = S[n.dataset.s]; if (v != null) n.textContent = v; });
  if (S.sobreTexto) $('#sobreTexto').textContent = S.sobreTexto;
  $('#servicos').innerHTML = (S.servicos || []).map(t => '<li>' + esc(t) + '</li>').join('');
  const wa = 'https://wa.me/' + (S.whatsapp || '') + '?text=' + encodeURIComponent(S.whatsappMensagem || '');
  $('#ctaLink').href = wa;
  $('#lWa').href = wa; $('#lWa').textContent = S.whatsappTexto || S.whatsapp || '';
  $('#lMail').href = 'mailto:' + (S.email || ''); $('#lMail').textContent = S.email || '';
  $('#lIg').href = 'https://instagram.com/' + (S.instagram || ''); $('#lIg').textContent = '@' + (S.instagram || '');
  $('#rodape').textContent = S.rodape || '';
  if (S.nome) document.title = S.nome + ' | ' + (S.sub || 'Archviz');

  /* ---------- acervo ---------- */
  const grade = $('#grade'), filtros = $('#filtros');
  const reduz = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cats = ['Todos'].concat([...new Set(P.map(p => p.cat))]);
  if (!P.length) { $('#vazio').hidden = false; filtros.hidden = true; }
  cats.forEach((c, i) => {
    const b = el('button', i ? '' : 'on', esc(c)); b.type = 'button';
    b.onclick = () => {
      filtros.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
      grade.querySelectorAll('.t').forEach(t => t.classList.toggle('off', i > 0 && t.dataset.cat !== c));
    };
    if (P.length) filtros.appendChild(b);
  });
  P.forEach((p, i) => {
    const t = el('button', 't rv'); t.type = 'button'; t.dataset.cat = p.cat;
    const pic = el('div', 'pic'), m = el('div', 'media');
    // o card segue a proporção real da capa (paisagem continua paisagem, retrato continua retrato)
    const c0 = (p.imgs || [])[0], ar = c0 && c0.w && c0.h ? c0.w / c0.h : 0;
    if (ar) pic.style.aspectRatio = ar.toFixed(4);
    // a sequência do card só usa imagens com a mesma orientação da capa, para nada ser cortado
    const mesma = x => !ar || !x.w || !x.h || Math.abs(Math.log((x.w / x.h) / ar)) < 0.18;
    const lista = (p.imgs || []).filter(mesma).map(x => x.t);
    t._i = 0; t._ar = ar || 1.5;
    if (lista.length) {
      const im = new Image(); im.loading = 'lazy'; im.alt = p.titulo; im.src = lista[0]; m.appendChild(im);
      if (lista.length > 1 && !reduz) slideCard(t, m, lista);
    } else if (p.videos && p.videos[0]) { const v = el('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'metadata'; v.src = p.videos[0] + '#t=0.5'; m.appendChild(v); t.onmouseenter = () => v.play().catch(() => { }); t.onmouseleave = () => v.pause(); }
    pic.appendChild(m); t.appendChild(pic);
    pic.appendChild(el('div', 'tc','<h4>' + esc(p.titulo) + '</h4><span>' + esc(p.sub || p.cat) + '</span>'));   // nome dentro da imagem, embaixo, em fonte pequena
    t.onclick = () => abrir(i, 0);                 // sempre abre na primeira imagem do projeto
    grade.appendChild(t);
  });

  /* grade justificada: cada linha tem a mesma altura e ocupa a largura toda; cada imagem mantém a própria proporção */
  const cartoes = [...grade.querySelectorAll('.t')], GAP = 22;
  let larg0 = 0;
  function montarGrade() {
    const W = grade.clientWidth; if (!W || !cartoes.length) return;
    larg0 = W;
    const alvo = W < 560 ? 170 : W < 900 ? 240 : W < 1300 ? 300 : 340;
    grade.innerHTML = '';
    let linha = [], soma = 0;
    const fechar = ultima => {
      if (!linha.length) return;
      const row = el('div', 'row'), natural = soma * alvo + GAP * (linha.length - 1);
      const solta = ultima && natural < W * 0.72;            // última linha curta: não estica
      linha.forEach(c => { c.style.flex = solta ? '0 0 ' + (c._ar * alvo).toFixed(1) + 'px' : c._ar.toFixed(4) + ' 1 0%'; row.appendChild(c); });
      grade.appendChild(row); linha = []; soma = 0;
    };
    cartoes.forEach(c => {
      linha.push(c); soma += c._ar;
      if (soma * alvo + GAP * (linha.length - 1) >= W) fechar(false);
    });
    fechar(true);
  }
  montarGrade();
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.abs(grade.clientWidth - larg0) > 2) montarGrade(); }, 150); });

  /* as imagens de cada projeto passam sozinhas no card (só roda quando o card está na tela) */
  function slideCard(t, m, lista) {
    let vis = false, busy = false;
    const passar = () => {
      if (!vis || busy || WI.lbOpen) return;
      busy = true;
      const k = (t._i + 1) % lista.length, n = new Image();
      n.onload = () => {
        n.className = 'nx'; m.appendChild(n);
        requestAnimationFrame(() => requestAnimationFrame(() => n.classList.add('on')));
        setTimeout(() => { m.querySelectorAll('img').forEach(x => { if (x !== n) x.remove(); }); n.className = ''; t._i = k; busy = false; }, 1300);
      };
      n.onerror = () => { t._i = k; busy = false; };
      n.alt = ''; n.src = lista[k];
    };
    const obs = new IntersectionObserver(es => es.forEach(e => { vis = e.isIntersecting; }), { threshold: 0.2 });
    obs.observe(t);
    setTimeout(() => setInterval(passar, 3800), Math.random() * 3000);     // cada card começa em um momento diferente
  }

  /* ---------- lightbox ---------- */
  const lb = $('#lb'), lbm = $('#lbm');
  let cp = null, ci = 0, itens = [];
  function mostrar() {
    const it = itens[ci]; lbm.innerHTML = '';
    let n;
    if (it.v) { n = el('video'); n.src = it.v; n.controls = true; n.autoplay = true; n.loop = true; n.playsInline = true; }
    else {
      n = new Image(); n.alt = cp.titulo; it._t = 0;
      // 1º aparece a miniatura (1400 px, já carregada no card); a versão grande entra por cima quando chegar.
      const lista = [it.t, it.s].filter((u, k, a) => u && a.indexOf(u) === k);
      let pos = 0;
      n.onerror = () => {
        if (itens[ci] !== it) return;
        if (pos < lista.length - 1) { pos++; n.src = lista[pos]; return; }                 // tenta a outra versão
        if (it._t < 3) { it._t++; pos = 0; setTimeout(() => { if (itens[ci] === it) n.src = lista[0] + '?r=' + Date.now(); }, 700 * it._t); return; }
        n.onerror = null;
        const url = lista[0];
        lbm.innerHTML = '<p class="erro">Não consegui carregar esta imagem.<br><small id="lbdiag">verificando…</small><br><button type="button" id="lbre">Tentar de novo</button></p>';
        $('#lbre').onclick = mostrar;
        fetch(url + '?d=' + Date.now()).then(r => { $('#lbdiag') && ($('#lbdiag').textContent = 'O servidor respondeu ' + r.status + ' para ' + url); })
          .catch(e => { $('#lbdiag') && ($('#lbdiag').textContent = 'Sem resposta do servidor para ' + url + ' (' + e.message + ')'); });
      };
      n.src = lista[0];
      if (lista.length > 1) {
        const big = new Image();
        big.onload = () => { if (itens[ci] === it && lbm.contains(n)) n.src = it.s; };
        big.src = it.s;
      }
    }
    lbm.appendChild(n);
    $('#lbc').textContent = String(ci + 1).padStart(2, '0') + ' / ' + String(itens.length).padStart(2, '0');
    const nx = itens[(ci + 1) % itens.length]; if (nx && !nx.v) new Image().src = nx.t || nx.s;
  }
  function abrir(i, k) {
    cp = P[i]; if (!cp) return;
    itens = (cp.imgs || []).map(x => ({ s: x.s, t: x.t })).concat((cp.videos || []).map(v => ({ v })));
    if (!itens.length) return;
    ci = Math.min(k || 0, itens.length - 1);
    $('#lbh').textContent = cp.titulo;
    $('#lbs').textContent = [cp.sub || cp.cat, cp.local, cp.ano].filter(Boolean).join(' · ');
    $('#lbd').textContent = cp.desc || '';
    lb.classList.toggle('um', itens.length < 2);
    lb.classList.add('open'); lb.setAttribute('aria-hidden', 'false');
    document.documentElement.classList.add('lock'); WI.lbOpen = true;
    tocando = !reduz; $('#lbpl').textContent = tocando ? 'Pausar' : 'Reproduzir';
    mostrar(); cursor(null); agendar();
  }
  /* a galeria passa as imagens sozinha (vídeos esperam a pessoa avançar) */
  let tocando = true, timer = null;
  function agendar() {
    clearTimeout(timer);
    if (!tocando || !lb.classList.contains('open') || itens.length < 2 || (itens[ci] && itens[ci].v)) return;
    timer = setTimeout(() => { passo(1); }, 4200);
  }
  $('#lbpl').onclick = () => { tocando = !tocando; $('#lbpl').textContent = tocando ? 'Pausar' : 'Reproduzir'; agendar(); };
  function fechar() {
    clearTimeout(timer);
    lb.classList.remove('open'); lb.setAttribute('aria-hidden', 'true'); lbm.innerHTML = '';
    document.documentElement.classList.remove('lock'); WI.lbOpen = false;
  }
  const passo = d => { if (itens.length > 1) { ci = (ci + d + itens.length) % itens.length; mostrar(); agendar(); } };
  $('#lbx').onclick = fechar; $('#lbp').onclick = () => passo(-1); $('#lbn').onclick = () => passo(1);
  lb.addEventListener('click', e => { if (e.target === lb || e.target === lbm) fechar(); });
  addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') fechar(); else if (e.key === 'ArrowRight') passo(1); else if (e.key === 'ArrowLeft') passo(-1);
  });
  let tx = null;
  lb.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; if (Math.abs(dx) > 50) passo(dx < 0 ? 1 : -1); tx = null; }, { passive: true });
  WI.abrir = abrir;

  /* ---------- cursor ---------- */
  const cd = $('#cd'), cr = $('#cr'), cl = $('#cl');
  let x = innerWidth / 2, y = innerHeight / 2, rx = x, ry = y, from3d = false;
  function cursor(label, origem) {
    const big = label != null;
    cr.classList.toggle('big', big);
    if (big) cl.textContent = label;
    from3d = origem === 'cena' && big;
  }
  WI.cursor = cursor;
  addEventListener('pointermove', e => {
    x = e.clientX; y = e.clientY;
    const over = e.target.closest && e.target.closest('.t');
    if (over) cursor('Ver'); else if (!WI.hit3d) cursor(null);
  }, { passive: true });
  (function loop() { rx += (x - rx) * 0.2; ry += (y - ry) * 0.2; cd.style.transform = `translate(${x}px,${y}px)`; cr.style.transform = `translate(${rx}px,${ry}px)`; requestAnimationFrame(loop); })();

  /* ---------- revelar ao rolar ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12 });
  document.querySelectorAll('.rv').forEach(n => io.observe(n));
})();
