/* ---------- 3D mekânlar (2): sahil, çarşı, gar, konser sahnesi ----------
   Kurallar 14-sehir-dunyalar.js ile aynı: birimler metre gibi, +y yukarı; yüzeyde r okuma yönü (bakan kameranın sağı), u yazının yukarısı. */

/* ================= SAHİL: kum, deniz, iskele ve deniz feneri, dalgakıran duvarı, büfe tabelası, yelkenli ================= */
function dnSahil(T3, W){
  const R = W.R, off = W.off, at = W.at; W.sun = [44, 52, -26];
  const mKum = W.mat(.07, .34, {roughness: 1}, null, true), mSu = W.mat(.03, .62, {roughness: .5}, null, true), mKopuk = W.mat(.05, .2, off(2), ['fg', .45], true),
    mTahta = W.mat(.2, .5), mKoyu = W.mat(.32, .8, {roughness: .6}), mDuvar = W.mat(.16, .26), mKat = W.mat(.1, .42, {roughness: 1}), mEv = [W.mat(.2, .16), W.mat(.26, .3)],
    mSems = [W.mat(.1, .62), W.mat(0, 0, {}, ['ac', .6]), W.mat(.26, .12)], mHavlu = W.mat(.06, .56, off(1), null, true),
    mYelken = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mFener = W.mat(.08, .7), mSerit = W.mat(0, 0, {}, ['ac', .7]);
  const mCatiS = W.renk(W.mat(.26, .4, W.lp()), '#b5553c');
  // kum batıda, deniz doğuda: kıyı x = 26
  W.flat(mKum, 600, 800, -274, 0, 0); W.flat(mSu, 800, 800, 426, -.7, 0);
  W.box(mKum, 8, .8, 800, 26, -.42, 0);                                              // kıyının eğimi: kumun kenarı suya iner
  for (let i = 0; i < 520; i++){ const x = 30 + Math.pow(R(), 1.6) * 260, z = (R() - .5) * 560; W.box(mKopuk, .22 + R() * .2, .02, 2.5 + R() * 6, x, -.67, z, (R() - .5) * .5); }   // dalga çizgileri: kıyıya yakın sık, açıkta seyrek
  // iskele: kazıklar, döşeme, korkuluk; ucunda deniz feneri
  W.box(mTahta, 66, .5, 7, 49, 1.3, 0);
  for (let x = 20; x <= 80; x += 6){ for (const z of [-3.2, 3.2]) W.box(mKoyu, .5, 4.4, .5, x, -.2, z); W.box(mKoyu, .16, .16, 7, x, 1.56, 0); }
  for (const z of [-3.4, 3.4]){ W.box(mKoyu, 66, .12, .12, 49, 2.6, z); for (let x = 17; x <= 82; x += 3) W.box(mKoyu, .1, 1.1, .1, x, 2.1, z); }
  W.put(mDuvar, new T3.CylinderGeometry(7.5, 8.5, 3.6, 20), 90, .6, 0);
  W.put(mFener, new T3.CylinderGeometry(2.1, 3.3, 22, 18), 90, 13.4, 0); W.put(mSerit, new T3.CylinderGeometry(2.72, 2.95, 3, 18), 90, 12.4, 0);
  W.put(mKoyu, new T3.CylinderGeometry(3.3, 3.3, .5, 18), 90, 24.6, 0); W.put(mFener, new T3.CylinderGeometry(1.7, 1.7, 3, 14), 90, 26.4, 0); W.put(mKoyu, new T3.ConeGeometry(2.3, 2.4, 14), 90, 29.1, 0);
  // dalgakıran duvarı (yazı yüzü kuma bakar), üstünde yürüyüş yolu ve alçak evler
  W.box(mDuvar, 3, 5, 520, -42, 2.5, 0); W.box(mKat, 120, 5, 520, -103.5, 2.5, 0); W.box(mKoyu, .14, .14, 520, -40.8, 6.1, 0);
  for (let z = -256; z < 256; z += 4) W.box(mKoyu, .12, 1.1, .12, -40.8, 5.55, z);
  for (let z = -250; z < 250;){ const w = 10 + R() * 10, h = 6 + R() * 9, d = 12 + R() * 8; { const ex = -58 - d / 2 - R() * 4; W.box(mEv[R() < .5 ? 0 : 1], d, h, w, ex, 5 + h / 2, z + w / 2); { const n = Math.max(1, Math.floor(w / 4.2)); for (let k = 0; k < n; k++) for (let f = 0; f * 3.2 + 3.4 < h; f++) W.box(mKoyu, .14, 1.5, 1.3, ex + d / 2 + .02, 8.6 + f * 3.2, z + w / 2 + (k - (n - 1) / 2) * 3.6); W.box(mTahta, .14, 2.3, 1.3, ex + d / 2 + .02, 6.15, z + w / 2); } W.cati(mCatiS, d + .8, w + .8, 2.4 + R() * 2, ex, 5 + h, z + w / 2); W.box(mDuvar, .9, 2.2, .9, ex + (R() - .5) * d * .3, 5 + h + 1.1, z + w / 2 + (R() - .5) * w * .3); } z += w + 1.5 + R() * 5; }
  // büfe: tabelası kuma bakar
  W.box(mEv[1], 6, 3.4, 11, -22, 1.7, -112); W.box(mKoyu, 7.4, .3, 12.4, -21.6, 3.55, -112); W.box(mKoyu, .3, 2.4, 10.4, -18.9, 5, -112);
  for (const dz of [-4.6, 4.6]) W.box(mKoyu, .2, 1.4, .2, -18.9, 4, -112 + dz);
  const SC = [[W.M.kir(), W.M.ak()], [W.cm('#3e86b0'), W.M.ak()], [W.M.sari(), W.M.ak()], [W.cm('#e07b2a'), W.cm('#f3e2b8')]], HV = [W.cm('#3fa7a0'), W.cm('#e07b2a'), W.cm('#d0443c'), W.cm('#3e6fb0')];
  // şemsiyeler ve şezlonglar (kum yazısının ve durakların çevresi boş)
  for (let i = 0; i < 60; i++){
    const x = -34 + R() * 50, z = -230 + R() * 460;
    if ((Math.abs(z + 44) < 30 && x > -34) || (Math.abs(z - 30) < 30 && x < 2) || (Math.abs(z + 112) < 16 && x < 8) || (Math.abs(z) < 9 && x > 6)) continue;
    const sc = SC[Math.floor(R() * SC.length)], r = 1.9 + R() * .5;
    W.M.semsiye(W.yap(x, 0, z, R() * 3), sc[0], sc[1], r);
    W.M.sezlong(W.yap(x + 1.5, 0, z + (R() - .5), Math.PI + R() * .5 - .25), HV[Math.floor(R() * 4)]); if (R() < .6) W.M.sezlong(W.yap(x - 1.5, 0, z + (R() - .5), Math.PI + R() * .5 - .25), HV[Math.floor(R() * 4)]);
  }
  { const g = W.M, FB = W.yap(90, 0, 0);                                                                // fener: ek şeritler, kapı, fener camı, korkuluk; iskele lambaları
    FB.c(g.kir(), 3.03, 3.2, 3, 18, 0, 6.4, 0).c(g.kir(), 2.37, 2.55, 3, 18, 0, 18.4, 0).c(g.kir(), 2.74, 2.97, 3.04, 18, 0, 12.4, 0).b(g.tahta(), .3, 2, 1.1, -3.25, 3.4, 0, 0, 0).c(g.isik(), 1.74, 1.74, 1.7, 14, 0, 26.5, 0);
    for (let i = 0; i < 12; i++) FB.b(g.koyu(), .08, 1, .08, Math.cos(i * Math.PI / 6) * 3.1, 25.3, Math.sin(i * Math.PI / 6) * 3.1, 0, 0); }
  for (const x of [24, 48, 72]) W.M.lamba(W.yap(x, 1.55, -3.2, Math.PI / 2), 3.6, 1);
  W.M.tente(W.yap(-18.15, 3.25, -112), W.M.kir(), W.M.ak(), 10.4, -1);                                    // büfenin tentesi, cankurtaran kulesi, kayıklar, şamandıralar, toplar
  W.M.cankurtaran(W.yap(8, 0, 92, -Math.PI / 2));
  W.M.kayik(W.yap(18, .2, -150, .4), W.M.kir()); W.M.kayik(W.yap(17, .2, 124, 2.6), W.cm('#3e86b0')); W.M.kayik(W.yap(40, -.5, 15, 1.3), W.M.ak());
  for (const q of [[70, -60], [96, -130], [120, 40], [84, 96], [140, -20], [66, 170]]) W.M.samandira(W.yap(q[0], -.7, q[1]));
  for (const q of [[-4, -150, '#d0443c'], [10, 70, '#e3b23c'], [-20, 160, '#3e86b0'], [4, -190, '#e07b2a']]) W.put(W.cm(q[2]), new T3.IcosahedronGeometry(.36, 1), q[0], .36, q[1]);
  // yelkenli: fenerin açığından kıyıya paralel geçer, yelkeni kıyıya bakar
  const boat = new T3.Group(); boat.position.set(106, 0, 190); W.grp.add(boat);
  W.mesh(mTahta, [[W.bx(4.2, 2.2, 9), at(0, .3, 2)], [W.kama(4.2, 2.2, 7, .06, -1, .75), at(0, .3, -6)], [W.kama(4.2, 2.2, 2.4, .65, 1, .4), at(0, .3, 7.7)]], boat);
  W.mesh(mKoyu, [[W.bx(1.6, 1, 2.6), at(-.2, 1.9, 5)], [W.bx(.3, 17, .3), at(.36, 9.6, 0)], [W.bx(.2, .2, 13.4), at(.36, 3.4, .6)]], boat);
  W.mesh(mYelken, [[W.bx(.08, 11.6, 12.6), at(.1, 9.6, .6)]], boat);
  W.yap(boat).g(W.M.ak(), W.M.ucgen([[[.36, 17.6, -.3], [.36, 3.9, -.5], [.36, 4.1, -8.4]]])).b(W.M.kir(), 4.26, .32, 9, 0, 1, 2, 0, 0).g(W.M.kir(), W.M.ucgen([[[.36, 18.9, 0], [.36, 18.3, 0], [.36, 18.6, 1.1]]])).end();
  W.renk(mKum, '#d8bb7e', .85); W.renk(mSu, '#2f8fc0', .9, .2); W.renk(mTahta, '#9a6a42'); W.renk(mKoyu, '#39424f', .8); W.renk(mDuvar, '#a59d92', .6); W.renk(mKat, '#8d8779', .6); W.renk(mEv[0], '#e6d9c0', .8, .3); W.renk(mEv[1], '#d98f6a', .85, .3);
  W.renk(mSems[0], '#d94f4f', .9, .3); W.renk(mSems[2], '#f0e6d0', .8, .4); W.renk(mHavlu, '#3fa7a0', .9, .3); W.renk(mYelken, '#f2ead8', .5); W.renk(mFener, '#eef0f2', .8, .9);
  { const mBulut = W.bulutM(); for (const p of [[220, 90, -200, 1.4], [300, 108, 60, 1.7], [200, 98, 260, 1.3], [-200, 110, -180, 1.4], [-220, 102, 160, 1.5], [60, 125, -380, 1.5], [120, 120, 380, 1.4]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk(), mGovde = W.renk(W.mat(.3, .6, W.lp()), '#7a5a3c'), mYap = W.renk(W.mat(.13, .45, W.lp()), '#4f9a4a', .9, .25);
    for (let i = 0; i < 46; i++){ const x = -34 + R() * 50, z = -230 + R() * 460;
      if ((Math.abs(z + 44) < 30 && x > -34) || (Math.abs(z - 30) < 30 && x < 2) || (Math.abs(z + 112) < 16 && x < 8) || (Math.abs(z) < 9 && x > 6)) continue;
      W.kisi(H, x, 0, z, R() * 6); }
    for (const x of [62, 63.2, 70, 78]) W.kisi(H, x, 1.55, (R() - .5) * 4, R() * 6);                              // iskelenin ucunda
    [[20, -200, 20, -70, 1.2], [21, 60, 21, 200, 1], [-46, -220, -46, 220, 1.3], [-48, 200, -48, -200, 1.1]].forEach((q, i) => W.yaya(H, q[0], q[0] < -40 ? 5 : 0, q[1], q[2], q[3], q[4], i * 53));
    for (let z = -240; z <= 240; z += 30) W.M.palmiye(W.yap(-52, 5, z + R() * 6, R() * 6), 1.5 + R() * .5);
    for (const z of [-200, -170, -140, -85, -10, 75, 110, 150, 190]) W.M.palmiye(W.yap(-36 + R() * 3, 0, z, R() * 6), 1.3 + R() * .5);                 // yürüyüş yolunda ağaçlar
    for (let i = 0; i < 22; i++){ const z = (R() - .5) * 480; if (Math.abs(z) > 9) W.kaya(mDuvar, 23 + R() * 4, -.4, z, .6 + R() * 1.1); } }
  W.yuzey('kum', 'damga', [-8, .06, -44], DN_Z, DN_X, 26, 12, 3, 0, {a: [[-37, 31, -49], [-8, 0, -44]], b: [[-33, 27, -41], [-8, 0, -43]]}, {wp: 15, toz: mKum});
  W.yuzey('iskele', 'karaoke', [42, 1.6, 0], DN_X, DN_NZ, 30, 5.6, 2, .3, {a: [[32, 22, 26], [42, 1.5, 0]], b: [[48, 17, 21], [44, 1.5, 0]]}, {wp: 14});
  W.yuzey('duvar', 'boya', [-40.44, 2.6, 30], DN_NZ, DN_Y, 24, 4.2, 2, 0, {a: [[-18, 2.6, 23], [-40, 2.9, 30]], b: [[-20, 3.2, 37], [-40, 2.9, 31]]}, {wp: 10});
  W.yuzey('tabela', 'lamel', [-18.72, 5, -112], DN_NZ, DN_Y, 9.6, 2, 2, 0, {a: [[-2, 2.6, -106], [-18.7, 4.8, -112]], b: [[-4, 3, -117], [-18.7, 5, -112]]});
  const sY = W.yuzey('yelken', 'karaoke', [0, 9.6, .6], DN_Z, DN_Y, 11.4, 10.2, 3, .3, {a: [[-24, 6.5, -8], [0, 8.6, 0]], b: [[-22, 8, 6], [0, 9.2, 1]]}, {parent: boat, rel: boat, wp: 11.4});
  W.tick(T => {
    // yelkenli satırından önce süzülerek gelir, satır boyunca ağır ağır ilerler, bitince uzaklaşır
    const c = sY.cur; boat.position.z = !c ? 190 : T < c.t0 ? 44 + 146 * (1 - dnEo((T - (c.t0 - 4)) / 3.8)) : 44 - 1.6 * (Math.min(T, c.t1 + 1) - c.t0) - 190 * Math.pow(clamp((T - c.t1 - 1) / 6, 0, 1), 2);
    boat.rotation.z = Math.sin(T * .9) * .025;
  });
}

/* ================= ÇARŞI: iki yanı dükkânlı dar sokak, tenteler, tabela, kepenk, sokağa gerili bez, taş zemin ================= */
function dnCarsi(T3, W){
  const R = W.R, off = W.off, at = W.at; W.sun = [14, 60, 22]; W.fogD = .0085; W.lift = .3; W.shadow = 44;
  const ptex = dnTex(T3, q => { for (let k = 0; k < 2; k++){ q.fillStyle = '#b4b4b4'; q.fillRect(k * 128 + 30, 46, 68, 150); q.fillStyle = '#9a9a9a'; q.fillRect(k * 128 + 30, 46, 68, 12); } });
  const mTas = W.mat(.06, .44, {roughness: 1}, null, true), mDerz = W.mat(.1, .32, off(2), null, true), mBina = [W.mat(.2, .16, {map: ptex}), W.mat(.25, .28, {map: ptex}), W.mat(.16, .08, {map: ptex})],
    mKoyu = W.mat(.32, .8, {roughness: .6}), mVitrin = W.mat(.3, .62, {roughness: .4}), mTente = [W.mat(.1, .62), W.mat(0, 0, {}, ['ac', .6]), W.mat(.28, .1), W.mat(.14, .46)],
    mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mKepenk = W.mat(.12, .5, {roughness: .7}), mKasa = W.mat(.22, .4), mIsik = W.mat(0, 0, {}, ['fg', .85], true);
  const mCatiC = W.renk(W.mat(.26, .4, W.lp()), '#b5553c');
  W.flat(mTas, 500, 420, 0, 0, 0);
  for (let z = -160; z <= 160; z += 2.4) W.flat(mDerz, 9, .06, 0, .02, z); for (const x of [-3, -1.5, 0, 1.5, 3]) W.flat(mDerz, .06, 320, x, .02, 0);
  const KB = W.yap(0, 0, 0), UR = ['#d0443c', '#e07b2a', '#e3b23c', '#6aa84f', '#8e4a9e'], SG = [W.cm('#27456b'), W.cm('#7a3b2e'), W.cm('#2f5d50'), W.cm('#5a4a7a')],
    TC = [[W.cm('#c9473f'), W.cm('#f0e2c4')], [W.cm('#2f7d6a'), W.cm('#f0e2c4')], [W.cm('#3e6fb0'), W.cm('#eef0f2')], [W.cm('#e3b23c'), W.cm('#f0e2c4')]];
  // dükkânlar: 8 m'lik parseller; zemin katta vitrin ve tente, üstte pencereli kat(lar)
  const ozel = {'1:20': 'tabela', '-1:23': 'kepenk', '1:9': 'tezgah', '1:10': 'tezgah2'};
  for (const sd of [-1, 1]) for (let i = 0; i < 40; i++){
    const z = -156 + i * 8, h = 7 + Math.floor(R() * 3) * 3, d = 9 + R() * 4, tag = ozel[sd + ':' + i], x0 = sd * 4.5;
    W.put(mBina[Math.floor(R() * 3)], W.tbox(d, h, 7.8, 3.2), x0 + sd * d / 2, h / 2 + 3.4, z);
    W.cati(mCatiC, d + .4, 7.9, 1.8 + R() * 1.4, x0 + sd * d / 2, h + 3.4, z, 0, 0);          // üst katlar
    W.box(mKoyu, d, 3.4, 7.8, x0 + sd * (d / 2 + .5), 1.7, z);                                             // zemin kat: içeri çekik
    for (const dz of [-3.7, 3.7]) W.box(mBina[0], .9, 3.4, .5, x0 + sd * .3, 1.7, z + dz);                  // parsel arası ayaklar
    if (tag === 'kepenk'){ W.box(mKepenk, .12, 3.2, 6.6, x0 + sd * .42, 1.6, z); for (let y = .3; y < 3.2; y += .32) W.box(mKoyu, .05, .04, 6.6, x0 + sd * .34, y, z); continue; }
    W.box(mVitrin, .1, 2.2, 5.4, x0 + sd * .5, 1.5, z);
    if (tag === 'tabela'){ W.box(mKoyu, .3, 2, 7, x0 - sd * .1, 4.7, z); continue; }
    if (tag === 'tezgah' || tag === 'tezgah2') continue;
    { const tc = TC[Math.floor(R() * TC.length)]; W.M.tente(W.yap(x0 - sd * .85, 3.3, z), tc[0], tc[1], 6.8, sd); }   // çizgili tente, tabela, kapı
    W.box(SG[Math.floor(R() * SG.length)], .14, .8, 5.2, x0 - sd * .08, 4.2, z); W.box(W.M.tahta(), .1, 2.3, .62, x0 + sd * .5, 1.15, z + 3.08);
    if (R() < .75){ const n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) W.M.kasa(KB, UR[Math.floor(R() * UR.length)], x0 - sd * (.75 + R() * .4), k > 1 ? .5 : 0, z - 2 + (k > 1 ? 0 : k * 1.5), R() * .3); }
    else if (R() < .5) W.M.fici(KB, x0 - sd * .9, 0, z + 2.2);
    if (R() < .35) W.M.saksi(W.yap(x0 - sd * .7, 0, z - 3.25), 1);
  }
  // uzun tezgâh: iki parsel boyunca düz saçak, altında kasalar (saçağın alnı kayan yazı)
  W.box(mTente[0], 3, .14, 15.6, 3.1, 3.3, -80); W.box(mKoyu, .16, .8, 15.6, 1.68, 2.95, -80);
  for (const dz of [-7.5, 7.5]) W.box(mKoyu, .14, 3.3, .14, 1.75, 1.65, -80 + dz);
  W.box(W.M.tahta(), 1.7, .1, 15, 3.2, .75, -80); for (const dz of [-7, 0, 7]) for (const dx of [-.7, .7]) W.box(W.M.tahta(), .1, .75, .1, 3.2 + dx, .37, -80 + dz);
  for (let k = 0; k < 9; k++) W.M.kasa(KB, UR[k % 5], 3.2, .8, -86.6 + k * 1.65, 0);
  // sokağın üstünde ışık dizileri
  for (let z = -150; z <= 150; z += 12){ if (Math.abs(z + 40) < 8) continue; W.box(mKoyu, 9.2, .04, .04, 0, 6.6, z); for (let x = -4; x <= 4; x += 1) W.box(mIsik, .16, .2, .16, x, 6.46 - .1 * (4 - Math.abs(x)), z); }
  for (let z = -144; z <= 150; z += 24) if (Math.abs(z + 40) > 10) W.M.flamalar(KB, 8.6, 6.3, z);                    // üçgen bayrak dizileri
  // el arabası: sokak boyunca ağır ağır gider gelir
  const cart = new T3.Group(); cart.position.set(-2.6, 0, 100); W.grp.add(cart);
  W.mesh(mKasa, [[W.bx(1.3, .6, 2.2), at(0, .9, 0)], [W.bx(1, .5, .9), at(0, 1.45, -.4)]], cart);
  { const CB = W.yap(cart); for (const x of [-.74, .74]){ W.M.teker(CB, .4, .1, x, .4, .3); CB.b(W.M.tahta(), .06, .06, 1.5, x * .6, 1.1, 1.75, 0, 0).b(W.M.tahta(), .07, .6, .07, x * .6, .3, -.9, 0, 0); }
    for (let i = 0; i < 8; i++) CB.g(W.cm(UR[i % 5], .4), new T3.IcosahedronGeometry(.2, 0), ((i % 2) - .5) * .5, 1.36, -.6 + (i >> 1) * .42);
    CB.end(); }
  const bBez = W.banner([0, 7.5, -40], DN_X, DN_Y, 7.8, 3.5, mKumas, mKoyu, 'asagi');
  W.renk(mTas, '#a99e8e', .6); W.renk(mBina[0], '#dcb98e', .75); W.renk(mBina[1], '#c98d6b', .75); W.renk(mBina[2], '#b9a58f', .75); W.renk(mKoyu, '#39424f', .8); W.renk(mVitrin, '#6fa3b8');
  W.renk(mTente[0], '#c9473f', .9, .3); W.renk(mTente[2], '#f0e2c4', .8, .4); W.renk(mTente[3], '#2f7d6a', .9, .3); W.renk(mKumas, '#2f5f9e'); W.renk(mKepenk, '#5f8f8a'); W.renk(mKasa, '#b98a4f', .9, .2);
  { const mBulut = W.bulutM(); for (const p of [[40, 80, -260, 1.2], [-60, 90, 180, 1.3], [20, 100, 320, 1.4], [-30, 95, -60, 1.1]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk();
    for (const z of [-140, -126, -125, -110, -100, -60, -54, 14, 40, 46, 76, 84, 85.2, 96, 110, 124, 140]) W.kisi(H, (R() < .5 ? -1 : 1) * (2.9 + R() * .7), 0, z, R() * 6);
    W.yaya(H, 1.2, 0, 78, 1.2, 150, 1.1, 3); W.yaya(H, -1.4, 0, -150, -1.4, -96, 1.2, 40); W.yaya(H, .4, 0, 150, .4, 100, .9, 90); }
  W.yuzey('tabela', 'yanson', [4.23, 4.7, 4], DN_Z, DN_Y, 6.4, 1.7, 2, 0, {a: [[-3.3, 1.8, -1], [4.4, 4.5, 4]], b: [[-3.1, 2, 7], [4.4, 4.6, 4]]}, {wp: 3.6});
  W.yuzey('kepenk', 'boya', [-4.84, 1.75, 28], DN_NZ, DN_Y, 5.8, 2.6, 3, 0, {a: [[2.8, 1.7, 24], [-4.8, 1.7, 28]], b: [[3, 1.9, 31], [-4.8, 1.8, 28]]}, {wp: 4.4});
  W.yuzey('bez', 'karaoke', [0, 5.75, -39.92], DN_X, DN_Y, 7, 2.9, 2, .3, {a: [[.9, 1.9, -23], [0, 5.5, -40]], b: [[-.7, 2.3, -28], [0, 5.7, -40]]}, {ban: [bBez]});
  W.yuzey('tas', 'sablon', [0, .05, 60], DN_X, DN_NZ, 5.2, 5.4, 3, 0, {a: [[0, 12.5, 68.5], [0, 0, 59.6]], b: [[.5, 11, 67], [0, 0, 59.8]]}, {toz: mTas});
  W.yuzey('sacak', 'kayan', [1.58, 2.95, -80], DN_Z, DN_Y, 5.6, .62, 1, .32, {a: [[-3.5, 1.9, -76], [1.6, 2.8, -80]], b: [[-3.3, 2.1, -84], [1.6, 2.8, -80]]}, {wp: 6});
  W.tick((T, ct) => { const u = (ct * .5) % 280; cart.position.z = u < 140 ? 130 - u * 1.6 : -94 + (u - 140) * 1.6; cart.rotation.y = u < 140 ? 0 : Math.PI; });
}

/* ================= GAR: çatı kemerli hol, orta peron, iki yanda hat, asılı kalkış panosu, gelen tren, duvar afişi, flama ================= */
function dnGar(T3, W){
  const off = W.off, at = W.at; W.sun = [-34, 62, 18]; W.fogD = .0065; W.lift = .45; W.shadow = 62;
  const wtex = dnTex(T3, q => { q.fillStyle = '#b6b6b6'; q.fillRect(86, 30, 84, 190); q.beginPath(); q.arc(128, 30, 42, Math.PI, 0); q.fill(); });
  const karo = dnTex(T3, q => { q.strokeStyle = '#c8c8c8'; q.lineWidth = 5; q.strokeRect(0, 0, 256, 256); });
  const mPeron = W.mat(.06, .44, {map: karo, roughness: .85}), mBalast = W.mat(.05, .52, {roughness: 1}, null, true), mDuvar = W.mat(.18, .14, {map: wtex}), mDuz = W.mat(.2, .2),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mCelik = W.mat(.26, .5, {roughness: .6}), mSari = W.mat(.12, .22, off(3), ['ac', .8], true), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true),
    mVagon = W.mat(.07, .68, {roughness: .5}), mCam = W.mat(0, 0, {roughness: .3}, ['fg', .5]), mSerit = W.mat(0, 0, {}, ['ac', .75]), mCizgi = W.mat(.06, .44, off(3), ['fg', .5], true);
  W.flat(mBalast, 600, 700, 0, -1.2, 0);
  W.put(mPeron, W.tbox(12, 1.2, 300, 1.5), 0, -.6, 0);                                                  // orta peron
  for (const s of [-1, 1]){
    for (const dx of [-.72, .72]) W.box(mKoyu, .12, .16, 600, s * 9.4 + dx, -1.1, 0);                     // raylar
    for (let z = -300; z < 300; z += 1.4) W.box(mDuz, 2.4, .12, .26, s * 9.4, -1.16, z);                   // traversler
    W.flat(mSari, .45, 300, s * 5.5, .02, 0);
    W.put(mDuvar, W.tbox(1, 16, 300, 12), s * 17.5, 6.8, 0);                                               // yan duvarlar: kemerli pencereler
    W.box(mDuz, 1.6, 1.2, 300, s * 17.3, 15.4, 0);
  }
  // çatı: kemerli çelik makaslar, mahya ve aşıklar (aralarından gün ışığı düşer)
  const yay = [[-17, 16], [-13, 20.4], [-7, 23.6], [0, 24.8], [7, 23.6], [13, 20.4], [17, 16]];
  for (let z = -144; z <= 144; z += 12) for (let k = 0; k < 6; k++){
    const a = yay[k], b = yay[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = W.bx(len + .3, .5, .5); g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0]));
    W.put(mCelik, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z);
  }
  for (const p of yay) W.box(mCelik, .28, .28, 300, p[0], p[1] + .1, 0);
  for (let z = -138; z <= 138; z += 24) for (const k of [1, 4]){ const a = yay[k], b = yay[k + 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]), g = W.bx(len, .12, 11.6); g.rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])); W.put(mDuz, g, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + .4, z); }
  // gar binası (hattın bittiği uç), saat, tamponlar
  W.put(mDuvar, W.tbox(38, 26, 6, 12), 0, 11.8, -153); W.put(mKoyu, new T3.CylinderGeometry(2.6, 2.6, .5, 28).rotateX(Math.PI / 2), 0, 17, -149.8); W.put(mPeron, new T3.CylinderGeometry(2.25, 2.25, .56, 28).rotateX(Math.PI / 2), 0, 17, -149.8);
  W.box(mKoyu, .14, 1.7, .1, 0, 17.8, -149.45); { const g = W.bx(.14, 1.2, .1); g.rotateZ(-1.9); W.put(mKoyu, g, .55, 16.8, -149.45); }
  for (const s of [-1, 1]){ W.box(mKoyu, 2.6, 1.6, 1.2, s * 9.4, -.3, -148); for (const dx of [-.7, .7]) W.put(W.M.gri(), W.M.cyl(.3, .3, .4, 8, 'z'), s * 9.4 + dx, -.1, -147.3); }
  const GB = W.yap(0, 0, 0), VR = ['#c23b33', '#3e6fb0', '#e3b23c', '#4f7a70'];
  // peron: direkler, banklar, sarkıt lambalar, valizler, asılı kalkış panosu
  for (let z = -132; z <= 132; z += 24){ if (Math.abs(z - 36) < 14 || Math.abs(z + 60) < 6 || z === 84) continue; W.box(mCelik, .34, 6, .34, 0, 3, z); W.box(mCelik, 5, .16, .3, 0, 6, z); W.M.bank(W.yap(2.2, 0, z + 6), 2.8); W.M.bank(W.yap(-2.2, 0, z + 6, Math.PI), 2.8); for (const sx of [-2.3, 2.3]) W.M.sarkit(GB, sx, 5.2, z, .5);
    W.M.valiz(GB, VR[(z + 132) / 24 % 4 | 0], 3, 0, z + 8, .3); if (z % 48) W.M.valiz(GB, VR[(z + 156) / 24 % 4 | 0], -2.9, 0, z + 4.2, -.2); }
  W.box(mKoyu, 10, 4, .4, 0, 7.6, -60); for (const dx of [-4.2, 4.2]) W.box(mCelik, .1, 9.6, .1, dx, 14.4, -60);
  for (const z of [36 - 3.4, 36 + 3.4]) W.flat(mCizgi, 10, .12, 0, .03, z);
  // tren: lokomotif ve üç vagon, doğu hattına girer; yazı orta vagonun yanında
  const train = new T3.Group(); train.position.set(9.4, 0, 300); W.grp.add(train);
  { const body = [], cam = [], ser = [];
    for (const dz of [-21.4, 0, 21.4]){ body.push([W.bx(3, 3.7, 20.4), at(0, 1.25, dz)]); if (dz) cam.push([W.bx(3.04, .95, 17.4), at(0, 2.05, dz)]); ser.push([W.bx(3.03, .14, 20.4), at(0, .05, dz)]); }
    body.push([W.bx(3, 4.1, 15), at(0, 1.45, -40.6)], [W.bx(2.6, .7, 6), at(0, 3.85, -38)]); cam.push([W.bx(3.04, 1, 3.2), at(0, 2.5, -45.6)]);
    for (const dz of [-21.4, 0, 21.4]) body.push([W.yamuk(3, .5, 20.4, .68, .98), at(0, 3.35, dz)]);
    body.push([W.kama(3, 4.1, 3.4, .5, -1, .3), at(0, 1.45, -49.8)]); cam.push([W.bx(1.8, .9, .1), at(0, 2.6, -51.1)]);
    W.mesh(mVagon, body, train); W.mesh(mCam, cam, train, false); W.mesh(mSerit, ser, train, false);
    W.mesh(mKoyu, [[W.bx(2.4, .7, 84), at(0, -.75, -9)]], train, false);
    const TB = W.yap(train); for (const dz of [-21.4, 0, 21.4]) for (const sx of [-1, 1]) for (const k of [-8.8, 8.8]) W.M.kapi(TB, sx * 1.525, 1.1, dz + k, 2.6);   // kapılar, farlar, pantograf
    for (const sx of [-1, 1]){ TB.b(W.M.isik(), .3, .2, .06, sx * .45, .5, -51.52, 0, 0); const g = W.bx(.06, 1.5, .06, 0); g.rotateZ(sx * .7); TB.g(W.M.koyu(), g, sx * .45, 4.75, -40); }
    TB.b(W.M.koyu(), 2, .06, .06, 0, 5.32, -40, 0, 0).b(W.M.koyu(), 1.2, .14, 1.6, 0, 4.25, -40, 0, 0);
    TB.end(false); }
  { const g = W.M, KB = W.yap(0, 0, 120);                                                                 // peron büfesi, otomat, hat sonu sinyali
    KB.b(W.cm('#2f6f9a'), 2.4, 2.6, 3.6, 0, 1.3, 0, 0, .06).b(g.cam(), 2.44, .9, 3, 0, 1.75, 0, 0, 0).b(g.kir(), 3.4, .12, 4.4, 0, 2.68, 0, 0, .03);
    for (let k = 0; k < 5; k++) for (const sx of [-1, 1]) KB.b(W.cm(VR[k % 4], .4), .05, .34, .28, sx * 1.24, 1.05, -1.2 + k * .6, 0, 0); }
  W.M.otomat(W.yap(0, 0, -96), '#c23b33'); W.M.trafik(W.yap(5.6, 0, 138));
  W.box(mDuz, .16, 6.6, 20.6, -16.92, 5.2, -20);                                                         // duvardaki afiş panosu
  const bFlama = W.banner([0, 14.6, 96], DN_NX, DN_Y, 8.4, 6.4, mKumas, mKoyu, 'asagi');
  for (const dx of [-3.9, 3.9]) W.box(mCelik, .08, 9.4, .08, dx, 19.4, 96);
  W.renk(mPeron, '#b5aea3', .6); W.renk(mBalast, '#7d6c5a'); W.renk(mDuvar, '#cfa77f', .7); W.renk(mDuz, '#b89880', .6); W.renk(mKoyu, '#39424f', .8); W.renk(mCelik, '#4f7a70'); W.renk(mKumas, '#2f5f9e'); W.renk(mVagon, '#2f6f9a');
  { const H = W.halk(), R = W.R;
    for (const q of [[3, 14], [3.9, 15], [-3.4, 20], [2.6, 26], [-2.8, 54], [-3.6, 55.2], [3.2, 62], [1, 66], [-3, 104], [3.4, 112], [2.4, 113], [-2, 126], [3, -70], [-3.2, -84], [-2.2, -85], [2.8, -100], [-3, -118]]) W.kisi(H, q[0], 0, q[1], R() * 6);
    W.yaya(H, 4.2, 0, 100, 4.2, 142, 1.2, 7); W.yaya(H, -4.2, 0, -138, -4.2, -66, 1.1, 30); W.yaya(H, -4.4, 0, 52, -4.4, 68, .8, 11); }
  W.yuzey('pano', 'lamel', [0, 7.6, -59.74], DN_X, DN_Y, 9.2, 3.4, 3, 0, {a: [[1.6, 2.2, -37], [0, 7, -60]], b: [[-1, 2.6, -43], [0, 7.3, -60]]});
  const sV = W.yuzey('vagon', 'karaoke', [-1.53, 1.45, 0], DN_Z, DN_Y, 11, 1.5, 1, .3, {a: [[-9.5, 2.6, -4], [7.9, 1.6, 0]], b: [[-8.8, 2.8, 4], [7.9, 1.7, 0]]}, {parent: train, wp: 8});
  W.yuzey('peron', 'sablon', [0, .05, 36], DN_X, DN_NZ, 9.4, 5.6, 3, 0, {a: [[0, 10.5, 48], [0, 0, 35]], b: [[.6, 8.6, 45], [0, 0, 35.6]], zl: 1.1}, {wp: 5.6, toz: mPeron});
  W.yuzey('afis', 'boya', [-16.82, 5.2, -20], DN_NZ, DN_Y, 19, 5.6, 3, 0, {a: [[2.4, 3, -27], [-17, 5, -20]], b: [[1.8, 3.4, -13], [-17, 5.2, -20]]}, {wp: 9});
  W.yuzey('flama', 'karaoke', [0, 11.5, 95.94], DN_NX, DN_Y, 7.6, 5.4, 3, .3, {a: [[1.2, 2.4, 73], [0, 10.6, 96]], b: [[-.9, 3, 78], [0, 11, 96]]}, {ban: [bFlama]});
  W.tick(T => {
    // tren satırından önce hole girip durur, satır bitince geri çıkar
    const c = sV.cur; train.position.z = !c ? 300 : T < c.t0 ? 300 * (1 - dnEo((T - (c.t0 - 4)) / 3.8)) : T > c.t1 + 1 ? 300 * Math.pow(clamp((T - c.t1 - 1) / 4.2, 0, 1), 2) : 0;
  });
}

/* ================= KONSER SAHNESİ: açık hava sahnesi, dev ekran, yan ekran, sahne zemini, sahne önü ışıklı şerit, seyircinin pankartı ================= */
function dnSahne(T3, W){
  const R = W.R, off = W.off, at = W.at; W.sun = [-26, 58, 44]; W.fogD = .0058; W.shadow = 74;
  const mCim = W.mat(.07, .36, {roughness: 1}, null, true), mSahne = W.mat(.05, .5, {roughness: .8}), mKoyu = W.mat(.32, .8, {roughness: .6}), mCelik = W.mat(.26, .5, {roughness: .6}),
    mCati = W.mat(.14, .46), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mInsan = [W.mat(.2, .3), W.mat(.28, .5), W.mat(.14, .14), W.mat(0, 0, {}, ['ac', .5])],
    mTop = [W.mat(.08, .7), W.mat(0, 0, {}, ['ac', .7])], mIsik = W.mat(0, 0, {}, ['fg', .85], true), mCadir = [W.mat(.1, .6), W.mat(.26, .12)], mEkran = W.mat(.03, .85, {roughness: 1});
  W.flat(mCim, 900, 900, 0, 0, 40);
  // sahne: platform, dört kule, çatı, arka dev ekran, yan ekranlar, hoparlör kuleleri, ışık köprüsü
  W.box(mSahne, 46, 2.4, 22, 0, 1.2, -11); W.box(mKoyu, 46.4, .5, 22.4, 0, .25, -11);
  const SB = W.yap(0, 0, 0);
  for (const x of [-22, 22]) for (const z of [-1, -21]) W.M.kafes(W.yap(x, 2.4, z), 18.6);
  W.box(mCati, 48, .7, 24, 0, 21.6, -11); for (const z of [-1, -21]) W.M.kiris(W.yap(0, 20.6, z), 44); for (const x of [-22, 22]) W.M.kiris(W.yap(x, 20.6, -11, Math.PI / 2), 20);
  W.box(mEkran, 26.6, 11.6, .6, 0, 10, -20.6);
  for (const s of [-1, 1]){ W.box(mEkran, 9, 12.4, .6, s * 29.6, 9.4, -2); for (const dx of [-3.6, 3.6]) W.box(mCelik, .5, 3.4, .5, s * 29.6 + dx, 1.7, -2.2);
    for (let k = 0; k < 6; k++) W.M.hoparlor(SB, 2.4, 1.3, 2, s * 19.4, 18.6 - k * 1.4, .6 - k * .12); }
  for (let x = -18; x <= 18; x += 4) W.M.spot(SB, x, 19.5, -1);
  W.box(mEkran, 40, 1, .24, 0, 1.75, .12);                                                             // sahne önü ışıklı şerit
  for (const x of [-15, -8, 8, 15]) SB.g(W.M.koyu(), W.yamuk(1.6, .7, 1.1, 1, .5), x, 2.75, -1.5);
  for (let x = -16; x <= 16; x += 4) W.M.hoparlor(SB, 2, 1.1, 1.2, x, .55, 1.3);                        // sahne önü bas kabinleri                         // sahne monitörleri (zemin yazısının önünde)
  W.box(mKoyu, 5, 1, 2.6, 0, 2.9, -18); for (const sx of [-1, 1]) for (const k of [-1.1, 1.1]) W.M.hoparlor(SB, 2, 1.7, .9, sx * 11 + k, 3.25, -18);
  W.M.davul(W.yap(0, 3.4, -18.2)); for (const q of [[0, -1.9], [-17, -7.2], [17, -7.2]]) W.M.mikrofon(SB, q[0], 2.4, q[1]);
  SB.b(W.M.koyu(), 1.7, .12, .5, -9, 3.35, -2.2, 0, .03).b(W.M.gri(), .06, 1, .06, -9.6, 2.9, -2.2, 0, 0).b(W.M.gri(), .06, 1, .06, -8.4, 2.9, -2.2, 0, 0); // arkada davul yükseltisi ve kabinler
  const CC = [[W.M.kir(), W.M.ak()], [W.M.sari(), W.M.ak()], [W.cm('#3e86b0'), W.M.ak()], [W.cm('#e07b2a'), W.cm('#f3e2b8')]];
  // ses kulesi (seyircinin ortasında) ve kenarda çadırlar
  W.box(mKoyu, 8, 1, 6, 0, 3.6, 58); for (const p of [[-3.6, 55.4], [3.6, 55.4], [-3.6, 60.6], [3.6, 60.6]]) W.box(mCelik, .4, 7.4, .4, p[0], 3.7, p[1]); W.box(mCati, 9, .3, 7, 0, 7.5, 58);
  for (let i = 0; i < 14; i++){ const sd = i % 2 ? 1 : -1, z = 14 + (i >> 1) * 15 + R() * 4, x = sd * (58 + R() * 16); W.M.cadir(W.yap(x, 0, z, (sd > 0 ? -1 : 1) * Math.PI / 2 + (R() - .5) * .4), CC[i % 4][0], CC[i % 4][1]); }
  W.M.bariyer(W.yap(0, 0, 9), 56);
  for (let z = 16; z <= 126; z += 22) for (const sx of [-1, 1]) W.M.bayrak(W.yap(sx * 50, 0, z, sx > 0 ? Math.PI : 0), CC[(z / 22 | 0) % 4][0], 9);
  // seyirci: sahne önünden geriye seyrelen kalabalık (pankartın ve ses kulesinin çevresi boş)
  { const L = [[], [], [], [], []]; mInsan.push(W.renk(W.mat(.36, .1, W.lp()), '#e0b090', .9, .4)); for (const m of mInsan) m.flatShading = true;
    for (let i = 0; i < 2600; i++){
      const z = 13 + Math.pow(R(), 1.5) * 120, x = (R() - .5) * (56 + z * .7);
      if ((Math.abs(x) < 6.5 && Math.abs(z - 58) < 5.5) || (Math.abs(x) < 13 && Math.abs(z - 40.6) < 1.3)) continue;
      const h = 1.5 + R() * .4, k = Math.floor(R() * 4);
      L[k].push([new T3.CylinderGeometry(.2, .28, h - .3, 5), at(x, (h - .3) / 2, z, R() * 6)]); L[4].push([new T3.IcosahedronGeometry(.17, 0), at(x, h - .13, z)]);
      if (R() < .22) L[k].push([W.bx(.12, .7, .12), at(x + (R() < .5 ? -.28 : .28), h + .3, z)]);   // havaya kalkmış kol
    }
    L.forEach((p, k) => { if (p.length) W.mesh(mInsan[k], p, null, k === 0); }); }
  // seyircinin pankartı: iki sırık arasında, yüzü sahneye dönük; aşağıdan yukarı gerilir
  for (const dx of [-11.2, 11.2]) W.box(mCelik, .16, 9, .16, dx, 4.5, 40.6);
  const bPan = W.banner([0, 2.3, 40.5], DN_NX, [0, -1, 0], 22, 6.6, mKumas, null, 'yukari');
  // seyircinin üstünde gezen plaj topları
  const toplar = [0, 1, 2, 3].map(i => { const m = W.mesh(mTop[i % 2], [[new T3.IcosahedronGeometry(1.5 + (i % 2) * .5, 1), at(0, 0, 0)]]); m.userData = {x: -26 + i * 17, z: 66 + i * 9, f: .7 + i * .17}; return m; });
  W.renk(mCim, '#4f9a4a', .85); W.renk(mSahne, '#6a5646', .7); W.renk(mKoyu, '#39424f', .8); W.renk(mCelik, '#6b7480'); W.renk(mCati, '#39424f', .8); W.renk(mKumas, '#2f5f9e'); W.renk(mEkran, '#262b36', .6);
  W.renk(mInsan[0], '#3e6fb0', .9, .3); W.renk(mInsan[1], '#d0a040', .9, .3); W.renk(mInsan[2], '#c0503e', .9, .3); W.renk(mTop[0], '#d94f4f', .9, .3); W.renk(mCadir[0], '#e0b840', .9, .3); W.renk(mCadir[1], '#f0e6d0', .8, .4);
  { const mBulut = W.bulutM(); for (const p of [[-170, 95, -220, 1.4], [150, 110, -260, 1.6], [230, 100, 120, 1.3], [-240, 108, 160, 1.5], [0, 125, -380, 1.7], [60, 120, 330, 1.4]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk(), mGovde = W.renk(W.mat(.3, .6, W.lp()), '#7a5a3c'), mYap = W.renk(W.mat(.13, .45, W.lp()), '#4f9a4a', .9, .25), mTepe = W.renk(W.mat(.18, .26, W.lp(), null, true), '#6f9a6a', .8, .15);
    for (const q of [[-17, 2.4, -8], [17, 2.4, -8], [0, 3.4, -18], [0, 2.4, -2.6], [-9, 2.4, -3]]) W.kisi(H, q[0], q[1], q[2], 0, 1.05);     // sahnedeki grup
    for (let i = 0; i < 40; i++){ const sd = i % 2 ? 1 : -1; W.agac(mGovde, mYap, sd * (84 + R() * 40), 0, -30 + R() * 190, 1 + R() * .9); }
    for (const q of [[-170, -60, 60, 36], [-190, 60, 70, 44], [175, -40, 64, 40], [185, 90, 60, 34], [-80, -150, 70, 42], [40, -160, 80, 50], [130, -130, 56, 32]]) W.tepe(mTepe, q[0], -1, q[1], q[2], q[3]); }
  W.yuzey('ekran', 'yanson', [0, 10, -20.24], DN_X, DN_Y, 24.4, 9.8, 3, 0, {a: [[5, 5, 30], [0, 9.4, -20]], b: [[-3, 6.4, 20], [0, 9.8, -20]]}, {wp: 15});
  W.yuzey('zemin', 'karaoke', [0, 2.46, -9.5], DN_X, DN_NZ, 26, 10, 2, .3, {a: [[3, 31, 25], [0, 2, -9]], b: [[-4, 26, 19], [0, 2, -9.5]]}, {wp: 15, toz: mSahne});
  W.yuzey('yan', 'karaoke', [29.6, 9.4, -1.64], DN_X, DN_Y, 8.2, 11, 4, 0, {a: [[23, 4, 24], [29.6, 8.8, -2]], b: [[27, 4.8, 17], [29.6, 9.2, -2]]});
  W.yuzey('pankart', 'karaoke', [0, 5.6, 40.42], DN_NX, DN_Y, 20.4, 5.6, 2, .3, {a: [[4, 10, 13], [0, 5.2, 40]], b: [[-4, 11, 19], [0, 5.6, 40]], zl: .9}, {ban: [bPan], wp: 9.5});
  W.yuzey('serit', 'kayan', [0, 1.75, .26], DN_X, DN_Y, 13, .78, 1, .32, {a: [[-6, 2.7, 11.5], [0, 1.8, 0]], b: [[6, 2.9, 10.5], [0, 1.8, 0]]}, {wp: 10});
  W.tick((T, ct) => { for (const m of toplar){ const u = m.userData, ph = ct * u.f; m.position.set(u.x + Math.sin(ph * .31) * 16, 4.2 + Math.abs(Math.sin(ph * 1.3)) * 7, u.z + Math.cos(ph * .23) * 12); m.rotation.set(ph * .8, ph * .5, 0); } });
}
