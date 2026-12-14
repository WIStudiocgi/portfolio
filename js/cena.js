/* Cena 3D: logo em triângulos + percurso por "paredes-porta" dos projetos (Three.js r128) */
(function () {
  const $ = s => document.querySelector(s);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const sm = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };   // a>b também funciona
  const BG = 0x0b1a0a, GOLD = 0xffcc00;

  const WI = window.WI = window.WI || {};
  if (typeof THREE === 'undefined') { console.warn('Three.js não carregou (sem internet?). O site funciona sem a cena 3D.'); document.documentElement.classList.add('no3d'); return; }

  const cv = $('#gl'), sp = $('#sp');
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true });
  R.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  R.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.FogExp2(BG, 0.03);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
  const isPort = () => innerWidth < innerHeight;

  /* ---------- projetos do percurso ---------- */
  const todos = window.PROJETOS || [];
  const path = [];
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const ordem = ((window.SITE && window.SITE.ordemPercurso) || []).map(norm);
  const pos = p => { const k = ordem.findIndex(o => o && norm(p.titulo).indexOf(o) === 0); return k < 0 ? 999 : k; };
  todos.map((p, i) => ({ p, i })).filter(x => x.p.destaque && x.p.capa)
    .sort((a, b) => pos(a.p) - pos(b.p) || a.i - b.i)          // ordem da lista; o resto segue a ordem das pastas
    .slice(0, 12).forEach(x => path.push(x));
  const N = path.length, GAP = 18, Z0 = 12;
  let REST = 8;                                  // distância em que a câmera "para" diante de cada parede
  let wp = [9, -6];                              // waypoints da câmera (z)

  /* ---------- triângulos (shader) ---------- */
  const U = { uT: { value: 0 }, uD: { value: 0 }, uF: { value: 0 }, uM: { value: new THREE.Vector2(99, 99) } };
  function triMat(u, fill, edge, edgeMix, alpha) {
    return new THREE.ShaderMaterial({
      uniforms: Object.assign({ uFill: { value: fill }, uE: { value: edge }, uEM: { value: edgeMix }, uA: { value: alpha }, uEC: { value: new THREE.Color(GOLD) } }, u),
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `uniform float uT,uD;uniform vec2 uM;
        attribute vec3 aC;attribute vec3 aR;attribute vec2 aK;attribute float aS;attribute vec3 aB;
        varying vec3 vC;varying vec3 vB;varying float vF;
        mat3 rot(vec3 a,float g){a=normalize(a);float s=sin(g),c=cos(g),t=1.-c;
          return mat3(t*a.x*a.x+c,t*a.x*a.y+s*a.z,t*a.x*a.z-s*a.y,
                      t*a.x*a.y-s*a.z,t*a.y*a.y+c,t*a.y*a.z+s*a.x,
                      t*a.x*a.z+s*a.y,t*a.y*a.z-s*a.x,t*a.z*a.z+c);}
        void main(){
          vec3 c=position;
          vec2 dd=c.xy-uM;float l=length(dd);float f=smoothstep(1.3,0.,l);
          c.xy+=normalize(dd+vec2(1e-4))*f*.8;c.z+=f*(aR.z-.2)*1.4;
          float spin=.4*sin(uT*(.4+aR.x*.9)+aR.y*6.28)+f*3.+uD*7.*(aR.x+.3);
          float k=uD*uD;c+=(aR-.5)*vec3(18.,11.,38.)*k;
          float a0=aR.y*6.2832;vec3 o=vec3(mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*(aK*aS),0.);
          o=rot(vec3(aR.z-.5,aR.x-.5,aR.y-.5)+vec3(.001),spin)*o;
          vec4 mv=modelViewMatrix*vec4(c+o,1.);gl_Position=projectionMatrix*mv;
          vC=aC*(.62+.38*abs(cos(spin*1.3+aR.x*3.)));vB=aB;
          vF=smoothstep(80.,12.,-mv.z)*smoothstep(0.,1.5,-mv.z);}`,
      fragmentShader: `uniform float uFill,uE,uEM,uA,uF;uniform vec3 uEC;varying vec3 vC;varying vec3 vB;varying float vF;
        void main(){float e=min(min(vB.x,vB.y),vB.z);float ol=1.-smoothstep(0.,.08,e);
          vec3 col=mix(vC,uEC,ol*uEM);float a=(uFill+ol*uE)*uA*(1.-uF)*vF;if(a<.003)discard;gl_FragColor=vec4(col,a);}`
    });
  }
  function buildTris(items) {
    const n = items.length, pos = new Float32Array(n * 9), col = new Float32Array(n * 9), rnd = new Float32Array(n * 9), kk = new Float32Array(n * 6), ss = new Float32Array(n * 3), bb = new Float32Array(n * 9);
    const K = [[0, 1], [-0.866, -0.5], [0.866, -0.5]];
    items.forEach((t, i) => {
      for (let v = 0; v < 3; v++) {
        const j = i * 3 + v;
        pos.set([t.x, t.y, t.z], j * 3); col.set(t.c, j * 3); rnd.set(t.r, j * 3); kk.set(K[v], j * 2); ss[j] = t.s; bb[j * 3 + v] = 1;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aC', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aR', new THREE.BufferAttribute(rnd, 3));
    g.setAttribute('aK', new THREE.BufferAttribute(kk, 2));
    g.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
    g.setAttribute('aB', new THREE.BufferAttribute(bb, 3));
    return g;
  }
  const hex = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const rv = () => [Math.random(), Math.random(), Math.random()];

  /* ---------- triângulos de fundo (decoração tecnológica) ---------- */
  {
    const items = [], depth = 13 + Math.max(0, N - 1) * GAP + 110;     // vai além da última parede: a abertura do Acervo continua voando entre triângulos
    const pal = [hex(0x798668), hex(0x798668), hex(0xe6e7e8), hex(GOLD)];
    for (let i = 0; i < 200; i++) {
      const side = Math.random() < 0.5 ? -1 : 1;
      items.push({
        x: side * (5.5 + Math.random() * 14), y: (Math.random() - 0.5) * 16, z: 20 - Math.random() * depth,
        s: 0.35 + Math.pow(Math.random(), 2.2) * 2.2, r: rv(), c: pal[Math.floor(Math.random() * pal.length)]
      });
    }
    // poeira de triângulos pequenos
    for (let i = 0; i < 620; i++) {
      items.push({ x: (Math.random() - 0.5) * 60, y: (Math.random() - 0.5) * 34, z: 20 - Math.random() * depth, s: 0.04 + Math.random() * 0.09, r: rv(), c: Math.random() < 0.1 ? hex(GOLD) : hex(0xe6e7e8) });
    }
    const U2 = { uT: U.uT, uD: { value: 0 }, uF: { value: 0 }, uM: { value: new THREE.Vector2(99, 99) } };
    const m = triMat(U2, 0.05, 0.65, 0.0, 1.0);
    const mesh = new THREE.Mesh(buildTris(items), m);
    mesh.frustumCulled = false; scene.add(mesh);
  }

  /* ---------- logo em triângulos ---------- */
  const logoGrp = new THREE.Group(); scene.add(logoGrp);
  let logoMesh = null;
  const glowTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,204,0,.5)'); g.addColorStop(.4, 'rgba(121,134,104,.2)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c);
  })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.45 }));
  glow.scale.set(9, 9, 1); glow.position.set(0, 0, -0.6); logoGrp.add(glow);

  const lg = new Image();
  lg.onload = () => {
    const S = 520, aspect = lg.height / lg.width, H = Math.round(S * aspect), STEP = 5;
    const c = document.createElement('canvas'); c.width = S; c.height = H;
    const x = c.getContext('2d'); x.drawImage(lg, 0, 0, S, H);
    const d = x.getImageData(0, 0, S, H).data, W = 4.4, sp0 = W / S * STEP, items = [];
    const brancos = [hex(0xfefefe), hex(0xfefefe), hex(0xfefefe), hex(0xe6e7e8), hex(0xe6e7e8), hex(0x798668)];
    let row = 0;
    for (let py = 0; py < H; py += STEP * 0.866, row++) {
      for (let px = (row % 2 ? STEP / 2 : 0); px < S; px += STEP) {
        const o = (Math.round(py) * S + Math.round(px)) * 4;
        if (d[o + 3] < 120) continue;
        const yellow = d[o] > 200 && d[o + 1] > 140 && d[o + 2] < 110;
        items.push({
          x: (px / S - 0.5) * W + (Math.random() - 0.5) * sp0 * 0.25, y: -(py / H - 0.5) * W * aspect + (Math.random() - 0.5) * sp0 * 0.25, z: (Math.random() - 0.5) * 0.1,
          s: sp0 * (0.6 + Math.random() * 0.35), r: rv(), c: yellow ? hex(GOLD) : brancos[Math.floor(Math.random() * brancos.length)]
        });
      }
    }
    logoMesh = new THREE.Mesh(buildTris(items), triMat(U, 0.96, 0, 0.55, 1.0));
    logoMesh.frustumCulled = false;
    logoGrp.add(logoMesh);
    document.documentElement.classList.add('logo-ok');
  };
  lg.src = 'assets/logo.png';

  /* ---------- paredes-porta ---------- */
  const loader = new THREE.TextureLoader();
  const walls = [], hitMeshes = [];
  const lightTex = (() => {                       // faixa de luz com bordas que somem
    const c = document.createElement('canvas'); c.width = 128; c.height = 4; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 128, 0);
    g.addColorStop(0, 'rgba(255,204,0,0)'); g.addColorStop(.5, 'rgba(255,214,90,1)'); g.addColorStop(1, 'rgba(255,204,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 4); return new THREE.CanvasTexture(c);
  })();
  const OV = 0.03;                                // sobreposição entre as duas metades da porta
  /* brilho suave que contorna a imagem, com a mesma largura nos 4 lados (qualquer proporção de imagem) */
  function haloTexture(W, H, mg) {
    const pw = W + 2 * mg, ph = H + 2 * mg, cw = 512, ch = Math.max(64, Math.round(512 * ph / pw));
    const c = document.createElement('canvas'); c.width = cw; c.height = ch; const x = c.getContext('2d');
    const mx = mg / pw * cw, my = mg / ph * ch;
    x.shadowColor = '#fff'; x.shadowBlur = Math.min(mx, my) * 0.9;
    x.fillStyle = '#fff'; x.fillRect(mx, my, cw - 2 * mx, ch - 2 * my);
    return new THREE.CanvasTexture(c);
  }
  const MG1 = 0.55, MG2 = 1.5;                    // largura do brilho (unidades 3D): interno e externo
  function buildCantos(w) {                       // cantoneiras amarelas nos 4 cantos (2 em cada metade da porta)
    const m = 0.14, a = Math.max(0.35, Math.min(w.W, w.Hh) * 0.09), hx = w.W / 4, hy = w.Hh / 2, t = 0.15;
    [[w.brL, -1], [w.brR, 1]].forEach(([grp, s]) => {
      while (grp.children.length) { const c = grp.children.pop(); c.geometry.dispose(); }
      const cx = s * (hx + m), pts = [];
      [1, -1].forEach(sy => { const cy = sy * (hy + m); pts.push(cx, cy, 0, cx - s * a, cy, 0, cx, cy, 0, cx, cy - sy * a, 0); });
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      grp.add(new THREE.LineSegments(lg, w.brMat));
      const sy = -s;                                // triângulo pequeno em 2 cantos (canto superior esq. e inferior dir.)
      const cy = sy * (hy + m), tg = new THREE.BufferGeometry();
      tg.setAttribute('position', new THREE.Float32BufferAttribute([cx, cy, 0, cx + s * t, cy, 0, cx, cy + sy * t, 0], 3));
      grp.add(new THREE.Mesh(tg, w.triMat));
    });
  }
  path.forEach((it, k) => {
    const g = new THREE.Group();
    const mk = () => new THREE.MeshBasicMaterial({ color: 0x1a2a18, fog: true, side: THREE.DoubleSide });   // opaco: sem transparência, para não aparecer linha onde as metades se encontram
    const mL = mk(), mR = mk();
    const L = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mL), Rr = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mR);
    const glowM = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: lightTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    glowM.position.z = -0.08;
    const mkHalo = cor => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: cor, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.z = -0.12; return m; };
    const halo = mkHalo(GOLD), halo2 = mkHalo(0x798668); halo2.position.z = -0.14;
    const brMat = new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0, fog: false });
    const triMat2 = new THREE.MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide });
    const brL = new THREE.Group(), brR = new THREE.Group();
    g.add(halo2, halo, glowM, L, Rr, brL, brR); scene.add(g);
    const w = { k, g, L, R: Rr, glow: glowM, halo, halo2, brL, brR, brMat, triMat: triMat2, ar: it.p.ar || 1.7778, W: 8, Hh: 4.5, z: 0, open: 0, idx: it.i };
    L.userData.wall = Rr.userData.wall = w;
    walls.push(w); hitMeshes.push(L, Rr);
    loader.load(it.p.capa, tex => {
      tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 4;
      const t2 = tex.clone(); t2.needsUpdate = true;
      tex.repeat.set(0.5, 1); tex.offset.set(0, 0); t2.repeat.set(0.5, 1); t2.offset.set(0.5, 0);
      mL.map = tex; mR.map = t2; w.loaded = true; mL.needsUpdate = mR.needsUpdate = true;
    });
  });

  function layout() {
    const port = isPort();
    REST = port ? 6.5 : 8;
    const visH = 2 * REST * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), visW = visH * cam.aspect;
    walls.forEach(w => {
      const maxW = visW * (port ? 0.94 : 0.86), maxH = visH * (port ? 0.58 : 0.7);
      w.W = Math.min(maxW, maxH * w.ar); w.Hh = w.W / w.ar;
      w.z = -(Z0 + w.k * GAP);
      w.g.position.set(0, 0, w.z);
      w.L.scale.set(w.W / 2 + OV, w.Hh, 1); w.R.scale.set(w.W / 2 + OV, w.Hh, 1);   // pequena sobreposição: sem fresta no meio
      w.glow.scale.set(w.W / 2, w.Hh, 1);
      [[w.halo, MG1], [w.halo2, MG2]].forEach(([h, mg]) => {
        if (h.material.map) h.material.map.dispose();
        h.material.map = haloTexture(w.W, w.Hh, mg); h.material.needsUpdate = true;
        h.scale.set(w.W + 2 * mg, w.Hh + 2 * mg, 1);
      });
      buildCantos(w);
    });
    const rests = walls.map(w => w.z + REST);
    wp = [9].concat(rests, [(walls.length ? walls[walls.length - 1].z : -Z0) - 6]);
    logoGrp.position.set(0, port ? 0.9 : 0.55, 0);
    const vW0 = 2 * 9 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * cam.aspect;
    logoGrp.scale.setScalar(port ? Math.min(1, 0.78 * vW0 / 4.4) : 1);
  }

  function resize() {
    R.setSize(innerWidth, innerHeight, false);
    cam.aspect = innerWidth / innerHeight; cam.fov = isPort() ? 62 : 50; cam.updateProjectionMatrix();
    sp.style.height = Math.round(innerHeight * (1.5 + N * 1.35)) + 'px';
    layout();
  }
  addEventListener('resize', resize); resize();

  function camZat(p) {
    const segs = wp.length - 1, s = clamp(p) * segs, k = Math.min(segs - 1, Math.floor(s));
    let f = s - k; f = f * f * (3 - 2 * f);
    return wp[k] + (wp[k + 1] - wp[k]) * f;
  }

  /* ---------- ponteiro ---------- */
  const mouse = new THREE.Vector2(), ms = new THREE.Vector2();
  const ray = new THREE.Raycaster();
  const overUI = e => !!(e.target && e.target.closest && e.target.closest('a,button,section,footer,#lb,header'));
  let camZnow = 9;
  function pick(e) {
    if (!N || WI.lbOpen || scrollY > sp.offsetHeight - innerHeight * 0.3) return null;
    mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(mouse, cam);
    const h = ray.intersectObjects(hitMeshes)[0];
    if (!h) return null;
    const w = h.object.userData.wall, dz = camZnow - w.z;
    return w.open < 0.35 && dz > 2 && dz < 16 ? w : null;
  }
  addEventListener('pointermove', e => {
    mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    if (WI.cursor) { const hit = !overUI(e) && pick(e); WI.hit3d = !!hit; WI.cursor(hit ? 'Abrir' : null, 'cena'); }
  }, { passive: true });
  addEventListener('click', e => {
    if (overUI(e)) return;
    const w = pick(e);
    if (w && WI.abrir) WI.abrir(w.idx, 0);
  });

  /* ---------- HUD ---------- */
  const hud = $('#hud'), hn = $('#hn'), ht = $('#ht'), hc = $('#hc'), hero = $('#hero'), cue = $('#cue');
  let hudI = -1;

  /* ---------- loop ---------- */
  let cur = 0, snapAte = 0;
  // clique no menu (Acervo / Sobre / Contato / logo): a câmera vai direto ao destino, sem atravessar os projetos
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (a) snapAte = performance.now() + 700; }, true);
  const intro = $('#acervo-intro'), aiT = $('#aiTitle'), aiE = $('#aiEyebrow');
  function frame(t) {
    requestAnimationFrame(frame);
    if (document.hidden || WI.lbOpen) return;
    const sy = scrollY, spH = sp.offsetHeight, introH = intro ? intro.offsetHeight : 0;
    const fimPercurso = sy > spH - innerHeight * 0.55;
    if (fimPercurso) hud.style.opacity = 0;
    if (sy > spH + introH + innerHeight * 0.25) { hero.style.opacity = 0; cue.style.opacity = 0; return; }   // seções cobrem a cena: não gasta GPU
    // abertura do Acervo: a câmera segue voando entre os triângulos e a palavra "Acervo" cresce (zoom) até chegar
    const a0 = spH - innerHeight * 0.8, a1 = spH + introH - innerHeight;
    const q = introH ? clamp((sy - a0) / Math.max(1, a1 - a0)) : 0;
    if (aiT) {
      aiT.style.opacity = String(sm(0.02, 0.3, q));
      aiT.style.transform = 'scale(' + (0.25 + 0.75 * sm(0, 1, q)).toFixed(4) + ')';
      aiE.style.opacity = String(sm(0.45, 0.8, q));
      aiE.style.transform = 'translateY(' + ((1 - sm(0.45, 0.8, q)) * 14).toFixed(1) + 'px)';
    }
    const tgt = clamp(sy / Math.max(1, spH - innerHeight));
    if (performance.now() < snapAte) cur = tgt; else cur += (tgt - cur) * 0.07;
    ms.lerp(mouse, 0.06);

    const segs = wp.length - 1, s0 = cur * segs;
    const camZ = camZnow = camZat(cur);
    const camZv = camZ - q * 28;                         // na abertura do Acervo a câmera continua para a frente
    cam.position.set(ms.x * 0.35, ms.y * 0.2, camZv);
    cam.lookAt(Math.sin(camZv * 0.05) * 0.25, 0, camZv - 6);

    U.uT.value = t / 1000;
    const dd = sm(0, 0.5, s0);
    U.uD.value = dd; U.uF.value = sm(0.4, 0.95, dd);
    if (logoMesh) logoMesh.visible = dd < 0.995;
    glow.material.opacity = 0.45 * (1 - sm(0.1, 0.8, dd));
    const dist = Math.max(0.5, camZ), th = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)), sc = logoGrp.scale.x || 1;
    U.uM.value.set((ms.x * th * cam.aspect * dist - logoGrp.position.x) / sc, (ms.y * th * dist - logoGrp.position.y) / sc);

    hero.style.opacity = String(1 - sm(0, 0.12, s0));
    cue.style.opacity = String(1 - sm(0, 0.1, s0));

    // portas: cada parede se abre em duas metades (uma vai p/ a esquerda, outra p/ a direita)
    walls.forEach(w => {
      const dz = camZ - w.z;                              // >0: parede à frente
      const open = sm(REST * 0.5, 0.6, dz);                 // fechada (sem fresta) até a câmera chegar bem perto; abre ao atravessar
      w.open = open;
      // começa só deslizando (as duas metades continuam no mesmo plano, sem degrau); só inclina quando o vão já está largo
      const slide = open * (w.W / 2 + 2.4), ang = sm(0.3, 1.0, open) * 0.95;
      w.L.position.x = -w.W / 4 + OV / 2 - slide; w.R.position.x = w.W / 4 - OV / 2 + slide;
      w.R.position.z = 0.003;
      w.L.rotation.y = ang; w.R.rotation.y = -ang;
      w.glow.material.opacity = 0.3 * open * (1 - sm(1.2, -2, dz));
      w.glow.scale.x = 0.3 + open * 3.2;                   // luz suave que escapa pelo vão da porta
      // a 1ª parede surge só depois da logo se desfazer; as demais só aparecem quando a anterior está sendo atravessada
      const fade = (w.k === 0 ? sm(0.2, 0.7, s0) : 1) * sm(REST + GAP + 10, REST + GAP - 2, dz);
      // a imagem "aparece" escurecendo/clareando (não por transparência)
      if (w.loaded) { w.L.material.color.setScalar(fade); w.R.material.color.setScalar(fade); }
      else { w.L.material.color.setRGB(.1 * fade, .16 * fade, .09 * fade); w.R.material.color.copy(w.L.material.color); }
      // brilho + cantoneiras: "acendem" quando a parede para diante de você e acompanham a porta ao abrir
      const lit = sm(REST + 3, REST + 0.5, dz) * (1 - sm(REST - 0.8, REST - 3, dz));   // apaga logo que a porta começa a abrir
      w.halo.material.opacity = 0.42 * lit * fade;
      w.halo2.material.opacity = 0.16 * lit * fade;
      const br = (0.3 + 0.7 * lit) * fade * (1 - open * 0.5);
      w.brMat.opacity = br; w.triMat.opacity = br;
      w.brL.position.set(w.L.position.x, 0, 0.01); w.brL.rotation.y = w.L.rotation.y;
      w.brR.position.set(w.R.position.x, 0, 0.012); w.brR.rotation.y = w.R.rotation.y;
      w.g.visible = dz > -5 && dz < 70 && fade > 0.003;
    });

    // HUD: aparece quando a câmera está "parada" diante de uma parede
    if (N) {
      let best = 0, bd = 1e9;
      for (let i = 0; i < N; i++) { const d = Math.abs(camZ - (walls[i].z + REST)); if (d < bd) { bd = d; best = i; } }
      const on = bd < 2.2 && !fimPercurso;
      hud.style.opacity = on ? 1 : 0;
      if (on && best !== hudI) {
        hudI = best; const p = path[best].p;
        hn.textContent = String(best + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0');
        ht.textContent = p.titulo; hc.textContent = p.cat + ' · clique para abrir';
      }
      if (on) {                                          // legenda logo abaixo da borda da imagem
        const v = new THREE.Vector3(0, -walls[best].Hh / 2, walls[best].z).project(cam);
        hud.style.top = Math.min((1 - v.y) / 2 * innerHeight + 18, innerHeight - 105) + 'px';
      }
    }
    R.render(scene, cam);
  }
  WI.dbg = { walls, cam, scene };
  requestAnimationFrame(frame);
})();
