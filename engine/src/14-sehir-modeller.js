/* ---------- 3D mekânlar: low-poly model kitaplığı ----------
   Her model ne olduğu anlaşılacak kadar parçadan kurulur (araba: gövde, kaput, camlı kabin, teker, far; konteyner: oluklu sac, kapı kolları…).
   Parçalar bir "yapıcı" (W.yap) üstünden konur: sabit modeller mekânın birleştirilmiş geometrisine, hareketliler kendi grubuna girer.
   Renkler W.cm ile verilir: doğal renk (mekanrenk açıkken), kapalıyken temanın tek renk tonu. Birimler metre gibi; modelin önü -z. */
function sehModeller(T3, W){
  const at = W.at, PI = Math.PI, R = () => W.R();
  const cyl = (rt, rb, h, n, ax) => { const g = new T3.CylinderGeometry(rt, rb, h, n || 6); if (ax === 'x') g.rotateZ(PI / 2); else if (ax === 'z') g.rotateX(PI / 2); return g; };
  // iki yüzlü üçgenler (bayrak, yelken, şemsiye dilimi, çadır yüzü): [p, q, t] listesi
  const ucgen = L => { const P = []; for (const t of L){ P.push(...t[0], ...t[1], ...t[2], ...t[0], ...t[2], ...t[1]); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).fill(.004), 2)); return g; };
  const cache = {};
  // renkli süs malzemesi (yazı taşımaz): açıklığı da doğal renge yaklaşır
  W.cm = (hex, kl, o) => cache[hex + (kl || '')] || (cache[hex + (kl || '')] = W.renk(W.mat(.22, .36, W.lp(o)), hex, .92, kl == null ? .35 : kl));
  const koyu = () => W.cm('#2f3640', .2), cam = () => W.cm('#2b4257', .2, {roughness: .3}), isik = () => W.cm('#ffe9a8', .95), gri = () => W.cm('#8b929b'), ak = () => W.cm('#eef0f2', .8), tahta = () => W.cm('#9a6a42'), kir = () => W.cm('#d0443c'), sari = () => W.cm('#e3b23c'), yesil = () => W.cm('#4f9a4a');
  W.yap = (x, y, z, ry) => {
    const grp = x && x.isObject3D ? x : null, base = grp ? null : at(x || 0, y || 0, z || 0, ry || 0), L = new Map();
    const B = {
      g(m, gm, lx, ly, lz, lr){ const mt = at(lx || 0, ly || 0, lz || 0, lr || 0); if (grp){ if (!L.has(m)) L.set(m, []); L.get(m).push([gm, mt]); } else W.putM(m, gm, base.clone().multiply(mt)); return B; },
      b(m, w, h, d, lx, ly, lz, lr, r){ return B.g(m, W.bx(w, h, d, r == null ? Math.min(.08, Math.min(w, h, d) * .15) : r), lx, ly, lz, lr); },
      c(m, rt, rb, h, n, lx, ly, lz, ax){ return B.g(m, cyl(rt, rb, h, n, ax), lx, ly, lz); },
      end(cast){ for (const [m, parts] of L) W.mesh(m, parts, grp, cast !== false); return grp; }
    };
    return B;
  };
  const M = W.M = {cyl, ucgen, koyu, cam, isik, gri, ak, tahta, kir, sari, yesil};

  /* ---- taşıtlar ---- */
  M.teker = (B, r, w, x, y, z) => { B.g(koyu(), W.teker(r, w), x, y, z); B.g(gri(), W.teker(r * .5, w + .04), x, y, z); };
  // otomobil: m gövde rengi
  M.oto = (B, m) => {
    B.b(m, 1.9, .55, 4.3, 0, .62, 0, 0, .12).g(m, W.kama(1.84, .26, 1.25, .86, -1), 0, 1, -1.5).b(m, 1.84, .26, .95, 0, 1, 1.66, 0, .06);
    B.g(cam(), W.yamuk(1.74, .58, 2.2, .8, .62), 0, 1.3, .15).b(m, 1.34, .07, 1.3, 0, 1.61, .15, 0, .02);
    for (const x of [-.95, .95]) for (const z of [-1.38, 1.4]) M.teker(B, .36, .28, x, .36, z);
    for (const x of [-.62, .62]){ B.b(isik(), .36, .16, .06, x, .72, -2.16, 0, 0); B.b(kir(), .36, .14, .06, x, .74, 2.16, 0, 0); }
    for (const z of [-2.14, 2.14]) B.b(koyu(), 1.94, .18, .14, 0, .42, z, 0, .04);
    return B;
  };
  // minibüs / panelvan
  M.van = (B, m) => {
    B.b(m, 2, 1.9, 4.4, 0, 1.5, 1, 0, .12).b(m, 2, .95, 1.9, 0, 1.03, -2.1, 0, .1).g(cam(), W.yamuk(1.9, .9, 1.6, .92, .7), 0, 1.95, -2);
    for (const x of [-.98, .98]){ for (const z of [-2.2, 2.1]) M.teker(B, .44, .32, x, .44, z); B.b(cam(), .06, .6, 1.6, x * 1.03, 1.95, .2, 0, 0); }
    for (const x of [-.66, .66]){ B.b(isik(), .36, .18, .06, x, .95, -3.06, 0, 0); B.b(kir(), .22, .5, .06, x * 1.2, 1.5, 3.22, 0, 0); }
    B.b(koyu(), 2.04, .2, .14, 0, .5, -3.05, 0, .04).b(koyu(), 2.04, .2, .14, 0, .5, 3.2, 0, .04);
    return B;
  };
  // otobüsün ayrıntıları (gövdesi ve yazı bandı mekânda kurulur): tekerler, ön cam, çatı, kapılar, farlar, güzergâh kutusu, aynalar
  M.otobusEk = B => {
    for (const z of [-3.4, 3.4]) for (const x of [-1.2, 1.2]) M.teker(B, .55, .4, x, .55, z);
    B.b(cam(), 2.2, 1.5, .12, 0, 2.5, -5.5, 0, 0).g(ak(), W.yamuk(2.3, .3, 10.6, .8, .96), 0, 3.55, 0).b(koyu(), 1.6, .4, .1, 0, 3.2, -5.53, 0, 0);
    for (const z of [-3.9, 1.6]) for (const dz of [-.5, .5]) B.b(cam(), .06, 2.1, .9, 1.27, 1.6, z + dz, 0, 0);
    for (const x of [-.8, .8]){ B.b(isik(), .4, .2, .06, x, .9, -5.53, 0, 0); B.b(kir(), .3, .3, .06, x, 1, 5.53, 0, 0); B.b(koyu(), .1, .5, .3, x * 1.75, 2.7, -5.2); }
    B.b(koyu(), 2.56, .3, .2, 0, .55, -5.5, 0, .05).b(koyu(), 2.56, .3, .2, 0, .55, 5.5, 0, .05);
    return B;
  };
  // tırın çekicisi ve dorsenin altı (dorse kasası yazı yüzeyi olduğu için mekânda kurulur). m: kabin rengi
  M.tirEk = (B, m) => {
    B.b(m, 2.5, 1.6, 2.7, 0, 1.5, -6.2, 0, .12).g(m, W.kama(2.5, 1.5, 2.7, .9, -1, 0), 0, 3.05, -6.2).g(m, W.yamuk(2.4, .6, 2.4, .85, .6), 0, 4.1, -6);
    B.b(cam(), 2.3, .95, .1, 0, 3.05, -7.56, 0, 0).b(koyu(), 2.2, .7, .12, 0, 1.5, -7.56, 0, 0).b(koyu(), 2.6, .4, .3, 0, .6, -7.5, 0, .06);
    for (const x of [-.9, .9]){ B.b(isik(), .4, .22, .06, x, .95, -7.6, 0, 0); B.c(gri(), .1, .1, 2.6, 6, x * 1.36, 3.4, -4.7); B.c(gri(), .34, .34, 1.3, 8, x * 1.2, .9, -3.6, 'z'); B.b(koyu(), .1, .5, .3, x * 1.55, 3.2, -7.3); }
    for (const z of [-6.2, 3.6, 5.2, 6.8]) for (const x of [-1.2, 1.2]) M.teker(B, .52, .42, x, .52, z);
    B.b(koyu(), 2.5, .4, 14.6, 0, .72, 1.2, 0, .05).b(koyu(), .12, .9, .12, -.9, .45, -2.6).b(koyu(), .12, .9, .12, .9, .45, -2.6);
    for (const x of [-1.31, 1.31]) B.b(gri(), .05, .5, 6, x, .75, 0, 0, 0);
    for (const x of [-.8, .8]) B.b(kir(), .5, .2, .06, x, 1.2, 8.53, 0, 0);
    B.b(koyu(), .06, 3.3, .04, 0, 2.65, 8.52, 0, 0);
    return B;
  };
  // pervaneli küçük uçak (burnu +z): m gövde rengi
  M.ucak = (B, m) => {
    B.g(m, cyl(.75, .42, 7.4, 7, 'z'), 0, .4, 22.3).g(m, new T3.ConeGeometry(.75, 1.5, 7).rotateX(PI / 2), 0, .4, 26.75).g(cam(), W.yamuk(.9, .5, 1.8, .7, .6), 0, 1.1, 24.3);
    for (const s of [-1, 1]){ B.g(ak(), W.kama(1.7, .2, 5.2, .5, 1).rotateY(s * PI / 2), s * 3, 1.3, 24); B.b(gri(), .07, 1, .07, s * 1.6, .85, 24, 0, 0); B.g(ak(), W.kama(1, .14, 1.9, .5, 1).rotateY(s * PI / 2), s * 1.1, .7, 19.4); M.teker(B, .26, .16, s * .8, -.7, 24.4); B.b(gri(), .07, .8, .07, s * .8, -.3, 24.4, 0, 0); }
    B.b(m, .16, 1.6, 1.1, 0, 1.5, 19.3, 0, .04).b(koyu(), 2.6, .16, .06, 0, .4, 27.5, 0, 0).b(koyu(), .16, 2.6, .06, 0, .4, 27.5, 0, 0).c(gri(), .14, .22, .3, 6, 0, .4, 27.5, 'z');
    return B;
  };

  /* ---- liman ---- */
  M.konteynerDoku = () => dnTex(T3, q => { q.fillStyle = '#d6d6d6'; q.fillRect(0, 0, 256, 256); q.fillStyle = '#b3b3b3'; for (let k = 0; k < 4; k++) q.fillRect(k * 64 + 8, 14, 18, 228); q.fillStyle = '#a6a6a6'; q.fillRect(0, 0, 256, 10); q.fillRect(0, 246, 256, 10); });
  // konteyner: oluklu sac (dokulu), köşe dikmeleri, kapı kolları. m: dokulu renk malzemesi
  M.konteyner = (B, m, x, y, z, kapi) => {
    B.g(m, sehBox(T3, 2.44, 2.6, 12, 2.6, 0), x, y, z);
    if (kapi) for (const dx of [-.7, -.25, .25, .7]) B.b(koyu(), .05, 2.3, .05, x + dx, y, z + 6.03, 0, 0);
    return B;
  };
  // rıhtım vinci (STS): bacaklar x = -6 ve 18'de, kiriş y = 30.8'de x = -9…49; zc: vincin z'si
  M.vinc = (B, m) => {
    for (const x of [-6, 18]){
      for (const dz of [-5, 5]){ B.b(m, 1.1, 30, 1.1, x, 15, dz, 0, 0).b(koyu(), 1.8, .9, 2.6, x, .45, dz, 0, .1); for (const k of [-.8, .8]) B.c(koyu(), .42, .42, .5, 8, x, .42, dz + k, 'x'); }
      B.b(m, 1, 1, 11, x, 22, 0, 0, 0).b(m, 1, 1, 11, x, 8, 0, 0, 0);
      for (const s of [-1, 1]){ const g = W.bx(.4, 15.2, .4, 0); g.rotateX(s * .72); B.g(m, g, x, 15, 0); }
    }
    for (const dz of [-5, 5]){ B.b(m, 25, 1, 1, 6, 22, dz, 0, 0); const g = W.bx(27.8, .4, .4, 0); g.rotateZ(.53); B.g(m, g, 6, 15, dz); }
    for (const dz of [-1.5, 1.5]) B.b(m, 58, 1.3, .7, 20, 30.8, dz, 0, 0);
    for (let x = -8; x <= 48; x += 4) B.b(m, .35, .35, 3, x, 31.2, 0, 0, 0);
    for (const dz of [-1.5, 1.5]){ B.b(m, .7, 10, .7, 6, 36, dz, 0, 0); for (const tx of [49, -9]){ const dx = tx - 6, len = Math.hypot(dx, 9.4), g = W.bx(len, .22, .22, 0); g.rotateZ(Math.atan2(-9.4, dx)); B.g(koyu(), g, 6 + dx / 2, 36.2, dz); } }
    B.b(m, 1.6, .7, 3.7, 6, 41, 0, 0, 0).b(ak(), 9, 3.4, 5, 2, 33.6, 0, 0, .1).b(cam(), 9.04, 1, 3.6, 2, 34.2, 0, 0, 0);
    B.b(ak(), 2.6, 2.4, 2.6, 26, 28.4, 4.2, 0, .1).b(cam(), 2.64, 1, 2.2, 26, 28.7, 4.2, 0, 0).b(koyu(), .2, 1.2, .2, 26, 30, 4.2, 0, 0);
    return B;
  };
  M.forklift = (B, m) => {
    B.b(m, 1.3, .8, 2.2, 0, .7, .2, 0, .1).b(koyu(), 1.2, .5, .9, 0, 1.2, .9, 0, .08).b(koyu(), 1.3, .1, 1.5, 0, 2.3, 0, 0, .02);
    for (const x of [-.6, .6]){ for (const z of [-.75, .75]) B.b(koyu(), .08, 1.5, .08, x, 1.55, z, 0, 0); B.b(gri(), .12, 2.8, .12, x * .7, 1.5, -1.1, 0, 0); B.b(gri(), .12, .08, 1.3, x * .6, .16, -1.75, 0, 0); for (const z of [-.6, .8]) M.teker(B, .32, .26, x * 1.05, .32, z); }
    B.b(gri(), 1, .5, .08, 0, .5, -1.16, 0, 0).b(koyu(), .5, .6, .5, 0, 1.3, .1, 0, .08);
    return B;
  };
  M.baba = (B, x, y, z) => B.c(koyu(), .26, .34, .6, 8, x, y + .3, z).c(koyu(), .4, .4, .16, 8, x, y + .66, z);

  /* ---- sokak ---- */
  // sokak lambası: direk, kol, armatür. sd: kolun yönü (+1/-1, x ekseninde)
  M.lamba = (B, h, sd) => {
    B.c(gri(), .08, .13, h, 6, 0, h / 2, 0).c(gri(), .2, .24, .5, 6, 0, .25, 0);
    const g = W.bx(1.9, .1, .1, 0); g.rotateZ(sd * .22); B.g(gri(), g, sd * .9, h + .18, 0);
    return B.b(koyu(), .8, .14, .32, sd * 1.9, h + .36, 0, 0, .04).b(isik(), .6, .06, .24, sd * 1.9, h + .27, 0, 0, 0);
  };
  M.trafik = B => { B.c(koyu(), .07, .09, 3.4, 6, 0, 1.7, 0).b(koyu(), .36, 1, .3, 0, 3.7, 0, 0, .05);
    [['#d0443c', 4], ['#e3b23c', 3.7], ['#4f9a4a', 3.4]].forEach(q => { B.b(W.cm(q[0], .5), .2, .2, .06, 0, q[1], .17, 0, 0); B.b(W.cm(q[0], .5), .2, .2, .06, 0, q[1], -.17, 0, 0); }); return B; };
  // bank (uzunluğu z ekseninde, yüzü +x'e bakar)
  M.bank = (B, w) => { for (const dx of [.05, .28, .5]) B.b(tahta(), .2, .06, w, dx - .27, .48, 0, 0, .02);
    for (const dy of [.72, .95]) B.b(tahta(), .06, .18, w, -.3, dy, 0, 0, .02);
    for (const z of [-w / 2 + .25, w / 2 - .25]) B.b(koyu(), .56, .46, .07, 0, .23, z, 0, 0).b(koyu(), .07, 1.05, .07, -.3, .52, z, 0, 0); return B; };
  M.cop = B => B.c(yesil(), .26, .2, .7, 8, 0, .45, 0).c(koyu(), .28, .28, .06, 8, 0, .82, 0).c(koyu(), .05, .05, .2, 5, 0, .1, 0);
  M.saksi = (B, s) => B.c(W.cm('#b5653c'), .32 * s, .22 * s, .5 * s, 7, 0, .25 * s, 0).g(yesil(), new T3.IcosahedronGeometry(.42 * s, 0), 0, .78 * s, 0);
  // bayrak direği: m bayrak rengi
  M.bayrak = (B, m, h) => B.c(gri(), .05, .07, h, 5, 0, h / 2, 0).g(m, ucgen([[[0, h - .1, 0], [0, h - 1.3, 0], [1.9, h - .7, .2]]]));

  /* ---- sahil ---- */
  // plaj şemsiyesi: iki renkli sekiz dilim
  M.semsiye = (B, m1, m2, r) => {
    const A = [[], []]; for (let i = 0; i < 8; i++){ const a = i * PI / 4, b = (i + 1) * PI / 4; A[i % 2].push([[0, 2.95, 0], [Math.cos(a) * r, 2.3, Math.sin(a) * r], [Math.cos(b) * r, 2.3, Math.sin(b) * r]]); }
    return B.g(m1, ucgen(A[0])).g(m2, ucgen(A[1])).c(ak(), .04, .04, 2.95, 5, 0, 1.47, 0).c(ak(), .08, .02, .16, 5, 0, 3.02, 0);
  };
  // şezlong (başı +z'de kalkık): m havlu rengi
  M.sezlong = (B, m) => { B.b(ak(), .7, .08, 1.35, 0, .32, -.3, 0, .02); const g = W.bx(.7, .08, .8, .02); g.rotateX(-.6); B.g(ak(), g, 0, .54, .68);
    for (const z of [-.85, .25]) for (const x of [-.3, .3]) B.b(gri(), .05, .3, .05, x, .15, z, 0, 0); return B.b(m, .6, .03, 1.2, 0, .375, -.3, 0, 0); };
  // palmiye: eğik gövde, altı sarkık yaprak
  M.palmiye = (B, s) => {
    const mG = W.cm('#8a6a48'), lean = (R() - .5) * .5; let x = 0, y = 0;
    for (let i = 0; i < 4; i++){ const g = cyl((.2 - i * .025) * s, (.24 - i * .025) * s, 1.7 * s, 6); g.rotateZ(-lean * (i + 1) * .35); x += Math.sin(lean * (i + 1) * .35) * .85 * s; y += .82 * s; B.g(mG, g, x, y, 0); x += Math.sin(lean * (i + 1) * .35) * .85 * s; y += .82 * s; }
    for (let i = 0; i < 7; i++){ const a = i * PI * 2 / 7 + R() * .3, g = W.kama(.9 * s, .06 * s, 3.1 * s, .08, 1); g.translate(0, 0, 1.55 * s); g.rotateX(.5 + R() * .25); g.rotateY(a); B.g(yesil(), g, x, y, 0); }
    return B.g(W.cm('#6f5a34'), new T3.IcosahedronGeometry(.3 * s, 0), x, y - .1 * s, 0);
  };
  // cankurtaran kulesi
  M.cankurtaran = B => {
    for (const x of [-1.1, 1.1]) for (const z of [-1.1, 1.1]) B.b(tahta(), .16, 3, .16, x, 1.5, z, 0, 0);
    B.b(tahta(), 2.9, .14, 2.9, 0, 3, 0, 0, .03).b(ak(), 2.2, 1.9, 2.2, 0, 4.02, 0, 0, .06).b(cam(), 2.24, .7, 1.4, 0, 4.3, 0, 0, 0).g(kir(), W.yamuk(2.9, .6, 2.9, .3, .3), 0, 5.3, 0);
    for (let k = 0; k < 6; k++) B.b(tahta(), .9, .06, .2, 0, .4 + k * .45, 1.6 + (5 - k) * .28, 0, 0);
    for (const x of [-.45, .45]){ const g = W.bx(.07, 3.5, .07, 0); g.rotateX(-.56); B.g(tahta(), g, x, 1.55, 2.3); }
    return B.c(gri(), .04, .04, 1.6, 5, 0, 6.4, 0).g(kir(), ucgen([[[0, 7.15, 0], [0, 6.55, 0], [.9, 6.85, 0]]]));
  };
  // kayık: m gövde rengi (pruva -z)
  M.kayik = (B, m) => B.b(m, 1.5, .55, 2.2, 0, .1, .4, 0, .08).g(m, W.kama(1.5, .55, 1.7, .08, -1, .6), 0, .1, -1.55).b(tahta(), 1.3, .06, .3, 0, .3, .2, 0, 0).b(tahta(), 1.3, .06, .3, 0, .3, 1, 0, 0);
  M.samandira = B => B.c(kir(), .45, .6, .8, 8, 0, -.3, 0).g(kir(), new T3.ConeGeometry(.45, .9, 8), 0, .55, 0).c(ak(), .47, .47, .16, 8, 0, .02, 0);

  /* ---- çarşı ---- */
  // çizgili tente: sokağa doğru eğimli, ucunda saçak. sd: sokağın hangi yanında (tente -sd yönüne uzanır), w: boyu (z)
  M.tente = (B, m1, m2, w, sd) => {
    const n = 8, dw = w / n;
    for (let i = 0; i < n; i++){ const g = W.bx(2.05, .07, dw + .01, 0); g.rotateZ(sd * .34); B.g(i % 2 ? m2 : m1, g, 0, 0, -w / 2 + dw * (i + .5)); B.b(i % 2 ? m2 : m1, .05, .26, dw + .01, -sd * .98, -.47, -w / 2 + dw * (i + .5), 0, 0); }
    for (const z of [-w / 2 + .1, w / 2 - .1]){ const g = W.bx(2.1, .05, .05, 0); g.rotateZ(sd * .34); B.g(koyu(), g, 0, -.06, z); }
    return B;
  };
  // manav kasası: tahta kasa + ürün. renk: ürün rengi
  M.kasa = (B, renk, x, y, z, ry) => {
    B.b(tahta(), .95, .5, 1.2, x, y + .25, z, ry, .03);
    for (let i = 0; i < 6; i++) B.g(W.cm(renk, .4), new T3.IcosahedronGeometry(.17, 0), x + ((i % 2) - .5) * .4 + (R() - .5) * .08, y + .56, z + (Math.floor(i / 2) - 1) * .36);
    return B;
  };
  M.fici = (B, x, y, z) => B.c(tahta(), .34, .34, .9, 8, x, y + .45, z).c(koyu(), .36, .36, .06, 8, x, y + .22, z).c(koyu(), .36, .36, .06, 8, x, y + .7, z);
  // sokağa gerili üçgen bayraklar (x boyunca)
  M.flamalar = (B, w, y, z) => { const C = [kir(), sari(), W.cm('#3e86b0'), yesil()], T = [[], [], [], []], n = Math.round(w / .8);
    for (let i = 0; i < n; i++){ const x = -w / 2 + (i + .5) * w / n, sag = .5 * (1 - Math.pow(2 * (i + .5) / n - 1, 2)); T[i % 4].push([[x - .3, y - sag, z], [x + .3, y - sag, z], [x, y - sag - .6, z]]); }
    T.forEach((t, i) => B.g(C[i], ucgen(t))); return B; };

  /* ---- gar / metro ---- */
  M.valiz = (B, renk, x, y, z, ry) => B.b(W.cm(renk), .5, .7, .26, x, y + .4, z, ry, .05).b(koyu(), .26, .05, .05, x, y + .8, z, ry, 0).b(koyu(), .52, .05, .28, x, y + .05, z, ry, 0);
  // sarkıt lamba: tavandan y yüksekliğine iner
  M.sarkit = (B, x, y, z, boy) => B.b(koyu(), .04, boy, .04, x, y + boy / 2 + .3, z, 0, 0).g(W.cm('#3f6b62'), new T3.ConeGeometry(.6, .45, 8), x, y + .22, z).c(isik(), .3, .3, .06, 8, x, y - .02, z);
  // otomat / bilet makinesi (yüzü +x)
  M.otomat = (B, renk) => B.b(W.cm(renk), .7, 1.9, 1.1, 0, .95, 0, 0, .05).b(cam(), .06, .9, .8, .36, 1.3, 0, 0, 0).b(koyu(), .06, .3, .7, .36, .45, 0, 0, 0).b(isik(), .06, .12, .7, .36, 1.84, 0, 0, 0);
  // tren burnu için farlar; kapılar (gövde yanında koyu çift kanat)
  M.kapi = (B, x, y, z, h) => { for (const dz of [-.36, .36]) B.b(koyu(), .05, h, .66, x, y, z + dz, 0, 0); return B; };

  /* ---- stadyum ---- */
  // kale (çizgi z = 0'da, file +z yönünde derinleşir)
  M.kale = B => { const m = ak();
    for (const x of [-3.7, 3.7]){ B.b(m, .14, 2.44, .14, x, 1.22, 0, 0, 0).b(m, .08, .08, 2, x, .04, 1, 0, 0); const g = W.bx(.07, 3.1, .07, 0); g.rotateX(.69); B.g(m, g, x, 1.22, 1); }
    B.b(m, 7.5, .14, .14, 0, 2.44, 0, 0, 0).b(m, 7.5, .08, .08, 0, .04, 2, 0, 0);
    for (let x = -3.2; x <= 3.3; x += .8){ const g = W.bx(.03, 3.1, .03, 0); g.rotateX(.69); B.g(gri(), g, x, 1.22, 1); }
    for (let k = 1; k < 4; k++) B.b(gri(), 7.4, .03, .03, 0, 2.44 - k * .61, k * .5, 0, 0);
    return B; };
  // ışık direği: h yüksekliğinde, tepesinde lamba ızgarası (yüzü -z'ye bakar)
  M.projektor = (B, h) => { B.c(gri(), .4, .7, h, 6, 0, h / 2, 0).b(koyu(), 7.4, 4.6, .5, 0, h + 1.6, 0, 0, .06);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) B.b(isik(), 1, 1, .12, -2.8 + i * 1.4, h + .3 + j * 1.3, -.3, 0, 0); return B; };

  /* ---- konser ---- */
  // kafes kule: dört dikme, kuşaklar ve çaprazlar (taban 1.2 x 1.2)
  M.kafes = (B, h, m) => { m = m || gri();
    for (const x of [-.5, .5]) for (const z of [-.5, .5]) B.b(m, .14, h, .14, x, h / 2, z, 0, 0);
    for (let y = 0; y <= h; y += 1.9){ for (const s of [-.5, .5]){ B.b(m, 1.1, .08, .08, 0, y, s, 0, 0).b(m, .08, .08, 1.1, s, y, 0, 0, 0); }
      if (y + 1.9 <= h + .01) for (const s of [-.5, .5]){ const g = W.bx(.07, 2.2, .07, 0); g.rotateZ(.5); B.g(m, g, 0, y + .95, s); const g2 = W.bx(.07, 2.2, .07, 0); g2.rotateX(.5); B.g(m, g2, s, y + .95, 0); } }
    return B; };
  // yatay kafes kiriş (x boyunca, uzunluk w)
  M.kiris = (B, w, m) => { m = m || gri(); for (const y of [-.4, .4]) for (const z of [-.4, .4]) B.b(m, w, .12, .12, 0, y, z, 0, 0);
    for (let x = -w / 2; x <= w / 2 + .01; x += 2){ B.b(m, .08, .9, .08, x, 0, .4, 0, 0).b(m, .08, .9, .08, x, 0, -.4, 0, 0).b(m, .08, .08, .9, x, .4, 0, 0, 0); } return B; };
  M.spot = (B, x, y, z) => B.c(koyu(), .26, .34, .7, 8, x, y, z).c(isik(), .28, .28, .06, 8, x, y - .37, z).b(koyu(), .08, .4, .08, x, y + .5, z, 0, 0);
  // hoparlör kabini: ön yüzü +z, iki koni
  M.hoparlor = (B, w, h, d, x, y, z) => { B.b(koyu(), w, h, d, x, y, z, 0, .06); const r = Math.min(w, h) * .3; for (const k of (w > h * 1.4 ? [-.25, .25] : [0])) B.c(gri(), r, r * .5, .12, 8, x + k * w, y, z + d / 2, 'z'); return B; };
  // davul takımı (seyirciye, +z'ye bakar)
  M.davul = B => { const mD = kir();
    B.c(mD, .56, .56, .5, 10, 0, .58, 0, 'z').c(ak(), .5, .5, .52, 10, 0, .58, 0, 'z');
    for (const x of [-.42, .42]) B.c(mD, .24, .24, .3, 8, x, 1.3, .1).c(ak(), .22, .22, .32, 8, x, 1.3, .1);
    B.c(mD, .34, .34, .6, 8, 1.05, .6, -.3).c(mD, .28, .28, .2, 8, -1, .85, -.2).c(gri(), .04, .04, .8, 5, -1, .4, -.2);
    for (const q of [[-1.5, 1.7, .1], [1.6, 1.8, 0], [-.9, 1.5, .6]]) B.c(sari(), .42, .42, .03, 10, q[0], q[1], q[2]).c(gri(), .03, .03, q[1], 5, q[0], q[1] / 2, q[2]);
    return B; };
  M.mikrofon = (B, x, y, z) => B.c(gri(), .03, .03, 1.5, 5, x, y + .75, z).c(koyu(), .2, .2, .04, 8, x, y + .02, z).g(koyu(), new T3.IcosahedronGeometry(.07, 0), x, y + 1.55, z);
  // festival çadırı: iki renkli piramit çatı, ön açıklık (+z yönüne bakar), tepe bayrağı
  M.cadir = (B, m1, m2) => {
    for (const x of [-3.3, 3.3]) for (const z of [-3.3, 3.3]) B.b(ak(), .14, 3, .14, x, 1.5, z, 0, 0);
    B.b(m2, 7, 3, .08, 0, 1.5, -3.4, 0, 0).b(m2, .08, 3, 6.8, -3.46, 1.5, 0, 0, 0).b(m2, .08, 3, 6.8, 3.46, 1.5, 0, 0, 0).b(tahta(), 6.4, 1, .7, 0, .5, 2.9, 0, .04);
    const c = [[-3.9, 3, -3.9], [3.9, 3, -3.9], [3.9, 3, 3.9], [-3.9, 3, 3.9]], A = [[], []]; for (let i = 0; i < 4; i++) A[i % 2].push([[0, 5.4, 0], c[i], c[(i + 1) % 4]]);
    return B.g(m1, ucgen(A[0])).g(m2, ucgen(A[1])).c(gri(), .04, .04, 1.2, 5, 0, 6, 0).g(m1, ucgen([[[0, 6.6, 0], [0, 6.1, 0], [.9, 6.35, 0]]]));
  };
  // seyirci bariyeri (x boyunca)
  M.bariyer = (B, w) => { for (let x = -w / 2; x < w / 2; x += 2.2){ B.b(gri(), 2.1, .06, .06, x + 1.1, 1.1, 0, 0, 0).b(gri(), 2.1, .06, .06, x + 1.1, .25, 0, 0, 0); for (let k = 0; k <= 6; k++) B.b(gri(), .04, .85, .04, x + .05 + k * .34, .67, 0, 0, 0); B.b(gri(), .06, .06, .7, x + .05, .03, 0, 0, 0); } return B; };
}
