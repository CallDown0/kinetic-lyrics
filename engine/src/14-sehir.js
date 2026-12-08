/* ---------- 3D mekân sahneleri (arka plan 'sehir', 'liman', 'stadyum', 'otoyol', 'metro' + satır stili 'sehir') ----------
   Tek renkli (temanın zemin renginin tonları) mekânlar. Sözler 2D tuvalde ya da yazı katmanında değil, mekânın yüzeylerinde
   durur: asfaltta, duvardaki afişte, konteynerde, skor tabelasında, tırın dorsesinde, metro vagonunda… Mekânların kendisi
   14-sehir-dunyalar.js'te kurulur; bu dosya hepsinin ortak işleyişidir:
   - Yüzey: yazının durduğu dikdörtgen (merkez, okuma yönü, yukarı yönü, alan) + kelimelerin geliş biçimi (an) + kameranın o yüzeye
     baktığı durak (a → b: durakta kalınan sürede yavaşça izlenen yol). Yüzey hareketli bir nesnedeyse (uçak, tır, otobüs) durak
     o nesneye göre verilir, kamera onunla birlikte gider.
   - Geliş biçimleri: karaoke (yazı yerinde durur, söylenen kelime parlar), sablon (kelime söylenince basılır), lamel (dönerek gelir),
     boya (soldan sağa rulo), damga (büyükten küçülerek basılır), kayan (tek satır kayar, söylenen kelime ortada), yanson (ışıklı
     tabela gibi kırpışarak yanar). Afişli yüzeylerde kumaş açılır: asagi (çatıdan iner), yukari (tribüne serilir), kepenk (kalkar).
   - Yüzey sırası şarkıya göre karışıktır (şarkının anahtarından tohumlanır: aynı şarkıda hep aynı sıra, sarınca değişmez).
   - Kamera satır başlamadan hemen önce o satırın yüzeyinin karşısında olur; duraklar arasında yay çizerek uçar (metroda düz gider).
     Satırlar çok sıksa kamera yerinde kalır, aynı yüzeydeki yazı değişir.
   Her şey şarkı saatinden (T) hesaplanır: sarma, duraklatma ve uykudan dönüş kendiliğinden doğru olur.
   Diğer 3D sahnelerden farkı: kendi kamerasını kullanır (sözlerin kamerasını izlemez) ve ışıkla gölgelendirilir.
   Mekânlar ilk seçildiklerinde kurulur (açılışta yalnız boş kabukları vardır). */
const SEH = {W: {}, cur: null, plan: null, wref: null, fkey: '', ct: 0, snap: false, port: false, veil: 0, mixRef: null, mixKey: '', mixA: [], mixBase: null, mixV: [], swRef: null, sw: [], autoKey: null, autoL: null, ana: 0, anaV: 0};
const SEH_KINDS = ['sehir', 'liman', 'stadyum', 'otoyol', 'metro', 'sahil', 'carsi', 'gar', 'sahne'];

// Otomatik mekân (arka plan 'mekan'): şarkının temposuna (saniyede kelime) göre üçlü bir takım seçilir; hızlı şarkılar konser
// sahnesi / stadyum / otoyol, ağır şarkılar sahil / liman / gar, ortalar şehir / çarşı / metro. Takımın hangisinden başlanacağı
// şarkının anahtarından gelir (aynı şarkı hep aynı mekânda açılır); art arda iki şarkı aynı mekânda açılmaz.
const SEH_TAKIM = [['sahne', 'stadyum', 'otoyol'], ['sehir', 'carsi', 'metro'], ['sahil', 'liman', 'gar']];
function sehAuto(){
  if (SEH.autoKey === M.key && SEH.autoL) return SEH.autoL;
  if (mode !== 'lyrics' || !words.length) return SEH.autoL || SEH_TAKIM[1];
  const wps = words.length / Math.max(1, words[words.length - 1].t - words[0].t), g = SEH_TAKIM[wps >= 2.4 ? 0 : wps < 1.5 ? 2 : 1];
  let i = strHash(M.key || '') % 3; if (SEH.autoL && g[i] === SEH.autoL[0]) i = (i + 1) % 3;
  SEH.autoKey = M.key; SEH.autoL = [g[i], g[(i + 1) % 3], g[(i + 2) % 3]];
  return SEH.autoL;
}
// Otomatik mekânda değişim anları: ana sahne bölümünün ortası. O sırada sis kapalıdır ve değişim anında iyice bastırır;
// kamera yeni mekânda, sıradaki satırın yüzeyine giden yolun ortasından devam eder. Sisin tam kapalı kaldığı süre 3 sn'den
// kısaysa (ya da karışık düzen kapalıysa) mekân değişmez.
function sehSwaps(){
  sehMix(); if (SEH.swRef === SEH.mixV) return SEH.sw;
  SEH.swRef = SEH.mixV; SEH.sw = SEH.mixV.filter(q => q.b < 1e8 && q.f0 - q.r1 >= 3).map(q => (q.r1 + q.f0) / 2);
  return SEH.sw;
}
// bu andaki mekân: elle seçildiyse o; otomatikte takımın o bölüme düşen üyesi (bkz. sehSwaps)
function sehKindAt(T){
  if (S.bg3 !== 'mekan') return S.bg3;
  const L = sehAuto(); let n = 0;
  if (mode === 'lyrics' && words.length) for (const t of sehSwaps()){ if (T >= t) n++; else break; }
  return L[n % 3];
}
function sehirOn(){ return mode === 'lyrics' && (SEH_KINDS.includes(S.bg3) || S.bg3 === 'mekan') && !!(window.TT && window.KKFONTS) && bg3Init() && !B3.lost; }

// açılışta: her mekân için boş bir grup + ortak ışık, sis ve yazı malzemesi
function sehShells(T3){
  const out = {};
  for (const k of SEH_KINDS){ const grp = new T3.Group(); out[k] = grp; SEH.W[k] = {k, grp, built: false, surf: [], mats: [], ticks: [], sun: [-30, 55, 38], fogD: .0052, lift: 1, shadow: 62}; }
  const env = SEH.env = new T3.Group(); env.visible = false; B3.scene.add(env);
  SEH.hemi = new T3.HemisphereLight(0xffffff, 0x000000, 1.9); env.add(SEH.hemi);
  const sun = SEH.sun = new T3.DirectionalLight(0xffffff, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 260; sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 3; env.add(sun); env.add(sun.target);
  SEH.fog = new T3.FogExp2(0, .0052);
  SEH.tm = new T3.MeshBasicMaterial({side: T3.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6});
  SEH.pa = {p: new T3.Vector3(), l: new T3.Vector3(), roll: 0, zl: 1}; SEH.pb = {p: new T3.Vector3(), l: new T3.Vector3(), roll: 0, zl: 1};
  SEH.tc = new T3.Color();
  return out;
}

// zemin taneleri: saydamlık dokusu (yazının üstüne serpilen toz, kum, çakıl)
function sehGrain(T3){
  if (SEH.grain) return SEH.grain;
  const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), R = rngFrom(977);
  q.fillStyle = '#000'; q.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3400; i++){ const x = R() * 256, y = R() * 256, r = .45 + R() * R() * 1.1, v = Math.round(110 + R() * 145); q.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]){ q.beginPath(); q.ellipse(x + ox, y + oy, r, r * (.5 + R() * .5), R() * 3, 0, 6.3); q.fill(); } }
  const t = new T3.CanvasTexture(c); t.wrapS = t.wrapT = T3.RepeatWrapping; t.colorSpace = T3.NoColorSpace; return SEH.grain = t;
}
// kenarları pahlı kutu (low-poly yumuşak görünüm): 6 yüz + 12 kenar şeridi + 8 köşe üçgeni, düz gölgeleme için köşeler yüz başına ayrı.
// tile verilirse yan yüzlerin dokusu boyuta göre tekrar eder (pencere sıraları, karolar), üst-alt ve pah yüzleri düz kalır
function sehBox(T3, w, h, d, tile, r){
  const mn = Math.min(w, h, d);
  if (r == null) r = mn < .14 ? 0 : Math.min(tile ? .35 : .5, mn * (tile ? .08 : .17));
  const a = w / 2, b = h / 2, c = d / 2, P = [], N = [], U = [];
  const tri = (p, q, t, uv) => {
    const e1 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], e2 = [t[0] - p[0], t[1] - p[1], t[2] - p[2]];
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
    let L = [p, q, t], V = uv;
    if (n[0] * (p[0] + q[0] + t[0]) + n[1] * (p[1] + q[1] + t[1]) + n[2] * (p[2] + q[2] + t[2]) < 0){ L = [p, t, q]; V = [uv[0], uv[2], uv[1]]; n = [-n[0], -n[1], -n[2]]; }
    for (let i = 0; i < 3; i++){ P.push(L[i][0], L[i][1], L[i][2]); N.push(n[0], n[1], n[2]); U.push(V[i][0], V[i][1]); }
  };
  const quad = (p0, p1, p2, p3, u0, u1, u2, u3) => { tri(p0, p1, p2, [u0, u1, u2]); tri(p0, p2, p3, [u0, u2, u3]); };
  const px = (x, y, z) => [x * a, y * (b - r), z * (c - r)], py = (x, y, z) => [x * (a - r), y * b, z * (c - r)], pz = (x, y, z) => [x * (a - r), y * (b - r), z * c];
  const F = [.004, .004], ru = k => tile ? Math.max(1, Math.round(k / tile)) : 1, rv = ru(h);
  for (const s of [-1, 1]){
    { const k = ru(d); quad(px(s, -1, -1), px(s, -1, 1), px(s, 1, 1), px(s, 1, -1), [0, 0], [k, 0], [k, rv], [0, rv]); }
    { const k = ru(w); quad(pz(-1, -1, s), pz(1, -1, s), pz(1, 1, s), pz(-1, 1, s), [0, 0], [k, 0], [k, rv], [0, rv]); }
    if (tile) quad(py(-1, s, -1), py(1, s, -1), py(1, s, 1), py(-1, s, 1), F, F, F, F); else quad(py(-1, s, -1), py(1, s, -1), py(1, s, 1), py(-1, s, 1), [0, 0], [1, 0], [1, 1], [0, 1]);
  }
  if (r > 0) for (const i of [-1, 1]) for (const j of [-1, 1]){
    quad(px(i, j, 1), px(i, j, -1), py(i, j, -1), py(i, j, 1), F, F, F, F);
    quad(px(i, 1, j), px(i, -1, j), pz(i, -1, j), pz(i, 1, j), F, F, F, F);
    quad(py(1, i, j), py(-1, i, j), pz(-1, i, j), pz(1, i, j), F, F, F, F);
    for (const k of [-1, 1]) tri(px(i, j, k), py(i, j, k), pz(i, j, k), [F, F, F]);
  }
  const g = new T3.BufferGeometry();
  g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(U, 2));
  return g;
}
// ton rengine doğal renk verir: renk tonu ve doygunluk doğal renkten, açıklık (yazının okunması için) tondan gelir; kl > 0 ise açıklık da doğal renge yaklaşır
function sehTint(tone, col, k, kl){
  const H = h => { const r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
    if (!d) return [0, 0, l]; const s = d / (1 - Math.abs(2 * l - 1)); let hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(hh * 60 + 360) % 360, s, l]; };
  const A = H(tone), B = H(col), hh = B[1] < .04 ? A[0] : B[0], ss = clamp(B[1] * (.55 + .45 * k), 0, 1), l = clamp(lerp(A[2], B[2], kl || 0), .16, .72);   // çok açık ya da çok koyu temada renk kaybolmasın
  const c = (1 - Math.abs(2 * l - 1)) * ss, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = l - c / 2, q = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
  const out = '#' + q.map(v => Math.round(clamp(v + m, 0, 1) * 255).toString(16).padStart(2, '0')).join('');
  return mixHex(tone, out, k);
}

// aynı malzemeli parçaları tek geometride birleştirir (yüzlerce bina tek çizim çağrısı)
function sehMerge(T3, list){
  let nv = 0, ni = 0;
  for (const [gm] of list){ nv += gm.attributes.position.count; ni += gm.index ? gm.index.count : gm.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  const v = new T3.Vector3(), nm = new T3.Matrix3(); let vo = 0, io = 0;
  for (const [gm, m] of list){
    const p = gm.attributes.position, n = gm.attributes.normal, u = gm.attributes.uv; nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++){
      v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(pos, (vo + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(nor, (vo + i) * 3);
      if (u){ uv[(vo + i) * 2] = u.getX(i); uv[(vo + i) * 2 + 1] = u.getY(i); }
    }
    if (gm.index) for (let i = 0; i < gm.index.count; i++) idx[io++] = gm.index.getX(i) + vo; else for (let i = 0; i < p.count; i++) idx[io++] = vo + i;
    vo += p.count; gm.dispose();
  }
  const o = new T3.BufferGeometry();
  o.setAttribute('position', new T3.BufferAttribute(pos, 3)); o.setAttribute('normal', new T3.BufferAttribute(nor, 3)); o.setAttribute('uv', new T3.BufferAttribute(uv, 2));
  o.setIndex(new T3.BufferAttribute(idx, 1));
  return o;
}

// mekânı kurar: kurucuya (dnSehir, dnLiman…) yardımcıları verir, sonunda aynı malzemeli parçaları birleştirir
function sehBuild(W){
  const T3 = window.THREE, grp = W.grp;
  B3.r.shadowMap.enabled = true; B3.r.shadowMap.type = T3.PCFSoftShadowMap;
  W.R = rngFrom(11 + strHash(W.k));
  W.off = k => ({polygonOffset: true, polygonOffsetFactor: -k, polygonOffsetUnits: -k});
  W.at = (x, y, z, ry) => { const m = new T3.Matrix4(); if (ry) m.makeRotationY(ry); return m.setPosition(x, y, z); };
  // malzeme: renk tarifiyle. kD: koyu temada yazı rengine karışım, kL: diğerlerinde yazı renginden uzağa karışım;
  // mix: ['fg' | 'ac', oran] o tonun üstüne yazı ya da vurgu rengi karıştırır. noCast: gölge düşürmez (zemin, çizgi, kumaş)
  W.mat = (kD, kL, o, mix, noCast) => { const m = new T3.MeshStandardMaterial(Object.assign({roughness: .9, metalness: 0}, o)); m.userData.L = []; m.userData.noCast = !!noCast; W.mats.push({m, kD, kL, mix}); return m; };
  W.putM = (m, gm, mtx) => { m.userData.L.push([gm, mtx]); };
  W.put = (m, gm, x, y, z, ry) => W.putM(m, gm, W.at(x, y, z, ry));
  W.bx = (w, h, d, r) => sehBox(T3, w, h, d, 0, r);
  // yapılar (bina, duvar, tribün, konteyner…) keskin kenarlı kalır; yalnız küçük nesnelerin kenarı hafif pahlıdır
  W.box = (m, w, h, d, x, y, z, ry) => W.put(m, W.bx(w, h, d, Math.max(w, h, d) > 6 ? 0 : Math.min(.1, Math.min(w, h, d) * .12)), x, y, z, ry);
  // doğal renk: malzemenin tonuna renk verir (ayar: mekanrenk). k: renk oranı, kl: açıklığın da doğal renge yaklaşma oranı (yazı taşıyan yüzeyde 0)
  W.renk = (m, col, k, kl) => { const q = W.mats.find(x => x.m === m); if (q){ q.col = col; q.ck = k == null ? .85 : k; q.cl = kl || 0; } return m; };
  W.lp = o => Object.assign({flatShading: true, roughness: 1}, o);
  // low-poly parçalar. kisi: ayakta insan (m: [gövde, bacak, ten]), agac, kaya, bulut, tepe
  // low-poly biçimler: yamuk (üstü daralan kutu), kama (bir ucuna doğru sivrilen kutu: burun, pruva), teker
  const sek = (g, fn) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++){ const v = fn(p.getX(i), p.getY(i), p.getZ(i)); p.setXYZ(i, v[0], v[1], v[2]); } g.computeVertexNormals(); return g; };
  W.yamuk = (w, h, d, kx, kz, r) => sek(sehBox(T3, w, h, d, 0, r), (x, y, z) => { const t = (y + h / 2) / h; return [x * lerp(1, kx, t), y, z * lerp(1, kz == null ? 1 : kz, t)]; });
  W.kama = (w, h, d, k, dir, lift, r) => sek(sehBox(T3, w, h, d, 0, r), (x, y, z) => { const t = dir < 0 ? (d / 2 - z) / d : (z + d / 2) / d; return [x * lerp(1, k, t), y < 0 && lift ? y * (1 - lift * t) : y, z]; });
  W.teker = (r, w) => { const g = new T3.CylinderGeometry(r, r, w, 8); g.rotateZ(Math.PI / 2); return g; };
  // otomobil: gövde, camlı kabin, tekerler. yan: true ise boyu x ekseninde. {g: gövde, c: cam, k: koyu} parça listeleri döner
  W.oto = (yan, van) => {
    const o = {g: [], c: [], k: []}, P = (L, g, x, y, z) => { if (yan){ g.rotateY(Math.PI / 2); L.push([g, W.at(z, y, -x)]); } else L.push([g, W.at(x, y, z)]); };
    if (van){ P(o.g, W.bx(2, 1.9, 4.6), 0, 1.5, 1.2); P(o.g, W.bx(2, .9, 2), 0, 1, -2.2); P(o.c, W.yamuk(1.9, .9, 1.7, .9, .7), 0, 1.9, -2.1);
      for (const x of [-.98, .98]) for (const z of [-2.2, 2.2]) P(o.k, W.teker(.46, .34), x, .46, z); return o; }
    P(o.g, W.bx(1.9, .62, 4.3), 0, .68, 0); P(o.g, W.kama(1.8, .3, 1.2, .8, -1), 0, 1.02, -1.55); P(o.c, W.yamuk(1.74, .6, 2.3, .8, .66), 0, 1.28, .25); P(o.g, W.bx(1.36, .07, 1.5, .02), 0, 1.6, .25);
    for (const x of [-.94, .94]) for (const z of [-1.35, 1.4]) P(o.k, W.teker(.37, .3), x, .37, z);
    return o;
  };
  // kırma çatı: taban w x d, yükseklik h; mahya uzun kenar boyunca, uçları içeri çekik
  W.cati = (m, w, d, h, x, y, z, ry, ins) => {
    const lz = d >= w, a = (lz ? w : d) / 2, b = (lz ? d : w) / 2, e = b - (ins == null ? Math.min(b * .5, a * .8) : ins), P = [];
    const V = (u, yy, v) => lz ? [u, yy, v] : [v, yy, u], c = [0, h * .3, 0];
    const tri = (p, q, t) => { const n = [(q[1] - p[1]) * (t[2] - p[2]) - (q[2] - p[2]) * (t[1] - p[1]), (q[2] - p[2]) * (t[0] - p[0]) - (q[0] - p[0]) * (t[2] - p[2]), (q[0] - p[0]) * (t[1] - p[1]) - (q[1] - p[1]) * (t[0] - p[0])];
      const out = n[0] * (p[0] - c[0]) + n[1] * (p[1] - c[1]) + n[2] * (p[2] - c[2]) >= 0; for (const k of (out ? [p, q, t] : [p, t, q])) P.push(k[0], k[1], k[2]); };
    const A = V(-a, 0, -b), B = V(a, 0, -b), C = V(a, 0, b), D = V(-a, 0, b), E = V(0, h, -e), F = V(0, h, e);
    tri(A, D, F); tri(A, F, E); tri(B, C, F); tri(B, F, E); tri(A, B, E); tri(D, C, F);
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); g.setAttribute('uv', new T3.Float32BufferAttribute(new Float32Array(P.length / 3 * 2).fill(.004), 2));
    W.put(m, g, x, y, z, ry); return g;
  };
  W.halk = () => ({g: ['#3e6fb0', '#d0a040', '#c0503e', '#3f9a7a', '#e8e0d0'].map((c, i) => W.renk(W.mat(.16 + i * .04, .2 + i * .1, W.lp()), c, .9, .3)), b: W.renk(W.mat(.3, .7, W.lp()), '#2f3540'), t: W.renk(W.mat(.36, .1, W.lp()), '#e0b090', .9, .4)});
  W.kisi = (H, x, y, z, ry, s, put) => {
    s = s || .92 + W.R() * .18; const mg = H.g[Math.floor(W.R() * H.g.length)], base = W.at(x, y, z, ry || 0);
    const P = (mm, gm, lx, ly, lz) => { gm.scale(s, s, s); const mt = base.clone().multiply(new T3.Matrix4().makeTranslation(lx * s, ly * s, lz * s)); if (put) put(mm, gm, mt); else W.putM(mm, gm, mt); };
    for (const dx of [-.11, .11]) P(H.b, new T3.CylinderGeometry(.1, .08, .82, 5), dx, .41, 0);
    P(mg, new T3.CylinderGeometry(.17, .25, .72, 6), 0, 1.16, 0);
    for (const dx of [-.29, .29]){ const g = new T3.CylinderGeometry(.065, .055, .62, 4); g.rotateZ(dx * .5); P(mg, g, dx, 1.14, 0); }
    P(H.t, new T3.IcosahedronGeometry(.17, 0), 0, 1.72, 0);
  };
  // oturan / kalabalıktaki insan: gövde + baş
  W.otur = (H, x, y, z) => { const mg = H.g[Math.floor(W.R() * H.g.length)]; W.put(mg, new T3.CylinderGeometry(.19, .27, .7, 5), x, y + .35, z, W.R() * 6); W.put(H.t, new T3.IcosahedronGeometry(.17, 0), x, y + .88, z); };
  // yürüyen insan: iki nokta arasında gider gelir
  W.yaya = (H, x0, y, z0, x1, z1, v, ph) => {
    const L = new Map(), gq = new T3.Group(); grp.add(gq);
    W.kisi(H, 0, 0, 0, 0, 0, (mm, gm, mt) => { if (!L.has(mm)) L.set(mm, []); L.get(mm).push([gm, mt]); });
    for (const [mm, parts] of L) W.mesh(mm, parts, gq);
    const len = Math.hypot(x1 - x0, z1 - z0) || 1;
    W.tick((T, ct) => { const u = (ct * v + ph) % (2 * len), k = (u < len ? u : 2 * len - u) / len; gq.position.set(lerp(x0, x1, k), y + Math.abs(Math.sin(ct * v * 3.2 + ph)) * .05, lerp(z0, z1, k)); gq.rotation.z = Math.sin(ct * v * 3.2 + ph) * .04; });
  };
  W.bulutM = () => W.renk(W.mat(.3, 0, W.lp(), null, true), '#ffffff', .85, .8);
  W.agac = (mG, mY, x, y, z, s) => { s = s || 1; const R = W.R;
    W.put(mG, new T3.CylinderGeometry(.22 * s, .34 * s, 3 * s, 5), x, y + 1.5 * s, z);
    for (let i = 0; i < 3; i++){ const g = new T3.IcosahedronGeometry((1.9 - i * .35) * s, 0); g.scale(1, .82, 1); g.rotateY(R() * 6); W.put(mY, g, x + (R() - .5) * 1.2 * s, y + (3.4 + i * 1.35) * s, z + (R() - .5) * 1.2 * s); } };
  W.kaya = (m, x, y, z, s) => { const g = new T3.DodecahedronGeometry(s, 0); g.scale(1, .6 + W.R() * .3, .8 + W.R() * .4); g.rotateY(W.R() * 6); W.put(m, g, x, y + s * .25, z); };
  W.bulut = (m, x, y, z, s) => { const R = W.R; for (let i = 0; i < 4; i++){ const g = new T3.IcosahedronGeometry((5 + R() * 4) * s, 0); g.scale(1.5, .55, 1); g.rotateY(R() * 6); W.put(m, g, x + (i - 1.5) * 7 * s + R() * 3, y + (R() - .5) * 2.4 * s, z + (R() - .5) * 6 * s); } };
  W.tepe = (m, x, y, z, r, h) => { const g0 = new T3.ConeGeometry(r, h, 7, 2), p = g0.attributes.position, hs = (a, b) => { const q = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return q - Math.floor(q); };
    for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i)) < h * .2){ const k = .78 + hs(Math.round(p.getX(i) * 50) + x, Math.round(p.getZ(i) * 50) + z) * .34; p.setXYZ(i, p.getX(i) * k, p.getY(i) + (k - .95) * h * .5, p.getZ(i) * k); }
    const g = g0.toNonIndexed(); g.computeVertexNormals(); g.rotateY(W.R() * 6); W.put(m, g, x, y + h / 2, z); };
  // döşemeli kutu: yan yüzlerin dokusu boyuta göre tekrar eder (pencere sıraları, karolar), üst ve alt yüz düz kalır
  W.tbox = (w, h, d, tile) => sehBox(T3, w, h, d, tile, 0);
  W.flat = (m, w, l, x, y, z) => { const gm = new T3.PlaneGeometry(w, l); gm.rotateX(-Math.PI / 2); W.put(m, gm, x, y, z); };
  // hareketli parça: kendi ağ örgüsü (birleştirilmez)
  W.mesh = (m, parts, parent, cast) => { const o = new T3.Mesh(sehMerge(T3, parts), m); o.castShadow = cast !== false; o.receiveShadow = true; (parent || grp).add(o); return o; };
  W.basis = (o, c, r, u) => { const rv = new T3.Vector3().fromArray(r).normalize(), uv = new T3.Vector3().fromArray(u).normalize();
    o.quaternion.setFromRotationMatrix(new T3.Matrix4().makeBasis(rv, uv, new T3.Vector3().crossVectors(rv, uv))); o.position.fromArray(c); return o; };
  // afiş: c kumaşın sabit kenarının ortası, r okuma yönü, u açılma yönünün tersi (kumaş -u'ya doğru açılır).
  // mode: 'asagi' çubuktan aşağı iner (alt ucunda rulo), 'yukari' alttan yukarı serilir, 'kepenk' yazının önünü kapatır ve kalkar
  W.banner = (c, r, u, w, H, mCloth, mDark, mode, parent) => {
    const gq = W.basis(new T3.Group(), c, r, u); (parent || grp).add(gq);
    const cg = new T3.PlaneGeometry(w, H); cg.translate(0, -H / 2, 0);
    const cloth = new T3.Mesh(cg, mCloth); cloth.receiveShadow = true; gq.add(cloth);
    let roll = null;
    if (mode !== 'yukari'){
      const bg = new T3.BoxGeometry(w + .6, .35, .35); const bar = new T3.Mesh(bg, mDark); bar.position.z = .16; bar.castShadow = true; gq.add(bar);
      const rg = new T3.CylinderGeometry(.34, .34, w + .6, 14); rg.rotateZ(Math.PI / 2); roll = new T3.Mesh(rg, mDark); roll.position.z = .34; roll.castShadow = true; gq.add(roll);
    }
    return {cloth, roll, H, mode: mode || 'asagi'};
  };
  // yüzey. k: ad, an: geliş biçimi, c/r/u: merkez, okuma yönü, yukarı yönü, w/h: alan, rows: en çok satır, dim: söylenmemiş kelimenin
  // saydamlığı, st: durak {a, b, zl, roll}, o: {ban: afişler, parent: bağlı olduğu nesne, wp: dikey ekranda alan genişliği, rel: durak bu nesneye göre}
  W.yuzey = (k, an, c, r, u, w, h, rows, dim, st, o) => {
    o = o || {}; const gq = W.basis(new T3.Group(), c, r, u); (o.parent || grp).add(gq);
    const sf = {k, an, grp: gq, w, wp: o.wp || w, h, rows, dim, st, rel: o.rel || null, ban: o.ban || [], ts: [], key: '', lines: [], cur: null, rowW: 0, lw: w};
    // toz: yazı zemine yazılıysa üstüne zeminin kendi renginde ince taneler serpilir (yazı toprağın, kumun, taşın içindeymiş gibi durur)
    if (o.toz){ const q = W.mats.find(x => x.m === o.toz), tx = sehGrain(T3); const mm = new T3.MeshStandardMaterial({roughness: 1, metalness: 0, transparent: true, opacity: .6, depthWrite: false, alphaMap: tx, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8});
      mm.userData.L = []; W.mats.push({m: mm, kD: q.kD, kL: q.kL, mix: q.mix, src: q});
      const gm = new T3.PlaneGeometry(w * 1.06, h * 1.1), uv = gm.attributes.uv, tl = clamp(h * .4, 1.5, 4), rx = w / tl, ry = h / tl; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * rx, uv.getY(i) * ry);
      const pl = new T3.Mesh(gm, mm); pl.position.z = .1; pl.renderOrder = 3; pl.receiveShadow = true; gq.add(pl); sf.toz = pl; }
    sf.tur = o.tur || SEH_TUR[W.k + ':' + k] || ''; if (sf.tur === 'tabela3b') sf.an = 'yanson';   // 'tabela3b': kabartma (3B) harfli dükkân tabelası, 'reklam': afiş/pano reklam yazısı, 'kagit': kâğıda yazar gibi
    W.surf.push(sf); return sf;
  };
  W.tick = fn => W.ticks.push(fn);
  sehModeller(T3, W);
  ({sehir: dnSehir, liman: dnLiman, stadyum: dnStadyum, otoyol: dnOtoyol, metro: dnMetro, sahil: dnSahil, carsi: dnCarsi, gar: dnGar, sahne: dnSahne})[W.k](T3, W);
  for (const q of W.mats){ const m = q.m; if (!m.userData.L.length) continue;
    const o = new T3.Mesh(sehMerge(T3, m.userData.L), m); o.castShadow = !m.userData.noCast; o.receiveShadow = true; grp.add(o); m.userData.L = []; }
  W.built = true;
}

// karışık düzen (S.sehMix): şarkı bölümlere ayrılır; bir bölümün satırları mekânın yüzeylerinde, sonrakinin satırları ana sahnede
// (2D kinetik yazı) oynar. Ana sahne bölümünde mekân kaybolmaz: sis yoğunlaşır, kamera bir yüzeyden sonrakine sisin içinden
// yavaşça süzülür, kinetik yazı o sisin önünde akar; bölüm biterken sis açılır ve kamera yeni yüzeyin karşısına iner.
// Bölüm sınırı iki satır arasında geçişe vakit olan yere konur; nakarat ana sahneye çekilir (gösterişli stiller orada).
// Sonuç şarkının anahtarından tohumlanır: aynı şarkıda hep aynı bölümler.
function sehMix(){
  // zamansız (tahmini akan, tıklamayla düzeltilen) sözlerde karışık düzen kapalı: satır zamanları kesin değilken geçiş kurulmaz
  const est = !!(PL && PL.key === M.key), ls = [];
  lineWords.forEach((lw, li) => { if (lw && lw.length) ls.push({li, t0: lw[0].t, tl: lw[lw.length - 1].t, t1: lw[lw.length - 1].t + .45}); });
  const key = [M.key || '', S.bg3, S.sehMix ? 1 : 0, est ? 1 : 0, ls.length].join('|');
  if (SEH.mixRef === words && SEH.mixKey === key) return SEH.mixA;
  let A;
  // aynı şarkıda kelime zamanları yenilenirse (kelime senkronu, kaydırma) bölümler yerinde kalır: şarkı ortasında satır taraf değiştirmez
  if (SEH.mixKey === key && SEH.mixBase) A = SEH.mixBase.slice();
  else {
    A = []; const R = rngFrom(strHash((M.key || '') + 'karma') ^ 0x71C3);
    let place = true, seg0 = ls.length ? ls[0].t0 : 0, target = 12 + R() * 8;
    ls.forEach((l, k) => {
      const pv = ls[k - 1];
      if (pv && S.sehMix && !est){
        // geçişe yetecek boşluk yoksa bölüm sürer (zorla geçilmez): ana sahneye .6 sn, mekâna 1 sn (sis açılır, kamera iner, eski yazı söner)
        const gap = l.t0 - pv.t1, dur = pv.t1 - seg0, need = place ? .6 : 1, ch = place && isChorusLi(l.li) && !isChorusLi(pv.li);
        if (gap >= need && (dur >= target || (dur >= target * .5 && (gap >= 2.5 || ch)))){ place = !place; seg0 = l.t0; target = place ? 12 + R() * 8 : 9 + R() * 7; }
      }
      A[l.li] = place;
    });
    SEH.mixBase = A.slice();
  }
  // senkron koruması: geçiş pencereleri satır zamanlarından kurulur ve denetlenir; bir kelimenin söylendiği anı örtecek
  // bölüm mekâna geri çevrilir (o satırlar yüzeyde oynar), kalan bölümler yeniden kurulur
  let veils = [];
  for (let pass = 0; pass < 16; pass++){
    veils = sehWindows(ls, A); const bad = veils.find(q => !sehSegOk(q));
    if (!bad) break;
    for (const l of ls) if (l.li >= bad.liM && l.li <= bad.liE) A[l.li] = true;
    diag('km', {li: bad.liM, e: bad.liE});
  }
  diag('kmp', {v: veils.map(q => [q.liM, q.liE, +q.r0.toFixed(2), +q.r1.toFixed(2), q.b < 1e8 ? +q.f0.toFixed(2) : -1, q.b < 1e8 ? +q.f1.toFixed(2) : -1])});
  SEH.mixRef = words; SEH.mixKey = key; SEH.mixA = A; SEH.mixV = veils; SEH.plan = null;
  return A;
}
// ana sahne bölümleri ve geçiş pencereleri. a / aw: önceki mekân satırının bitişi / son kelimesi; m0: bölümün ilk kelimesi;
// e / ew: bölümün bitişi / son kelimesi; b: dönülen mekân satırının ilk kelimesi (yoksa şarkı ana sahnede biter)
function sehWindows(ls, A){
  const out = []; let seg = null, lastP = null;
  for (const l of ls){
    if (A[l.li] === false){
      if (!seg){ seg = {a: lastP ? lastP.t1 : -1e9, aw: lastP ? lastP.tl : -1e9, m0: l.t0, liM: l.li, b: 1e9, liB: -1}; out.push(seg); }
      seg.e = l.t1; seg.ew = l.tl; seg.liE = l.li;
    } else { if (seg){ seg.b = l.t0; seg.liB = l.li; seg = null; } lastP = l; }
  }
  for (const q of out){
    q.r0 = Math.max(q.a - .15, q.m0 - 1.7); q.r1 = Math.max(q.r0 + .8, q.m0 - .1);   // sis kapanır: son mekân kelimesinden en az .3 sn sonra başlar
    q.f1 = q.b - .35; q.f0 = Math.max(q.b - 2.4, q.ew + .35);                          // sis açılır: son kelime en az .35 sn tam görünür, mekân satırından .35 sn önce biter
  }
  return out;
}
// bölüm senkronu bozmadan oynar mı: sis yalnız kelimelerin arasında kapanır ve açılır
function sehSegOk(q){
  if (q.e - q.m0 < 2.5) return false;                         // bölüm geçişe değmeyecek kadar kısa
  if (q.aw > -1e8 && q.r0 < q.aw + .25) return false;         // son mekân kelimesi söylenirken sis bastırmaz
  if (q.b > 1e8) return true;                                 // şarkı ana sahnede bitiyor: dönüş yok
  if (q.f1 - q.f0 < .7) return false;                         // dönüşte sisin açılmasına ve eski yazının sönmesine vakit yok
  if (q.r1 > q.f0) return false;                              // sis tam kapanmadan açılmaya başlıyor
  return true;
}
// satır mekânın yüzeyinde mi (değilse ana sahnede, kendi kinetik stiliyle)
function sehIsPlace(li){ return sehMix()[li] !== false; }
// Geçişler (plan.veils): her ana sahne bölümü için {r0, r1: sisin kapandığı aralık, f0, f1: açıldığı aralık}.
// Kapanış bölümün ilk kelimesine, açılış dönülen mekân satırına yaslanır: arada boş ekran kalmaz. Aradaki boşluk uzunsa
// mekân o süre görünür kalır (son satır yüzeyinde), sis ancak ana sahnenin ilk kelimesinden hemen önce bastırır.
const sehSm = x => { x = clamp(x, 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
function sehVeil(T){
  let v = 0;
  for (const q of SEH.plan.veils){ if (T < q.r0) break; v = Math.max(v, Math.min(sehSm((T - q.r0) / (q.r1 - q.r0)), 1 - sehSm((T - q.f0) / (q.f1 - q.f0)))); }
  return v;
}
// ana sahnenin yazısının görünürlüğü: mekâna dönülürken sis açıldıkça söner (mekânın yazısıyla üst üste binmez)
function sehOut(T){
  if (!SEH.cur || !SEH.plan) return 1;
  for (const q of SEH.plan.veils) if (T >= q.f0 && T <= q.b + 1.2) return 1 - sehSm((T - q.f0) / ((q.f1 - q.f0) * .7));
  return 1;
}
// geçişte renkler: sis kapanırken mekân, gelen ana sahne satırının renklerine; açılırken dönülen mekân satırının renklerine
// kademeli boyanır (nakarat ters renkle geldiğinde zemin bir anda değişmez)
function sehPal(T, P){
  for (const q of SEH.plan.veils){
    if (T < q.r0) break;
    let o = null, k = 0;
    if (T < q.m0 && q.liM >= 0){ o = pal(q.liM); k = sehSm((T - q.r0) / (q.r1 - q.r0)); }
    else if (T >= q.f0 && T < q.b && q.liB >= 0){ o = pal(q.liB); k = sehSm((T - q.f0) / (q.f1 - q.f0)); }
    if (o && k > 0) return {bg: mixHex(P.bg, o.bg, k), fg: mixHex(P.fg, o.fg, k), ac: mixHex(P.ac, o.ac, k)};
  }
  return P;
}

// şarkının planı: her satırın yüzeyi (karışık sırada) ve kameranın durak ziyaretleri. Sözler ya da mekân değişince yeniden kurulur.
function sehPlan(W){
  const ls = [], NS = W.surf.length, R = rngFrom(strHash((M.key || '') + W.k) ^ 0x5E41);
  const mix = sehMix(), veils = SEH.mixV;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length || mix[li] === false) return; // ana sahne satırı yüzeye yazılmaz
    const l = {li, lw, t0: lw[0].t, t1: lw[lw.length - 1].t + .45};
    l.seg = veils.find(q => q.liB === li) || null;      // ana sahne bölümünden dönülen satır
    ls.push(l);
  });
  let s = Math.floor(R() * NS), pvS = -1, st0 = ls.length ? ls[0].t0 : 0, cnt = 0; const vis = [];
  ls.forEach((l, k) => {
    const pv = ls[k - 1];
    if (!pv) l.fresh = true;
    else { // kameranın yola çıkacak vakti varsa başka bir yüzeye geçilir; satırlar sıkışıksa aynı yüzeyde kalınır
      const win = l.t0 - .3 - pv.t1;
      if (l.seg || win >= 1.8 || (win >= 1.2 && (cnt >= 3 || l.t0 - st0 >= 10))){
        const c = []; for (let i = 0; i < NS; i++) if (i !== s && i !== pvS) c.push(i); // son iki yüzey yeniden gelmez
        pvS = s; s = c[Math.floor(R() * c.length)]; l.fresh = true; st0 = l.t0; cnt = 0;
      }
    }
    cnt++; l.s = s;
    if (l.fresh){ if (l.seg && vis.length) vis[vis.length - 1].glide = l.seg; vis.push({s, arr: l.t0 - .35, dep: l.t1}); } else vis[vis.length - 1].dep = l.t1;
  });
  for (const sf of W.surf){ sf.lines = []; sf.key = '?'; }
  for (const l of ls){ const sf = W.surf[l.s], pv = sf.lines[sf.lines.length - 1]; l.tSwap = l.fresh ? (pv ? Math.min(l.t0 - 2, pv.t1 + 2.5) : -1e9) : l.t0 - .25; sf.lines.push(l); }
  SEH.plan = {vis, W, veils}; SEH.wref = words;
}
// durağın kamera duruşu: d (0…1) durakta geçen sürenin oranı; hareketli yüzeyde konumlar nesneyle birlikte kayar
function sehPose(W, i, d, o){
  const sf = W.surf[i], st = sf.st;
  for (let k = 0; k < 3; k++){ o.p.setComponent(k, lerp(st.a[0][k], st.b[0][k], d)); o.l.setComponent(k, lerp(st.a[1][k], st.b[1][k], d)); }
  if (sf.rel){ o.p.add(sf.rel.position); o.l.add(sf.rel.position); }
  o.roll = st.roll ? lerp(st.roll[0], st.roll[1], d) : 0; o.zl = st.zl || 1;
  return o;
}
// kameranın T anındaki duruşu (SEH.pa'ya yazılır): durakta yavaş kayma, duraklar arasında yay
function sehCam(W, T){
  const vis = SEH.plan.vis, A = SEH.pa, B = SEH.pb; if (!vis.length) return sehPose(W, 0, 0, A);
  let i = -1; for (let k = 0; k < vis.length; k++){ if (vis[k].arr <= T) i = k; else break; }
  if (i < 0) return sehPose(W, vis[0].s, 0, A);
  const v = vis[i], nx = vis[i + 1];
  if (T <= v.dep || !nx) return sehPose(W, v.s, clamp((T - v.arr) / Math.max(.5, v.dep - v.arr), 0, 1), A);
  // uzun arada kamera durakta bekler, yola 6 sn kala çıkar; ana sahne bölümünde sis kapanırken kalkar
  const t0 = v.glide ? Math.max(v.dep - .2, v.glide.r0) : Math.max(v.dep, nx.arr - 6);
  sehPose(W, v.s, 1, A); if (T <= t0) return A;
  sehPose(W, nx.s, 0, B);
  let q;
  if (v.glide){
    // üç evre, hızı kesintisiz: kalkış (sis kapanırken belirgin bir hamle), sisin içinde ağır süzülüş, iniş (sis açılırken
    // yolun yarısı: mekân kamera hareket hâlindeyken görünür). Her evre yükselip alçalan bir hız tümseği, süzülüş sabit hız.
    const D = Math.max(.4, nx.arr - t0), x = clamp(T - t0, 0, D), p1 = Math.min(2.2, D * .35), p3 = Math.min(3, D * .45);
    const R = u => u <= 0 ? 0 : u >= 1 ? 1 : u - Math.sin(u * 6.2832) / 6.2832;
    q = .26 * R(x / p1) + .2 * (x / D) + .54 * R((x - (D - p3)) / p3);
  } else { q = clamp((T - t0) / Math.max(.2, nx.arr - t0), 0, 1); q = q * q * q * (q * (6 * q - 15) + 10); }
  const cx = (A.p.x + B.p.x) / 2, cz = (A.p.z + B.p.z) / 2, top = Math.max(A.p.y, B.p.y);
  const cy = W.lift ? top + Math.min(40, .35 * Math.hypot(B.p.x - A.p.x, B.p.z - A.p.z)) * W.lift : (A.p.y + B.p.y) / 2; // kapalı mekânda (lift 0) düz çizgi
  const a = (1 - q) * (1 - q), b = 2 * q * (1 - q), c = q * q;
  A.p.set(a * A.p.x + b * cx + c * B.p.x, a * A.p.y + b * cy + c * B.p.y, a * A.p.z + b * cz + c * B.p.z);
  A.l.lerp(B.l, q); A.roll = lerp(A.roll, B.roll, q); A.zl = lerp(A.zl, B.zl, q);
  return A;
}

// yüzeyin yazısı: kelimeler alana en büyük sığacak sayıda satıra bölünür; her kelime ayrı yazı nesnesi (rengi ve saydamlığı ayrı)
function sehText(sf, l){
  for (const o of sf.ts){ sf.grp.remove(o.m); o.m.dispose(); if (o.dp) for (const d of o.dp){ sf.grp.remove(d); d.dispose(); } }
  sf.ts = []; if (!l){ if (sf.bar){ sf.grp.remove(sf.bar); sf.bar.geometry.dispose(); sf.bar = null; } if (sf.nb){ sf.grp.remove(sf.nb); sf.nb.geometry.dispose(); sf.nb = null; } return; }
  if (sf.bar){ sf.grp.remove(sf.bar); sf.bar.geometry.dispose(); sf.bar = null; }
  if (sf.nb){ sf.grp.remove(sf.nb); sf.nb.geometry.dispose(); sf.nb = null; }
  const font = sehFontOf(sf); g.font = font;
  const ws = l.lw.map(w => ({w, wd: Math.max(1, g.measureText(w.text).width)})), SP = 26, LH = 96, [fa] = fbMet(font), W0 = sf.lw * .9;   // kenarlarda pay kalır
  let best = null;
  for (let rows = 1; rows <= Math.min(sf.rows, ws.length); rows++){ // kayan yazı tek satırdır: genişliğe değil yüksekliğe sığar, taşan kısım kayar
    const tot = ws.reduce((q, x) => q + x.wd, 0) + SP * (ws.length - 1), out = [[]]; let run = 0;
    for (const x of ws){
      if (out[out.length - 1].length && out.length < rows && run + x.wd / 2 > tot / rows * out.length) out.push([]);
      out[out.length - 1].push(x); run += x.wd + SP;
    }
    const rw = out.map(r => r.reduce((q, x) => q + x.wd, 0) + SP * (r.length - 1)), sc = Math.min(W0 / Math.max(...rw), sf.h / (out.length * LH));   // her yüzeyde (kayan şeritler dahil) satır genişliğe de sığar
    if (!best || sc > best.sc * 1.04) best = {sc, out, rw};
  }
  const {sc, out, rw} = best, n = out.length; sf.rowW = rw[0] * sc;
  if (sf.tur === 'reklam'){   // reklam yazısı: altında söylendikçe uzayan vurgu çizgisi
    const T3 = window.THREE, bw = Math.max(...rw) * sc, bh = Math.max(.04, 100 * sc * .07), gm = new T3.PlaneGeometry(bw, bh); gm.translate(bw / 2, 0, 0);
    sf.bar = new T3.Mesh(gm, new T3.MeshBasicMaterial({transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6})); sf.bar.renderOrder = 2;
    sf.bar.position.set(-bw / 2, -n / 2 * LH * sc - bh * .2, .06); sf.grp.add(sf.bar); }
  out.forEach((r, k) => {
    let x = -rw[k] * sc / 2; const cy = ((n - 1) / 2 - k) * LH * sc, base = cy - fa * sc * .36;
    for (const o of r){
      const t = new window.TT.Text();
      t.text = o.w.text; t.font = fontUrl(font); t.fontSize = 100 * sc; t.anchorX = 'left'; t.anchorY = 'bottom-baseline';
      t.material = SEH.tm; t.color = new window.THREE.Color(1, 1, 1); t.frustumCulled = false; t.renderOrder = 2; t.fillOpacity = 0;
      t.position.set(x, base, .06); t.sync(); sf.grp.add(t);
      // top / bot: satırın üst ve alt kenarının yüzeyin üst ve alt kenarından uzaklığı (afiş açılırken satır satır görünür)
      if (l.neon){   // ışıklı tabela: yazının kendi renginde neon ışıması (ek renk yok)
        const fs = 100 * sc; t.outlineWidth = fs * .03; t.outlineBlur = fs * .2; t.outlineOpacity = 0; t.sync(); }
      const rec = {neon: !!l.neon, m: t, w: o.w, x, by: base, wd: o.wd * sc, fs: 100 * sc, top: sf.h / 2 - (cy + LH * sc / 2), bot: sf.h / 2 + (cy - LH * sc / 2)};
      if (sf.tur === 'tabela3b'){   // kabartma harf: ön yüzün arkasında koyu katmanlar (harfin derinliği)
        const dep = 100 * sc * .11, N = 6; rec.dp = [];
        for (let k = 0; k < N; k++){ const d = new window.TT.Text(); d.text = o.w.text; d.font = t.font; d.fontSize = t.fontSize; d.anchorX = 'left'; d.anchorY = 'bottom-baseline'; d.material = SEH.tm; d.color = new window.THREE.Color(0, 0, 0);
          d.frustumCulled = false; d.renderOrder = 1; d.fillOpacity = 0; d.position.set(x, base, .06 + dep * k / N); d.sync(); sf.grp.add(d); rec.dp.push(d); }
        t.position.z = .06 + dep; }
      sf.ts.push(rec);
      x += (o.wd + SP) * sc;
    }
  });
  sf.ts.forEach((o, i) => { const nx = sf.ts[i + 1]; o.dur = clamp(nx ? nx.w.t - o.w.t : .5, .22, 1.1); });   // kâğıda yazarken kelimenin yazılma süresi
}

// Uzun satır yüzeye küçücük sığdırılmaz: yüzeyin satır sayısına tam boyda sığan kelime gruplarına ("sayfa") bölünür,
// her sayfa kendi kelimeleri söylenirken yüzeyi doldurur. Sayfa, ilk kelimesinden hemen önce değişir.
function sehPages(sf, l){
  const font = sehFontOf(sf), ck = sf.k + '|' + sf.lw + '|' + l.lw.length + '|' + font;
  if (l._pg && l._pg.k === ck) return l._pg.p;
  g.font = font;
  const SP = 26, LH = 96, rowMax = sf.lw * .9 * LH * sf.rows / sf.h, P = [[]]; let rows = 1, run = 0;
  for (const w of l.lw){
    const wd = Math.max(1, g.measureText(w.text).width), cur = P[P.length - 1];
    if (cur.length && run + SP + wd > rowMax){ if (rows >= sf.rows){ P.push([]); rows = 1; } else rows++; run = 0; }
    P[P.length - 1].push(w); run += (run ? SP : 0) + wd;
  }
  const p = P.map((ws, i) => ({ws, t: i ? ws[0].t - Math.min(.18, Math.max(0, ws[0].t - P[i - 1][P[i - 1].length - 1].t) * .5) : -1e9}));
  l._pg = {k: ck, p}; return p;
}

// yüzeylerin türü (mekân:yüzey): yazının nasıl yazılacağını belirler
const SEH_TUR = {'sehir:pano': 'reklam', 'sehir:duvar': 'reklam', 'otoyol:pano': 'reklam', 'stadyum:reklam': 'reklam', 'carsi:tabela': 'tabela3b', 'sahil:tabela': 'tabela3b', 'sehir:vitrin': 'tabela3b',
  'gar:afis': 'kagit', 'carsi:bez': 'kagit', 'sahne:pankart': 'kagit', 'stadyum:tifo': 'kagit'};
// yüzeyin yazı tipi: Montserrat, kalınlık yüzeyin türüne göre (reklam en kalın, kabartma tabela kalın, kâğıt orta, ışıklı şerit yarı kalın)
function sehFontOf(sf){ return msFont(sf.tur === 'reklam' ? 900 : sf.tur === 'tabela3b' ? 800 : sf.tur === 'kagit' ? 500 : sf.an === 'kayan' ? 600 : sf.an === 'sablon' || sf.an === 'damga' ? 900 : sf.an === 'karaoke' || sf.an === 'lamel' ? 700 : 800); }
// tema fontu arka planda önceden işlenir (ilk satırın yazısı font hazırlanırken geç gelmesin)
function sehFont(){
  if (SEH.pf || !window.TT) return; SEH.pf = 1;
  for (const w of [500, 800, 900]) window.TT.preloadFont({font: fontUrl(msFont(w)), characters: 'ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZabcçdefgğhıijklmnoöprsştuüvyz0123456789'}, () => {});
}
// mekâna giriş / çıkış (k: girilen mekân ya da null)
function sehKind(k){
  const c = B3.cam, old = SEH.cur;
  if (old) for (const sf of old.surf){ sehText(sf, null); sf.key = '?'; }
  const W = k ? SEH.W[k] : null; SEH.cur = W; SEH.plan = null; SEH.env.visible = !!W; B3.scene.fog = W ? SEH.fog : null;
  if (!W){ c.fov = 62; c.near = .1; c.far = 500; c.updateProjectionMatrix(); return; }
  if (!W.built) sehBuild(W);
  SEH.fog.density = W.fogD; const sc = SEH.sun.shadow.camera; sc.left = sc.bottom = -W.shadow; sc.right = sc.top = W.shadow; sc.updateProjectionMatrix();
  c.near = .5; c.far = 700; SEH.snap = true; sehFont();
}

function sehUpdate(T, dt, P){
  const T3 = window.THREE, W = SEH.cur, ai = activeIndex(T); if (!W) return;
  if (SEH.wref !== words || !SEH.plan || SEH.plan.W !== W) sehPlan(W);
  { const Pm = sehPal(T, P); if (Pm !== P){ P = Pm; B3.bgCol = P.bg; } } // geçişte renkler kademeli
  const asp = cv.width / Math.max(1, cv.height), port = asp < 1;
  const fk = fontStr(false) + (S.upper ? 'U' : 'u') + (port ? 'p' : 'l');
  if (fk !== SEH.fkey){ SEH.fkey = fk; sehFont(); for (const sf of W.surf){ sf.key = '?'; } }
  // renkler: zemin renginin tonları. Koyu temada tonlar yazı rengine doğru açılır, diğerlerinde yazı renginden uzağa koyulur
  // (yazı her yüzeyde okunur kalsın). Çıktı dönüşümü kapalı olduğu için renkler ham sRGB değeriyle verilir.
  const dark = lum(P.bg) < .08, away = lum(P.fg) > .4 ? '#000000' : '#FFFFFF', kc = SEH.snap ? 1 : 1 - Math.exp(-dt * 3);
  const tn = (kD, kL) => dark ? mixHex(P.bg, P.fg, kD) : mixHex(P.bg, away, kL);
  const acc = contrast(P.ac, tn(.05, .5)) >= 2.5 ? P.ac : P.fg;
  const set = (m, hex) => { SEH.tc.setHex(parseInt(hex.slice(1), 16), T3.LinearSRGBColorSpace); m.color.lerp(SEH.tc, kc); };
  for (const q of W.mats){ let h = tn(q.kD, q.kL); const c = q.src || q; if (c.col && S.sehRenk) h = sehTint(h, c.col, c.ck, c.cl); if (q.mix) h = mixHex(h, q.mix[0] === 'ac' ? P.ac : P.fg, q.mix[1]); set(q.m, h); }
  SEH.veil = sehVeil(T);
  // güvence: plan ne derse desin, ekranda ana sahne (kinetik) satırı çiziliyorsa sis kapalıdır; mekân ile kinetik yazı asla üst üste binmez
  { const need = SEH.ana > .3 && sehOut(T) > .999 ? 1 : 0; SEH.ana = 0; if (sehOut(T) < .999) SEH.anaV = 0;   // planlı açılışa (mekâna dönüş) karışmaz
    SEH.anaV = SEH.snap ? need : clamp(SEH.anaV + (need ? 1 : -1) * dt * (need ? 7 : 2.5), 0, 1); if (SEH.anaV > SEH.veil) SEH.veil = SEH.anaV; }
  if (S.sehRenk && W.gok !== false) B3.bgCol = mixHex(sehTint(P.bg, '#9fd0ee', .9, dark ? .3 : .62), P.bg, SEH.veil);   // açık havada gökyüzü mavisi (ana sahne bölümünde tema rengine döner)
  SEH.fog.density = lerp(W.fogD, W.veilD || .022, Math.pow(SEH.veil, 1.5)); // ana sahne bölümünde sis perdesi
  { const k = sehSm((SEH.veil - .5) / .45); SEH.fog.density += .5 * k * k; }                              // perde kapanırken yakındaki nesneler de (kalabalık, insanlar, ağaçlar) tümüyle siste kaybolur
  SEH.env.visible = SEH.veil < .995;                                                                  // perde tam kapalıyken mekân hiç çizilmez
  if (S.bg3 === 'mekan'){
    let pz = 0;
    for (const t of sehSwaps()){
      pz = Math.max(pz, 1 - Math.abs(T - t) / .8);
      if (t > T && t - T < 5){ const nk = SEH.W[sehKindAt(t + .01)]; if (nk && !nk.built) sehBuild(nk); }   // sıradaki mekân değişimden önce kurulur (takılma değişim anına denk gelmez)
    }
    if (pz > 0) SEH.fog.density = lerp(SEH.fog.density, .14, sehSm(pz));                                    // değişim anında sis bastırır
  }
  SEH.fog.color.copy(B3.clr); set(SEH.hemi, '#FFFFFF'); SEH.tc.setHex(parseInt(tn(.12, .5).slice(1), 16), T3.LinearSRGBColorSpace); SEH.hemi.groundColor.lerp(SEH.tc, kc);
  // yüzeyler: gösterilecek satır (hareketli nesneler ve kamera duruşu buna bağlı olduğu için önce bu)
  for (const sf of W.surf){
    let cur = null; for (const l of sf.lines){ if (l.tSwap <= T) cur = l; else break; }
    sf.cur = cur; sf.lw = port ? sf.wp : sf.w;
    const pg = cur ? sehPages(sf, cur) : null; let pi = 0; if (pg) for (let i = 1; i < pg.length; i++) if (T + EARLY >= pg[i].t) pi = i;
    const key = cur ? cur.li + '|' + cur.lw.length + '|' + pi + '|' + sf.lw : '';
    if (key !== sf.key){ sf.key = key; sehText(sf, cur ? {lw: pg[pi].ws, neon: sf.an === 'yanson' && cur.li % 3 === 1} : null); }   // ışıklı tabelalarda arada bir neon yazı
  }
  // mekânın hareketlileri: trafik, gemi, uçak, tren… (duraklatınca serbest süre yavaşlar)
  const tt = nowS(); SEH.ct += dt * (M.playing === false ? .25 : 1);
  for (const fn of W.ticks) fn(T, SEH.ct, tt);
  // kamera: durağın duruşu + hafif el kamerası salınımı; vuruşta çok hafif yakınlaşma
  const ps = sehCam(W, T), cp = ps.p, cl = ps.l, c = B3.cam, kick = clamp((L.low - L.lowSlow) * 2.4, 0, 1), hk = W.lift ? 1.4 : .5;
  c.position.set(cp.x + (Math.sin(tt * .9) * .05 + Math.sin(tt * 2.3) * .02) * S.move * hk, cp.y + (Math.sin(tt * 1.3 + 1) * .04 + Math.sin(tt * 2.9) * .015) * S.move * hk, cp.z);
  c.up.set(0, 1, 0); c.lookAt(cl); c.rotateZ(ps.roll + Math.sin(tt * .21) * .02 * S.rot);
  const land = clamp((asp - .6) / .9, 0, 1), fov = lerp(70, Math.min(80, 46 * ps.zl), land) * (1 - (kick * .008 + L.beat * .014) * (.4 + S.shake));
  if (Math.abs(c.fov - fov) > .01){ c.fov = fov; c.updateProjectionMatrix(); }
  SEH.sun.target.position.set(cl.x, 0, cl.z); SEH.sun.position.set(cl.x + W.sun[0], W.sun[1], cl.z + W.sun[2]);
  // yüzeylerin animasyonu: afişin açılması, kelimelerin durumu
  const eo = p => 1 - Math.pow(1 - p, 3), Te = T + EARLY;
  for (const sf of W.surf){
    const cur = sf.cur, an = sf.an;
    // p: yüzeyin hazır olma oranı (afiş açılır); aynı durakta art arda gelen satırlarda yüzey açık kalır
    const p = !cur ? 0 : cur.fresh ? eo(clamp((T - (cur.t0 - 1.7)) / 1.3, 0, 1)) : 1;
    for (const b of sf.ban){
      if (b.mode === 'kepenk') b.cloth.scale.y = Math.max(.02, 1 - p); else b.cloth.scale.y = Math.max(.012, p);
      if (b.roll){ const q = b.cloth.scale.y, kk = b.mode === 'kepenk' ? .55 + .45 * (1 - q) : 1 - .55 * q; b.roll.position.y = -b.H * q; b.roll.scale.set(1, kk, kk); }
    }
    // kayan yazı: şerit, söylenen kelime ortada kalacak şekilde kayar (kelime ortaları arasında zamana göre doğrusal)
    let off = 0;
    if (an === 'kayan' && sf.ts.length && sf.rowW > sf.lw){
      const ts = sf.ts; let cx = ts[0].x + ts[0].wd / 2;
      for (let i = 0; i < ts.length; i++){ const a0 = ts[i], a1 = ts[i + 1], c0 = a0.x + a0.wd / 2; if (Te < a0.w.t) break; cx = a1 ? lerp(c0, a1.x + a1.wd / 2, clamp((Te - a0.w.t) / Math.max(.05, a1.w.t - a0.w.t), 0, 1)) : c0; }
      const lim = (sf.rowW - sf.lw) / 2; off = clamp(-cx, -lim, lim);
    }
    const b0 = sf.ban[0];
    for (const o of sf.ts){
      const w = o.w, sung = w.t <= Te, act = w.idx === ai, m = o.m, d = Te - w.t; let a;
      if (sf.tur === 'kagit'){ const q = clamp((d + .04) / (o.dur || .4), 0, 1); a = q > 0 ? 1 : 0; m.clipRect = [-o.fs * .1, -o.fs * .5, (o.wd + o.fs * .2) * q - o.fs * .1, o.fs * 1.3]; } // kalemle yazar gibi: kelime, söylenme süresi boyunca soldan sağa yazılır
      else if (an === 'sablon') a = clamp((d + .03) / .08, 0, 1);
      else if (an === 'lamel'){ const q = clamp((d + .1) / .3, 0, 1); a = clamp(q * 3, 0, 1); m.rotation.x = (1 - easeBack(q)) * -1.5; m.position.y = o.by + (1 - q) * o.fs * .16; } // dönerek
      else if (an === 'boya'){ const q = clamp((d + .05) / .38, 0, 1); a = q > 0 ? 1 : 0; m.clipRect = [-o.fs * .1, -o.fs * .5, (o.wd + o.fs * .2) * eo(q) - o.fs * .1, o.fs * 1.3]; } // rulo boya: soldan sağa
      else if (an === 'damga'){ const q = clamp((d + .06) / .22, 0, 1), sc = 1 + (1 - eo(q)) * .6; a = q; m.scale.setScalar(sc); m.position.x = o.x - (sc - 1) * o.wd / 2; m.position.y = o.by - (sc - 1) * o.fs * .3; }
      else if (an === 'yanson') a = d < 0 ? 0 : d < .05 ? 1 : d < .11 ? .15 : d < .16 ? 1 : d < .21 ? .3 : 1;   // ışıklı tabela: kırpışarak yanar
      else if (an === 'kayan'){ a = sung ? 1 : sf.dim; m.position.x = o.x + off; const lx = -sf.lw / 2 - m.position.x; m.clipRect = [lx, -o.fs * .5, lx + sf.lw, o.fs * 1.3]; }
      else a = sung ? 1 : sf.dim;
      if (b0) a *= clamp((p * b0.H - (b0.mode === 'asagi' ? o.top : o.bot)) / 1.5, 0, 1);            // kumaşın açtığı kadarı görünür
      a *= 1 - SEH.veil;                                                                            // ana sahne bölümünde yüzeyin yazısı sisle birlikte söner
      m.visible = a > .004; m.fillOpacity = a;
      if (o.neon){ m.outlineColor = m.color; m.outlineOpacity = a * .85; if (o.dp) for (const q of o.dp){ q.visible = m.visible; q.fillOpacity = a; } continue; }
      const col = act ? acc : P.fg; if (m.curCol !== col){ m.curCol = col; m.color.setHex(parseInt(col.slice(1), 16), T3.LinearSRGBColorSpace);
        if (o.dp){ const dc = parseInt(mixHex(col, '#000000', .55).slice(1), 16); for (const q of o.dp) q.color.setHex(dc, T3.LinearSRGBColorSpace); } }
      if (o.dp) for (const q of o.dp){ q.visible = m.visible; q.fillOpacity = a; q.position.x = m.position.x; q.position.y = m.position.y; }
    }
  }
  for (const sf of W.surf) if (sf.toz) sf.toz.visible = !!sf.cur && SEH.veil < .98;
  for (const sf of W.surf) if (sf.bar){ const ts = sf.ts, n = ts.filter(o => o.w.t <= Te).length; sf.bar.scale.x += ((ts.length ? n / ts.length : 0) - sf.bar.scale.x) * Math.min(1, dt * 9); sf.bar.visible = sf.bar.scale.x > .01; sf.bar.material.color.setHex(parseInt(acc.slice(1), 16), T3.LinearSRGBColorSpace); }
  SEH.snap = false;
}
