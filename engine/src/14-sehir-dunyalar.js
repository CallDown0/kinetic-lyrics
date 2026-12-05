/* ---------- 3D mekânlar: şehir, liman, stadyum, otoyol, metro ----------
   Her kurucu (dn…) mekânın geometrisini, yazı yüzeylerini ve hareketlilerini tanımlar; ortak işleyiş 14-sehir.js'te.
   Birimler metre gibidir; +y yukarı. Yüzeylerde r okuma yönü, u yazının yukarısıdır (bakan kameranın sağı ve yukarısı).
   Ton tarifleri W.mat(kD, kL): koyu temada yazı rengine kD, diğerlerinde yazı renginden uzağa kL karışır (bkz. sehUpdate). */
const DN_X = [1, 0, 0], DN_Y = [0, 1, 0], DN_Z = [0, 0, 1], DN_NX = [-1, 0, 0], DN_NZ = [0, 0, -1];
function dnEo(p){ p = clamp(p, 0, 1); return 1 - Math.pow(1 - p, 3); }
function dnSm(p){ p = clamp(p, 0, 1); return p * p * (3 - 2 * p); }
// ızgara dokusu: açık zemin üstünde koyu kutucuklar (pencere) ya da ince derzler (karo); bütün yüzeyler tek dokuyu paylaşır
function dnTex(T3, draw){
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d');
  q.fillStyle = '#ffffff'; q.fillRect(0, 0, 256, 256); draw(q);
  const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.colorSpace = T3.NoColorSpace; t.anisotropy = B3.r.capabilities.getMaxAnisotropy(); return t;
}

/* ================= ŞEHİR: dağınık binalar, cadde, yan sokaklar, meydan, trafik, uçak ================= */
function dnSehir(T3, W){
  const R = W.R, TILE = 9, off = W.off, at = W.at;
  const ftex = dnTex(T3, q => { for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++){ q.fillStyle = (r + k) % 5 === 0 ? '#9d9d9d' : '#bcbcbc'; q.fillRect(k * 64 + 14, r * 85.3 + 22, 36, 44); } });
  const mBina = W.mat(.2, .18, {map: ftex}), mCati = W.mat(.24, .26), mYer = W.mat(.1, .34, {roughness: 1}, null, true), mYol = W.mat(.05, .5, {roughness: .85}, null, true),
    mKald = W.mat(.14, .26), mCizgi = W.mat(.05, .5, off(3), ['fg', .3], true), mDirek = W.mat(.3, .55, {roughness: .7}), mYaprak = W.mat(.13, .45, {roughness: 1, flatShading: true}),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true), mKepenk = W.mat(.26, .34, Object.assign({side: T3.DoubleSide}, off(2)), null, true),
    mAraba = [W.mat(0, 0, {roughness: .5}, ['fg', .55]), W.mat(.3, .7, {roughness: .5}), W.mat(0, 0, {roughness: .5}, ['ac', .7])];
  // binalar: yüksekler kademelenir, çatılarda su deposu / klima kutusu / anten
  const placed = [];
  const building = (x, z, w, d, h, rot, plain) => {
    const P = at(x, 0, z, rot), put = (m, gm, lx, ly, lz) => W.putM(m, gm, P.clone().multiply(at(lx, ly, lz)));
    put(mBina, W.tbox(w, h, d, TILE), 0, h / 2, 0); placed.push({x, z, r: .5 * Math.hypot(w, d)});
    if (plain) return;
    let top = h, tw = w, td = d;
    if (h > 24){
      for (let t = 0, n = h > 38 ? 2 : 1; t < n; t++){ tw *= .68; td *= .68; const th = h * (.18 + R() * .14); put(mBina, W.tbox(tw, th, td, TILE), 0, top + th / 2, 0); top += th; }
      if (R() < .6) put(mCati, new T3.CylinderGeometry(.07, .1, 7 + R() * 6, 5), 0, top + 4, 0);
    }
    if (h <= 13){ const g = W.cati(mCati, w + .5, d + .5, 2 + R() * 2.2, 0, 0, 0); W.mats.find(q => q.m === mCati).m.userData.L.pop(); put(mCati, g, 0, h, 0); }
    if (h > 13){
      if (R() < .55){ const tx = (R() - .5) * tw * .5, tz = (R() - .5) * td * .5; put(mCati, new T3.CylinderGeometry(.85, .85, 1.7, 10), tx, top + 1.5, tz); put(mCati, W.bx(1.3, .7, 1.3), tx, top + .35, tz); }
      for (let i = 0, n = Math.floor(R() * 3); i < n; i++) put(mCati, W.bx(.9 + R() * 1.3, .6 + R() * .7, .9 + R() * 1.3), (R() - .5) * tw * .7, top + .4, (R() - .5) * td * .7);
    }
  };
  building(27, -46, 28, 32, 30, 0, true);   // duvar afişi + çatı yazısı
  building(62, -40, 14, 16, 34, 0, true);   // reklam panosu
  building(-62, -46, 14, 30, 26, 0, true);  // boyalı duvar (meydana bakar)
  building(22, 8, 18, 22, 20, 0, true);     // kayan yazı (caddeye bakar)
  building(-22, 62, 18, 16, 16, 0, true);   // kepenkli dükkân (caddeye bakar)
  const TOW = [{x: 100, z: -63, w: 13, h: 72}, {x: 104, z: -40, w: 14, h: 90}, {x: 100, z: -17, w: 13, h: 64}];
  for (const t of TOW) building(t.x, t.z, t.w, t.w, t.h, 0, true);
  const CROSS = [-110, -20, 30], nearCross = (z, m) => CROSS.some(c => Math.abs(z - c) < m);
  for (let tries = 0; tries < 2200 && placed.length < 230; tries++){
    const w = 6 + R() * 12, d = 6 + R() * 12; let h = 6 + Math.pow(R(), 1.7) * 48;
    const side = R() < .5 ? -1 : 1, x = side * (13 + Math.pow(R(), 1.3) * 125), z = 110 - R() * 330, r = .5 * Math.hypot(w, d), rr = R();
    const rot = rr < .4 ? 0 : rr < .75 ? (R() - .5) * .7 : Math.PI / 4 + (R() - .5) * .3;
    if (Math.abs(x) - r < 13.6) continue;                                             // cadde
    if (CROSS.some(c => Math.abs(z - c) - r < 8)) continue;                          // yan sokaklar
    if (x < 0 && x > -80 && z > -175 && z < 25) h = Math.min(h, x > -50 ? 5 + R() * 7 : 20); // kamera tarafında alçak çatılar
    if (x < 0 && x + r > -44 && z - r < -24 && z + r > -70) continue;                // meydan
    if (x > 41 && x < 135 && z > -92 && z < 12) h = Math.min(h, 10 + R() * 14);      // pano ve kuleler görünür kalsın
    if (x < -20 && x > -75 && z < -60 && z > -140 && h > 30) h = 30;
    if (placed.some(p => Math.hypot(p.x - x, p.z - z) < p.r + r + .8)) continue;
    building(x, z, w, d, h, rot);
  }
  // zemin, cadde, yan sokaklar, kaldırımlar, meydan, yol çizgileri, yaya geçitleri
  W.flat(mYer, 1000, 1000, 0, 0, 0);
  W.flat(mYol, 20, 600, 0, .02, -80); for (const c of CROSS) W.flat(mYol, 600, 14, 0, .021, c);
  const segs = [[220, 37], [23, -13], [-27, -103], [-117, -380]];
  for (const x of [-11.6, 11.6]) for (const sg of segs) W.box(mKald, 3.2, .3, sg[0] - sg[1], x, .15, (sg[0] + sg[1]) / 2);
  W.flat(mKald, 31, 44, -28.5, .022, -47);
  for (const x of [-5, 0, 5]) for (let z = 215; z > -375; z -= 7.5){ if ((z < -52 && z > -134) || nearCross(z, 9)) continue; W.flat(mCizgi, .22, 3.2, x, .035, z); }
  for (const sg of segs) for (const x of [-9.6, 9.6]) W.flat(mCizgi, .2, sg[0] - sg[1], x, .035, (sg[0] + sg[1]) / 2);
  for (const c of CROSS){
    for (let cx = -290; cx < 290; cx += 7.5) if (Math.abs(cx) > 14) W.flat(mCizgi, 3.2, .22, cx, .036, c);
    for (const zz of [c + 10.2, c - 10.2]){ if (zz < -52 && zz > -134) continue; for (let x = -8.4; x <= 8.5; x += 1.4) W.flat(mCizgi, .7, 3.2, x, .036, zz); }
  }
  // sokak lambaları ve ağaçlar (afişli duvarın ve dükkânın önü boş kalır)
  const tree = (x, z, k) => { const m = at(x, .3, z).scale(new T3.Vector3(k, k, k));
    W.putM(mDirek, new T3.CylinderGeometry(.13, .17, 2.4, 5), m.clone().multiply(at(0, 1.2, 0)));
    W.putM(mYaprak, new T3.IcosahedronGeometry(1.5, 0), m.clone().multiply(at(0, 3.3, 0, R() * 3)).scale(new T3.Vector3(1, 1.15, 1))); };
  for (let lz = 205; lz > -360; lz -= 22) for (const sd of [-1, 1]){
    const z = lz + (sd > 0 ? 11 : 0), clear = z2 => (sd === 1 && z2 < -26 && z2 > -66) || (sd === -1 && z2 > 51 && z2 < 73);
    if (!nearCross(z, 9) && !clear(z))W.M.lamba(W.yap(sd * 10.6, .3, z), 6.8, -sd);
    for (const o of [7, 14]) if (!nearCross(z + o, 9) && !clear(z + o)) tree(sd * 12, z + o, .8 + R() * .4);
  }
  for (const p of [[-42, -28], [-42, -66], [-30, -67], [-18, -67], [-30, -26.5], [-18, -26.5]]) tree(p[0], p[1], .9 + R() * .5);
  // reklam panosu, kayan yazının şeridi, dükkânın içi
  W.box(mKoyu, .5, 10.1, 22.7, 55, 42.2, -40); for (const dz of [-7, 7]) W.box(mKoyu, .4, 4, .4, 55.4, 35.6, -40 + dz);
  { const gm = new T3.PlaneGeometry(22, 9.4); gm.rotateY(-Math.PI / 2); W.put(mKumas, gm, 54.7, 42.2, -40); }
  W.box(mKoyu, .3, 4, 17.6, 12.9, 13, 8);
  W.box(mKoyu, .16, 7.6, 14.6, -12.96, 4.1, 62);
  // afişler ve kepenk
  const bWall = W.banner([12.96, 24.5, -46], DN_Z, DN_Y, 19.5, 18.3, mKumas, mKoyu, 'asagi');
  const bTow = TOW.map((t, i) => W.banner([t.x - t.w / 2 - .04, t.h - 2, t.z], DN_Z, DN_Y, i === 1 ? 10.4 : 8.6, i === 1 ? 36 : 28, mKumas, mKoyu, 'asagi'));
  const bShop = W.banner([-12.78, 7.9, 62], DN_NZ, DN_Y, 14.4, 7.5, mKepenk, mKoyu, 'kepenk');
  // pankart çeken uçak ve otobüs (hareketli)
  const plane = new T3.Group(); plane.position.set(30, 78, -400); W.grp.add(plane);
  W.mesh(mKoyu, [[W.bx(.06, .06, 4), at(0, .3, 17)], [W.bx(.25, 8.2, .25), at(0, 0, 15.1)]], plane); W.M.ucak(W.yap(plane), W.cm('#c8453a')).end();
  { const cg = new T3.PlaneGeometry(30, 7.8); cg.rotateY(-Math.PI / 2); W.mesh(mKumas, [[cg, at(0, 0, 0)]], plane, false); }
  const bus = new T3.Group(); bus.position.set(7.5, 0, 230); W.grp.add(bus);
  W.mesh(mKumas, [[W.bx(2.5, 3, 11), at(0, 1.9, 0)]], bus); W.mesh(mAraba[0], [[W.bx(2.54, .8, 9.6), at(0, 2.75, 0)]], bus, false);
  W.M.otobusEk(W.yap(bus)).end();
  // yan sokaklarda trafik
  mAraba.push(W.cm('#3e6fb0'), W.cm('#e3b23c'), W.cm('#eef0f2', .8));
  const cars = [];
  for (const cz of [-20, 30]) [[-4.7, 1], [-2.3, 1], [2.3, -1], [4.7, -1]].forEach((ln, li) => {
    for (let i = 0; i < 3; i++){
      const m = new T3.Group(), ic = new T3.Group(); ic.rotation.y = ln[1] > 0 ? -Math.PI / 2 : Math.PI / 2; m.add(ic); W.grp.add(m); m.position.z = cz + ln[0];
      (R() < .2 ? W.M.van : W.M.oto)(W.yap(ic), mAraba[Math.floor(R() * mAraba.length)]).end();
      cars.push({m, dir: ln[1], off: i * 175 + R() * 90 + li * 37, v: 9 + R() * 5});
    }
  });
  // yüzeyler
  // doğal renkler, bulutlar, insanlar
  W.renk(mBina, '#c9a783', .75); W.renk(mCati, '#b5553c'); W.renk(mYer, '#8a9a78', .6); W.renk(mYol, '#59606b', .7); W.renk(mKald, '#b9b0a2', .7); W.renk(mDirek, '#6b7480'); W.renk(mYaprak, '#4f9a4a', .9, .25);
  W.renk(mKoyu, '#39424f', .8); W.renk(mKumas, '#2f5f9e'); W.renk(mKepenk, '#4f86a8'); W.renk(mAraba[1], '#c8453a', .9, .3);
  { const mBulut = W.bulutM(); for (const p of [[-150, 95, -250, 1.2], [130, 112, -310, 1.5], [210, 100, 60, 1.3], [-230, 105, 90, 1.4], [0, 125, -430, 1.6], [70, 118, 270, 1.2], [-90, 130, 330, 1.5]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk();
    for (const q of [[-42.4, -30], [-43.2, -31.2], [-20, -25.4], [-16, -68], [-17.3, -67.2], [-43.6, -60]]) W.kisi(H, q[0], .03, q[1], R() * 6);
    for (const q of [[12.4, 30], [12.6, 31.2], [-12.5, -8], [12.5, -90], [-12.4, -120], [-12.7, -121.2], [12.5, 120], [-12.5, 150]]) W.kisi(H, q[0], .3, q[1], R() * 6);
    [[11.2, 84, 11.2, 200, 1.3], [-11.2, 84, -11.2, 200, 1.1], [11.2, -100, 11.2, -72, 1.2], [-11.2, -350, -11.2, -140, 1.4], [11.2, -330, 11.2, -120, 1], [-11.2, -9, -11.2, 20, .9]].forEach((q, i) => W.yaya(H, q[0], .3, q[1], q[2], q[3], q[4], i * 37)); }
  for (const c of [-20, 30]) for (const q of [[-10.4, c + 8.4], [10.4, c - 8.4]]) W.M.trafik(W.yap(q[0], .3, q[1]));                       // trafik ışıkları, banklar, çöp kutuları
  for (const z of [-38, -55]) W.M.bank(W.yap(-43.5, .03, z), 2.6); W.M.bank(W.yap(-24, .03, -68.6, -Math.PI / 2), 2.6); W.M.cop(W.yap(-43.5, .03, -46)); W.M.cop(W.yap(-14.8, .03, -26.2));
  W.yuzey('yol', 'karaoke', [0, .06, -97], DN_Z, DN_X, 56, 11, 2, .3, {a: [[-53, 60, -143], [0, 0, -100]], b: [[-50, 54, -127], [0, 0, -94]], zl: .68}, {toz: mYol});
  W.yuzey('duvar', 'karaoke', [12.86, 15.3, -46], DN_Z, DN_Y, 17.4, 15.6, 4, .3, {a: [[-22, 16, -47.5], [13, 15.5, -46]], b: [[-17, 15, -44], [13, 16, -46]]}, {ban: [bWall]});
  W.yuzey('cati', 'sablon', [21, 30.06, -46], DN_Z, DN_X, 21, 14, 3, 0, {a: [[-5, 60, -45], [24, 30, -46]], b: [[-3, 65, -47], [24, 30, -46]]});
  W.yuzey('pano', 'lamel', [54.6, 42.2, -40], DN_Z, DN_Y, 20, 7.8, 2, 0, {a: [[19, 46, -42.5], [55, 42.2, -40]], b: [[22, 47, -42], [57, 43, -40]]});
  W.yuzey('kule', 'karaoke', [96.86, 70, -40], DN_Z, DN_Y, 9, 33, 8, .3, {a: [[8, 70, -40], [98, 56, -40]], b: [[-2, 78, -40], [98, 53, -40]]}, {ban: bTow});
  W.yuzey('boya', 'boya', [-54.9, 13, -46], DN_NZ, DN_Y, 15, 16, 5, 0, {a: [[-22, 9, -39], [-55, 13, -46]], b: [[-26, 13, -51], [-55, 13, -46]]});
  W.yuzey('kayan', 'kayan', [12.7, 13, 8], DN_Z, DN_Y, 16.6, 3, 1, .32, {a: [[-12.6, 9, 9.5], [13, 12.5, 8]], b: [[-12.6, 10.5, 17], [13, 12.5, 9]]});
  W.yuzey('meydan', 'damga', [-28.5, .08, -47], DN_X, DN_NZ, 24, 30, 6, 0, {a: [[-28.5, 54, -31], [-28.5, 0, -48]], b: [[-28.5, 45, -34], [-28.5, 0, -48]], roll: [-.22, .04]}, {toz: mKald});
  const sUcak = W.yuzey('ucak', 'karaoke', [-.1, 0, 0], DN_Z, DN_Y, 28, 6.2, 2, .35, {a: [[-52, -28, -8], [0, 0, 0]], b: [[-48, -24, -4], [0, 0, 0]]}, {parent: plane, rel: plane});
  W.yuzey('vitrin', 'karaoke', [-12.88, 4.1, 62], DN_NZ, DN_Y, 11, 6.2, 3, .3, {a: [[6, 4, 55], [-13, 4.2, 62]], b: [[5, 4.6, 67], [-13, 4.2, 62]]}, {ban: [bShop]});
  const sBus = W.yuzey('otobus', 'kayan', [-1.27, 1.25, 0], DN_Z, DN_Y, 9.8, 1.5, 1, .32, {a: [[-15.5, 3.2, -3], [-1.3, 1.6, 0]], b: [[-16, 3.6, 3], [-1.3, 1.6, 0]]}, {parent: bus, rel: bus, wp: 6.4});
  W.tick((T, ct, tt) => {
    // uçak satırı başlamadan az önce şehrin üstüne girer; otobüs caddenin kuzeyinden gelir
    const fl = sUcak.cur; plane.position.z = fl ? clamp(-62 + 6 * (T - fl.t0), -400, 400) : -400;
    plane.position.y = 78 + Math.sin(tt * .7) * .5; plane.rotation.z = Math.sin(tt * .9) * .025;
    const bl = sBus.cur; bus.position.z = bl ? clamp(150 - 9 * (T - bl.t0), 45, 230) : 230;
    for (const cr of cars){ const x = ((cr.off + ct * cr.v) % 520) - 260; cr.m.position.x = cr.dir > 0 ? x : -x; }
  });
}

/* ================= LİMAN: konteyner sahası, rıhtım, yanaşan gemi, vinçler, depo ================= */
function dnLiman(T3, W){
  const R = W.R, off = W.off, at = W.at, kt = W.M.konteynerDoku(), KB = W.yap(0, 0, 0); W.sun = [34, 55, 30];
  const mDock = W.mat(.05, .46, {roughness: 1}, null, true), mSu = W.mat(.03, .6, {roughness: .6}, null, true), mK = [W.mat(.2, .3, {map: kt}), W.mat(.3, .16, {map: kt}), W.mat(.14, .42, {map: kt}), W.mat(.24, .24, {map: kt}), W.mat(.18, .36, {map: kt})], mYuk = W.mat(.07, .68, {map: kt}), mGemi = W.mat(.07, .68, {roughness: .6}),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mCizgi = W.mat(.05, .46, off(3), ['fg', .35], true), mDepo = W.mat(.22, .22), mCati = W.mat(.16, .4);
  W.box(mDock, 260, 3, 520, -110, -1.5, 0); W.flat(mSu, 300, 520, 170, -1.2, 0);
  for (let z = -240; z < 240; z += 9) W.flat(mCizgi, .4, 5, 19, .03, z);
  // konteyner yığınları (x = -10 sırasının ortası düz bir duvar: yazı onun üstünde)
  [-10, -13.2, -22, -25.2, -34, -37.2, -46, -49.2].forEach((x, ri) => {
    for (let z = -117; z <= 117; z += 13){
      if (ri > 1 && Math.abs(z) < 30 && x < -40) continue;
      const wall = ri === 0 && Math.abs(z) < 20, n = wall ? 4 : 1 + Math.floor(R() * 4);
      for (let k = 0; k < n; k++) W.M.konteyner(KB, mK[Math.floor(R() * mK.length)], x, 1.3 + k * 2.6, z, !wall && R() < .5);
    }
  });
  // depo (çatısına yazılır) ve iki rıhtım vinci
  W.box(mDepo, 34, 12, 60, -80, 6, 0); W.box(mCati, 35, .5, 61, -80, 12.25, 0);
  for (const zc of [-62, 30]) W.M.vinc(W.yap(0, 0, zc), W.cm('#d98a1f'));
  for (const z of [-20, 0, 20]) W.box(W.cm('#4f7fa6'), .3, 7, 8, -62.9, 3.5, z);                                   // depo kapıları, saçak, üst pencereler
  W.box(W.M.gri(), 3, .3, 56, -61.6, 7.6, 0); for (let z = -24; z <= 24; z += 8) W.box(W.M.cam(), .3, 1.2, 4, -62.9, 10, z);
  for (let z = -230; z <= 230; z += 20) W.M.baba(KB, 19.5, 0, z);                                                   // babalar, forkliftler, aydınlatma direkleri
  for (const q of [[10, -88, .6], [-2, 52, 2], [12, 96, -1]]) W.M.forklift(W.yap(q[0], 0, q[1], q[2]), W.cm('#e07b2a'));
  for (const z of [-140, 140]) W.M.projektor(W.yap(13, 0, z, Math.PI / 2), 24);
  // gemi (borda rıhtıma bakar)
  const ship = new T3.Group(); ship.position.set(33, 0, 75); W.grp.add(ship);
  W.mesh(mGemi, [[W.bx(14, 10, 72), at(0, 3.5, 6)], [W.kama(14, 10, 20, .06, -1, .7), at(0, 3.5, -40)], [W.kama(14, 10, 6, .7, 1, .4), at(0, 3.5, 45)], [new T3.CylinderGeometry(1.5, 1.9, 6, 8), at(0, 19.5, 38)], [W.bx(15.4, .5, 13), at(0, 16.9, 36)]], ship);
  { const g = W.M, SB = W.yap(ship);                                                                                  // köprü üstü, su hattı, güverte, baca şeridi, direk, filikalar
    SB.g(g.ak(), W.yamuk(12, 8, 12, .9, .86), 0, 12.5, 36).b(g.cam(), 11.5, 1.2, 11, 0, 14.6, 36, 0, 0).b(g.kir(), 14.08, 1.5, 72, 0, -.7, 6, 0, 0).b(g.gri(), 13.4, .3, 70, 0, 8.55, 5, 0, 0);
    SB.c(g.kir(), 1.72, 1.82, 1.3, 8, 0, 20.6, 38).b(g.gri(), .2, 7, .2, 0, 21, 31, 0, 0).b(g.gri(), 3, .12, .12, 0, 23, 31, 0, 0);
    for (const sx of [-1, 1]) SB.b(W.cm('#e07b2a'), 1.2, .9, 3.4, sx * 5.9, 10.2, 27).b(g.ak(), .12, 1, .12, sx * 6.7, 9.2, -20, 0, 0);
    SB.end(); }
  { const ps = [[], [], []]; for (let sz = -40; sz < 26; sz += 13) for (let sx = -4; sx <= 4; sx += 2.8) for (let k = 0, n = 1 + Math.floor(R() * 2); k < n; k++) ps[Math.floor(R() * 3)].push([sehBox(T3, 2.44, 2.6, 12, 2.6, 0), at(sx, 9.8 + k * 2.6, sz)]);
    ps.forEach((p, i) => { if (p.length) W.mesh(mK[i], p, ship); }); }
  // vincin taşıdığı konteyner: araba + halatlar + konteyner
  const load = new T3.Group(); load.position.set(33, 24, 30); W.grp.add(load);
  W.mesh(mYuk, [[sehBox(T3, 2.6, 2.6, 12, 2.6, 0), at(0, 0, 0)]], load);
  const trolley = W.mesh(mKoyu, [[W.bx(4, 1.2, 4), at(0, 0, 0)]]); trolley.position.set(33, 29.6, 30);
  const cab = [[-1, -5], [1, -5], [-1, 5], [1, 5]].map(p => { const c = W.mesh(mKoyu, [[W.bx(.08, 1, .08), at(0, 0, 0)]], null, false); c.userData.o = p; return c; });
  W.renk(mDock, '#9c968c', .7); W.renk(mSu, '#2f7fb5', .9, .2); W.renk(mK[0], '#c8553a'); W.renk(mK[1], '#2f8f86'); W.renk(mK[2], '#d9a441'); W.renk(mK[3], '#3e6fb0'); W.renk(mK[4], '#c9c7bd'); W.renk(mGemi, '#27456b'); W.renk(mYuk, '#35609a'); W.renk(mKoyu, '#39424f', .8); W.renk(mDepo, '#b7a58c', .7); W.renk(mCati, '#8a5a48');
  { const mBulut = W.bulutM(); for (const p of [[190, 90, -220, 1.4], [260, 105, 40, 1.6], [170, 96, 250, 1.3], [-200, 110, -160, 1.4], [-180, 100, 200, 1.5], [40, 125, -380, 1.5]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk();
    for (const q of [[14, -60], [15.1, -61], [3, -72], [12, 62], [13.2, 63], [2, 76], [-3, -92], [-4.2, -93], [16, 110]]) W.kisi(H, q[0], 0, q[1], R() * 6);
    [[15.5, -220, 15.5, -48, 1.2], [15.5, 50, 15.5, 220, 1.1], [-5, 60, -5, 200, 1.3]].forEach((q, i) => W.yaya(H, q[0], 0, q[1], q[2], q[3], q[4], i * 41)); }
  W.yuzey('zemin', 'karaoke', [6, .06, 0], DN_Z, DN_X, 38, 9, 2, .3, {a: [[-30, 48, -30], [6, 0, 0]], b: [[-24, 38, -12], [5, 0, 4]], zl: .8}, {wp: 25, toz: mDock});
  W.yuzey('konteyner', 'sablon', [-8.64, 5.2, 0], DN_NZ, DN_Y, 30, 9, 3, 0, {a: [[18, 7, -20], [-8.7, 5.6, -3]], b: [[17, 8, 12], [-8.7, 5.6, 2]]}, {wp: 17});
  const sGemi = W.yuzey('gemi', 'karaoke', [-7.06, 3.6, -8], DN_Z, DN_Y, 30, 4.8, 2, .3, {a: [[-4, 6, 14], [26, 4, -2]], b: [[-7, 9, -9], [26, 4.5, -9]]}, {parent: ship, wp: 19});
  const sVinc = W.yuzey('vinc', 'karaoke', [1.34, 0, 0], DN_NZ, DN_Y, 10.6, 2.1, 2, .3, {a: [[20, -3, -12], [0, 0, 0]], b: [[19, 3.5, -14], [0, .5, 0]], zl: .6}, {parent: load, rel: load});
  W.yuzey('depo', 'boya', [-79, 12.56, 0], DN_NZ, DN_NX, 46, 24, 3, 0, {a: [[-40, 52, -6], [-78, 12, 0]], b: [[-44, 46, 6], [-78, 12, 0]]}, {wp: 26});
  W.tick(T => {
    // gemi satırından önce yanaşır, bitince açılır; vinç konteyneri satırdan önce rıhtımın üstüne getirir, satır boyunca indirir
    const g1 = sGemi.cur; ship.position.z = !g1 ? 75 : T < g1.t0 ? 75 * (1 - dnEo((T - (g1.t0 - 3.4)) / 3.2)) : T > g1.t1 + 1.2 ? -90 * Math.pow(clamp((T - g1.t1 - 1.2) / 4, 0, 1), 2) : 0;
    const v1 = sVinc.cur; load.position.x = v1 ? lerp(33, -4, dnSm((T - (v1.t0 - 3)) / 2.8)) : 33;
    load.position.y = v1 ? lerp(24, 1.32, dnSm((T - v1.t0) / Math.max(1.5, v1.t1 - v1.t0))) : 24;
    trolley.position.x = load.position.x;
    for (const c of cab){ const len = 29 - (load.position.y + 1.3); c.scale.y = len; c.position.set(load.position.x + c.userData.o[0], 29 - len / 2, 30 + c.userData.o[1]); }
  });
}

/* ================= STADYUM: saha, tribünler, skor tabelası, dev ekran, saha kenarı panoları, tribün pankartı ================= */
function dnStadyum(T3, W){
  const off = W.off;
  const mDis = W.mat(.08, .5, {roughness: 1}, null, true), mCim = W.mat(.06, .42, {roughness: 1}, null, true), mCim2 = W.mat(.09, .34, Object.assign({roughness: 1}, off(1)), null, true),
    mCizgi = W.mat(.06, .42, off(3), ['fg', .7], true), mT1 = W.mat(.2, .4), mT2 = W.mat(.24, .48), mKoyu = W.mat(.32, .8, {roughness: .6}), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true);
  W.flat(mDis, 900, 900, 0, -.02, 0); W.flat(mCim, 76, 113, 0, .01, 0);
  for (let i = 0; i < 14; i += 2) W.flat(mCim2, 68, 7.5, 0, .02, -48.75 + i * 7.5);
  const ln = (w, l, x, z) => W.flat(mCizgi, w, l, x, .03, z);
  ln(68, .3, 0, -52.5); ln(68, .3, 0, 52.5); ln(.3, 105, -34, 0); ln(.3, 105, 34, 0); ln(68, .3, 0, 0);
  for (const s of [-1, 1]){ ln(40, .3, 0, s * 36); ln(.3, 16.5, -20, s * 44.25); ln(.3, 16.5, 20, s * 44.25); ln(18, .3, 0, s * 47); ln(.3, 5.5, -9, s * 49.75); ln(.3, 5.5, 9, s * 49.75);
    W.M.kale(W.yap(0, 0, s * 52.6, s > 0 ? 0 : Math.PI)); }
  { const rg = new T3.RingGeometry(9, 9.3, 56); rg.rotateX(-Math.PI / 2); W.put(mCizgi, rg, 0, .03, 0); }
  for (let t = 0; t < 8; t++){ const h = 1.2 * (t + 1), m = t % 2 ? mT1 : mT2;
    W.box(m, 2, h, 96, 39 + 2 * t, h / 2, 0); W.box(m, 2, h, 96, -39 - 2 * t, h / 2, 0); W.box(m, 76, h, 2, 0, h / 2, 57.5 + 2 * t); W.box(m, 76, h, 2, 0, h / 2, -57.5 - 2 * t); }
  for (const p of [[-58, -76], [58, -76], [-58, 76], [58, 76]]) W.M.projektor(W.yap(p[0], 0, p[1], Math.atan2(p[0], p[1])), 34);
  for (const s of [-1, 1]){ W.box(mDis, 1.4, 12, 104, s * 55.6, 6, 0); W.box(mDis, 112.6, 12, 1.4, 0, 6, s * 74.2); }                              // dış duvar
  { const g = W.M, PB = W.yap(0, 0, 0), RK = [g.kir(), W.cm('#3e6fb0'), g.sari(), g.yesil(), g.ak()];
    for (const s of [-1, 1]){ for (let x = -30, k = 0; x <= 30; x += 10, k++) PB.b(RK[k % 5], 9.6, 1, .25, x, .5, s * 55.4, 0, 0);                  // kale arkası reklam panoları, köşe bayrakları, top
      for (const sx of [-1, 1]) PB.c(g.ak(), .03, .03, 1.5, 5, sx * 34, .75, s * 52.5).g(g.sari(), g.ucgen([[[sx * 34, 1.5, s * 52.5], [sx * 34, 1.1, s * 52.5], [sx * 34 + .5, 1.3, s * 52.5]]])); }
    PB.g(g.ak(), new T3.IcosahedronGeometry(.24, 1), 21, .26, 14); }
  for (const s of [-1, 1]){ W.box(mKoyu, 34, 11, 1, 0, 28, s * 77); W.box(mKoyu, 1, 23, 1, -12, 11.5, s * 77.4); W.box(mKoyu, 1, 23, 1, 12, 11.5, s * 77.4); }  // skor tabelası (kuzey), dev ekran (güney)
  W.box(mKoyu, .3, 1.5, 62, -36.7, .85, 0);                                                                                                         // saha kenarı ışıklı panoları
  const bTifo = W.banner([37.85, 1.71, 0], DN_Z, [-2, -1.2, 0], 54, 17, mKumas, null, 'yukari');
  W.renk(mDis, '#8f8b84', .6); W.renk(mCim, '#3f9a4c'); W.renk(mCim2, '#55ad58'); W.renk(mT1, '#3a67a8', .75); W.renk(mT2, '#c9c9c2', .6); W.renk(mKoyu, '#39424f', .8); W.renk(mKumas, '#c23b33');
  { const mBulut = W.bulutM(); for (const p of [[-190, 100, -230, 1.4], [170, 112, -260, 1.5], [230, 100, 90, 1.3], [-240, 108, 120, 1.5], [20, 125, 330, 1.6]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const H = W.halk(), R = W.R;   // tribünlerde seyirci (pankartın açıldığı doğu tribününün ortası boş), sahada oyuncular
    for (let t = 0; t < 8; t++){ const y = 1.2 * (t + 1);
      for (let z = -47; z <= 47; z += 1.05) for (const sd of [-1, 1]){ if ((sd > 0 && Math.abs(z) < 29.5) || R() > .72) continue; W.otur(H, sd * (39 + 2 * t + (R() - .5) * .5), y, z); }
      for (let x = -37; x <= 37; x += 1.05) for (const sd of [-1, 1]) if (R() < .72) W.otur(H, x, y, sd * (57.5 + 2 * t + (R() - .5) * .5)); }
    for (const q of [[0, 50.5], [0, -50.5], [-12, 30], [9, 26], [22, 17], [-25, 20], [-10, -28], [14, -33], [26, -18], [-24, -16], [3, 38], [-4, -40]]) W.kisi(H, q[0], .02, q[1], R() * 6, 1.05); }
  W.yuzey('saha', 'karaoke', [0, .15, 0], DN_X, DN_NZ, 46, 20, 2, .3, {a: [[0, 70, 92], [0, 0, 10]], b: [[0, 50, 64], [0, 0, 2]], zl: .6}, {toz: mCim});
  W.yuzey('skor', 'yanson', [0, 28, -76.44], DN_X, DN_Y, 30, 9, 2, 0, {a: [[0, 30, 22], [0, 27, -76]], b: [[2, 29, -20], [0, 28, -76]]});
  W.yuzey('tifo', 'karaoke', [45.08, 6.17, 0], DN_Z, [2, 1.2, 0], 46, 15, 2, .3, {a: [[-14, 34, -10], [46, 6, 0]], b: [[-26, 42, 8], [46, 6, 2]], zl: .75}, {ban: [bTifo], wp: 40});
  W.yuzey('reklam', 'kayan', [-36.5, .85, 0], DN_NZ, DN_Y, 17, 1.1, 1, .32, {a: [[-22, 2.2, -6], [-36.5, .9, 0]], b: [[-21, 2.6, 6], [-36.5, .9, 0]]}, {wp: 9});
  W.yuzey('ekran', 'lamel', [0, 28, 76.44], DN_NX, DN_Y, 30, 9, 2, 0, {a: [[0, 30, -22], [0, 27, 76]], b: [[-2, 29, 20], [0, 28, 76]]});
}

/* ================= OTOYOL: altı şerit, yön tabelası, yanında gidilen tır, yol yazısı, üst geçit afişi, yol kenarı panosu ================= */
function dnOtoyol(T3, W){
  const R = W.R, off = W.off, at = W.at;
  const mLevha = W.renk(W.mat(.07, .68), '#2f7d4f');
  const mYer = W.mat(.1, .2, {roughness: 1}, null, true), mYol = W.mat(.05, .5, {roughness: .85}, null, true), mCizgi = W.mat(.05, .5, off(3), ['fg', .5], true),
    mKaya = [W.mat(.2, .3, W.lp(), null, true), W.mat(.26, .42, W.lp(), null, true)], mKoyu = W.mat(.32, .8, {roughness: .6}), mKumas = W.mat(.07, .68, Object.assign({side: T3.DoubleSide}, off(2)), null, true),
    mDorse = W.mat(.07, .68), mAraba = [W.mat(0, 0, {roughness: .5}, ['fg', .55]), W.mat(.3, .7, {roughness: .5}), W.mat(0, 0, {roughness: .5}, ['ac', .7])];
  W.flat(mYer, 1200, 1200, 0, -.02, -190); W.flat(mYol, 24, 700, 0, .01, -190);
  for (const x of [-11.6, 11.6]){ W.flat(mCizgi, .25, 700, x, .03, -190); W.box(W.M.gri(), .1, .34, 700, x * 1.14, .72, -190); for (let z = 158; z > -538; z -= 4) W.box(W.M.gri(), .12, .75, .12, x * 1.14 + Math.sign(x) * .1, .37, z); }
  for (const x of [-8, -4, 0, 4, 8]) for (let z = 150; z > -530; z -= 9){ if (z < -190 && z > -212) continue; W.flat(mCizgi, .22, 4, x, .03, z); }
  for (let pz = 140; pz > -530; pz -= 24) for (const x of [-16, 16]){ if (x > 0 && pz < -100 && pz > -140) continue; W.M.lamba(W.yap(x, 0, pz), 8.6, x > 0 ? -1 : 1); }
  for (let i = 0; i < 90; i++){ const w = 10 + R() * 34, d = 10 + R() * 34, h = 5 + Math.pow(R(), 2) * 42, sd = R() < .5 ? -1 : 1;
    W.tepe(mKaya[i % 2], sd * (40 + w * .7 + R() * 170), -.6, 160 - R() * 720, w * .8, h * .75); }
  for (const x of [-13.6, 13.6]) W.box(mKoyu, .7, 13, .7, x, 6.5, -40);                    // yön tabelası (portal)
  W.M.kiris(W.yap(0, 13, -40), 27.9); W.box(mLevha, 20, 5.4, .4, 0, 9.8, -39.7);
  for (const dy of [-2.6, 2.6]) W.box(W.M.ak(), 19.6, .12, .06, 0, 9.8 + dy, -39.49); for (const dx of [-9.8, 9.8]) W.box(W.M.ak(), .12, 5.3, .06, dx, 9.8, -39.49);
  W.box(mKoyu, 70, 1.4, 9, 0, 12.7, -300); for (const x of [-14, 14, -30, 30]) W.box(mKoyu, 1.4, 12, 1.4, x, 6, -300);   // üst geçit
  for (const z of [-304.3, -295.7]){ W.box(W.M.gri(), 70, .08, .08, 0, 14.5, z); for (let x = -35; x <= 35; x += 2.5) W.box(W.M.gri(), .08, 1.1, .08, x, 13.95, z); }
  W.box(mKoyu, 16.6, 7, .4, 22, 9, -120.2); for (const dx of [-5, 5]) W.box(mKoyu, .5, 5.6, .5, 22 + dx, 2.8, -120.4);    // yol kenarı panosu
  W.box(W.M.gri(), 16.6, .1, .9, 22, 5.4, -119.7); for (const dx of [-5, 0, 5]){ W.box(mKoyu, .08, .08, 1.3, 22 + dx, 12.7, -119.5); W.box(W.M.isik(), .6, .12, .3, 22 + dx, 12.62, -118.9); }
  const bGecit = W.banner([0, 11.9, -295.4], DN_X, DN_Y, 20, 6.2, mKumas, mKoyu, 'asagi');
  const truck = new T3.Group(); truck.position.set(-10, 0, -480); W.grp.add(truck);
  W.mesh(mDorse, [[W.bx(2.6, 3.5, 13), at(0, 2.65, 2)]], truck); W.M.tirEk(W.yap(truck), mAraba[1]).end();
  const cars = []; mAraba.push(W.cm('#c8453a'), W.cm('#e3b23c'), W.cm('#eef0f2', .8));
  [[-6, 40, 22], [-2, -90, 19], [2, -230, 24], [-6, -340, 20], [2, 100, 26], [-2, -430, 23]].forEach((c, i) => {
    const m = new T3.Group(); W.grp.add(m); (i === 3 ? W.M.van : W.M.oto)(W.yap(m), mAraba[i % mAraba.length]).end(); m.position.x = c[0]; cars.push({m, z0: c[1], v: c[2]}); });
  W.renk(mYer, '#b9a26e', .7); W.renk(mYol, '#59606b', .7); W.renk(mKaya[0], '#7f9a5a', .8); W.renk(mKaya[1], '#9a8a5c', .8); W.renk(mKoyu, '#39424f', .8); W.renk(mKumas, '#2f7d4f'); W.renk(mDorse, '#c8553a'); W.renk(mAraba[1], '#3e6fb0', .9, .3);
  { const mBulut = W.bulutM(); for (const p of [[-180, 95, -330, 1.4], [160, 110, -420, 1.6], [220, 100, -120, 1.3], [-230, 108, -60, 1.5], [10, 125, -560, 1.7], [-120, 115, 120, 1.3]]) W.bulut(mBulut, p[0], p[1], p[2], p[3]); }
  { const mGovde = W.renk(W.mat(.3, .6, W.lp()), '#7a5a3c'), mYap = W.renk(W.mat(.13, .45, W.lp()), '#4f9a4a', .9, .25), H = W.halk();
    for (let z = 130; z > -520; z -= 17) for (const sd of [-1, 1]){ if (R() < .35 || (sd > 0 && z < -84 && z > -146)) continue; W.agac(mGovde, mYap, sd * (22 + R() * 9), 0, z + R() * 8, .8 + R() * .7); }
    for (let i = 0; i < 26; i++) W.kaya(mKaya[1], (R() < .5 ? -1 : 1) * (19 + R() * 14), 0, 140 - R() * 660, .5 + R() * 1.2);
    for (const x of [-21, -19.6, -6, 8.5, 9.8, 24]) W.kisi(H, x, 13.4, -299 - R() * 2.4, R() * 6); }   // üst geçitte yürüyenler
  for (const q of [[14.8, 60], [-14.8, -160], [14.8, -380], [-14.8, -470]]){ const g = W.M; W.yap(q[0], 0, q[1]).c(g.gri(), .05, .05, 2.6, 5, 0, 1.3, 0).c(g.kir(), .56, .56, .05, 12, 0, 2.9, 0, 'z').c(g.ak(), .42, .42, .07, 12, 0, 2.9, 0, 'z'); }   // hız levhaları
  W.yuzey('tabela', 'yanson', [0, 9.8, -39.46], DN_X, DN_Y, 18, 4.6, 2, 0, {a: [[6, 3, 30], [0, 9, -40]], b: [[6, 3.4, -8], [0, 10.5, -40]]});
  const sTir = W.yuzey('tir', 'karaoke', [1.34, 2.65, 2], DN_NZ, DN_Y, 11.6, 2.8, 2, .3, {a: [[19, 3.2, 4], [1.3, 2.6, 0]], b: [[18, 4.5, -4], [1.3, 2.8, -1]]}, {parent: truck, rel: truck, wp: 9});
  W.yuzey('asfalt', 'karaoke', [2.5, .06, -201], DN_X, DN_NZ, 18, 9, 2, .3, {a: [[4, 30, -172], [0, 0, -200]], b: [[0, 54, -186], [0, 0, -206]], zl: .5}, {toz: mYol});
  W.yuzey('gecit', 'karaoke', [0, 8.8, -295.34], DN_X, DN_Y, 18, 5.2, 2, .3, {a: [[4, 5, -250], [0, 8.6, -296]], b: [[3, 6, -262], [0, 8.6, -296]]}, {ban: [bGecit], wp: 14});
  W.yuzey('pano', 'lamel', [22, 9, -119.94], DN_X, DN_Y, 14.6, 5.8, 2, 0, {a: [[8, 4, -92], [22, 9, -120]], b: [[9, 4.5, -104], [22, 9, -120]]});
  W.tick((T, ct) => {
    // tır satırı boyunca sabit hızla gider (kamera yanında); öbür araçlar yolu baştan sona dolaşır
    const t1 = sTir.cur; truck.position.z = t1 ? clamp(-60 - 16 * (T - t1.t0), -480, 60) : -480;
    for (const c of cars){ const z = (((c.z0 - ct * c.v) % 680) - 680) % 680 + 150; c.m.position.z = z; c.m.visible = !t1 || Math.abs(z - truck.position.z) > 34; } // tırın yanında kameranın önü açık kalır
  });
}

/* ================= METRO: peron, karşı duvar, asılı sefer panosu, gelen tren, peron zemini, ışıklı şerit ================= */
function dnMetro(T3, W){
  const off = W.off, at = W.at; W.sun = [-4, 40, 6]; W.fogD = .011; W.lift = 0; W.shadow = 40; W.gok = false;
  const karo = dnTex(T3, q => { q.strokeStyle = '#c4c4c4'; q.lineWidth = 6; q.strokeRect(0, 0, 256, 256); });
  const mPeron = W.mat(.06, .44, {map: karo, roughness: .8}), mRay = W.mat(.05, .52, {roughness: 1}, null, true), mDuvar = W.mat(.18, .12, {map: karo}), mTavan = W.mat(.22, .3, {}, null, true),
    mKoyu = W.mat(.32, .8, {roughness: .6}), mTunel = W.mat(.04, .62, {}, null, true), mIsik = W.mat(0, 0, {}, ['fg', .9], true), mSari = W.mat(.12, .22, off(3), ['ac', .8], true),
    mTren = W.mat(.07, .68, {roughness: .5}), mCam = W.mat(0, 0, {roughness: .3}, ['fg', .5]), mSerit = W.mat(0, 0, {}, ['ac', .75]);
  W.put(mPeron, W.tbox(10, 1.2, 160, 1.25), 5, -.6, 0);
  W.flat(mRay, 6.4, 560, 13.2, -1.2, 0); for (const x of [12.3, 13.7]) W.box(mKoyu, .12, .14, 560, x, -1.12, 0);
  W.put(mDuvar, W.tbox(.4, 7.9, 160, 1.25), 16.6, 2.75, 0); W.put(mDuvar, W.tbox(.4, 6.7, 160, 1.25), -.2, 3.35, 0);
  W.box(mTavan, 17.2, .4, 160, 8.2, 6.9, 0);
  for (const s of [-1, 1]){                                                                    // tünel: peronun iki ucundan öteye kapalı tüp
    W.box(mTunel, 10.2, 6.9, .4, 5, 3.45, s * 80.2); W.box(mTunel, .4, 6, 200, 9.9, 1.8, s * 180); W.box(mTunel, .4, 6, 200, 16.6, 1.8, s * 180); W.box(mTunel, 7, .4, 200, 13.2, 4.9, s * 180);
  }
  for (let z = -75; z <= 75; z += 10){ W.box(mIsik, .5, .08, 6, 5, 6.66, z); if (Math.abs(z + 55) > 9) W.box(mKoyu, .3, 6.7, .5, .18, 3.35, z + 5); }
  W.flat(mSari, .5, 160, 9.3, .02, 0);
  for (const z of [-66, -18, 44, 62]) W.M.bank(W.yap(.75, 0, z), 3.2);                                                        // banklar, otomatlar, çöp kutuları, duvar amblemleri
  W.M.otomat(W.yap(.55, 0, -72), '#c23b33'); W.M.otomat(W.yap(.55, 0, 54), '#3e6fb0'); for (const z of [-60, 38, 70]) W.M.cop(W.yap(.6, 0, z));
  for (const z of [-62, -32, 32, 62]){ const g = W.M; W.yap(16.38, 4.9, z).c(g.kir(), .75, .75, .06, 14, 0, 0, 0, 'x').b(g.ak(), .1, .32, 1.9, -.02, 0, 0, 0, 0); }
  W.box(mKoyu, 6, 1.8, .25, 5, 4.6, 20.14); for (const dx of [-2.4, 2.4]) W.box(mKoyu, .08, 1.4, .08, 5 + dx, 6.1, 20.14);        // asılı sefer panosu
  W.box(mKoyu, .2, 1.4, 12.8, .1, 4.2, -50);                                                                                         // ışıklı şerit
  // tren: üç vagon; yazı orta vagonun pencere altı bandında
  const train = new T3.Group(); train.position.set(13.2, 0, -260); W.grp.add(train);
  { const body = [], cam = [], ser = [];
    for (const dz of [-19.4, 0, 19.4]){ body.push([W.bx(2.9, 3.9, 18.6), at(0, 1.05, dz)]); cam.push([W.bx(2.94, .85, 16), at(0, 2, dz)]); ser.push([W.bx(2.93, .12, 18.6), at(0, 1.38, dz)]); }
    for (const dz of [-19.4, 0, 19.4]) body.push([W.yamuk(2.9, .45, 18.6, .7, .98), at(0, 3.2, dz)]);
    for (const sg of [-1, 1]){ body.push([W.kama(2.9, 3.9, 2.6, .55, sg, .35), at(0, 1.05, sg * 30)]); cam.push([W.bx(1.9, 1, .1), at(0, 2.05, sg * 30.9)]); }
    W.mesh(mTren, body, train); W.mesh(mCam, cam, train, false); W.mesh(mSerit, ser, train, false);
    const TB = W.yap(train); for (const dz of [-19.4, 0, 19.4]) for (const sx of [-1, 1]) for (const k of [-5.6, 5.6]) W.M.kapi(TB, sx * 1.475, .9, dz + k, 2.5);     // kapılar, farlar
    for (const sg of [-1, 1]) for (const sx of [-1, 1]) TB.b(W.M.isik(), .34, .2, .06, sx * .5, .1, sg * 31.32, 0, 0);
    TB.end(false); }
  W.renk(mPeron, '#b5aea3', .6); W.renk(mRay, '#5a5048'); W.renk(mDuvar, '#d9cdb4', .6); W.renk(mTavan, '#8a8f96', .6); W.renk(mKoyu, '#39424f', .8); W.renk(mTunel, '#2e3238', .6); W.renk(mTren, '#c23b33');
  { const H = W.halk(), R = W.R;
    for (const q of [[2.2, 44], [2.4, 62.6], [6.5, 30], [7.3, 31], [4, 52], [8.2, 68], [3, 72], [2.2, -66], [6.8, -70], [7.6, -62], [4.4, -74]]) W.kisi(H, q[0], 0, q[1], R() * 6);
    W.yaya(H, 7.6, 0, 26, 7.6, 76, 1.1, 5); W.yaya(H, 3.4, 0, 74, 3.4, 28, .9, 60); }
  W.yuzey('karo', 'boya', [16.38, 3.1, 0], DN_Z, DN_Y, 14, 4.2, 3, 0, {a: [[2, 2.2, -6], [16, 3, 0]], b: [[2.5, 2.6, 4], [16, 3, 0]], zl: 1.2}, {wp: 8.4});
  W.yuzey('sefer', 'lamel', [5, 4.6, 20], DN_NX, DN_Y, 5.5, 1.45, 2, 0, {a: [[5, 2, 5], [5, 4.5, 20]], b: [[5, 2.2, 9], [5, 4.5, 20]]});
  const sTren = W.yuzey('tren', 'kayan', [-1.47, .5, 0], DN_Z, DN_Y, 9, 1.2, 1, .3, {a: [[3, 1.8, -5], [11.6, .7, 0]], b: [[3.5, 2, 5], [11.6, .7, 0]], zl: 1.15}, {parent: train, wp: 6.4});
  W.yuzey('peron', 'damga', [5.5, .04, -30], DN_NX, DN_Z, 7, 5, 4, 0, {a: [[5.5, 5.6, -33.5], [5.5, 0, -30]], b: [[5.5, 5.2, -32], [5.5, 0, -29.5]], roll: [.15, -.05], zl: 1.5}, {wp: 3.3, toz: mPeron});
  W.yuzey('serit', 'kayan', [.22, 4.2, -50], DN_NZ, DN_Y, 8, 1.05, 1, .32, {a: [[8, 2.2, -46], [0, 4.2, -50]], b: [[8.5, 2.4, -54], [0, 4.2, -50]]}, {wp: 6});
  W.tick(T => {
    // tren satırından önce tünelden gelip durur, satır bitince öbür tünele girer
    const c = sTren.cur; train.position.z = !c ? -260 : T < c.t0 ? -260 * (1 - dnEo((T - (c.t0 - 3.6)) / 3.4)) : T > c.t1 + 1 ? 260 * Math.pow(clamp((T - c.t1 - 1) / 3.6, 0, 1), 2) : 0;
  });
}
