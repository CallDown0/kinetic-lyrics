/* ---------- Blok teması (16-tarz-blok.js) ----------
   Blok dünyası (MC tarzı): sahne düşük çözünürlükte çizilip pikselleri büyütülerek gösterilir.
   Gökyüzü kıtada gündüz, nakaratta gün batımı, uzun müzik arasında gece (yıldızlar); kare güneş/ay şarkıyla gökte ilerler,
   düz bulutlar kayar. Altta katmanlı arazi (çimen, toprak, taş, cevher noktaları, kübik ağaçlar) yavaşça kayar.
   Sözler: her harfin pikselleri birer blok olur; kelime söylenirken bloklar sütun sütun yukarıdan düşüp oturur,
   söylenen kelime altın rengine döner ve vuruşta zıplar. Satır biterken bloklar çatlar ve kırıntı olup dağılır. */
const BLK = {lr: null, lc: null, terr: null, tk: '', words: new Map(), key: '', plan: []};
const BLK_SKY = {gun: ['#79a6ff', '#c4dcff'], bat: ['#f0784a', '#ffd38c'], gece: ['#0b1030', '#24305c']};
const blkH = (i, s) => hash01(i * 7919 + (s || 0) * 104729);
const blkCol = (hx, d) => mixHex(hx, d > 0 ? '#ffffff' : '#000000', Math.abs(d));

// harf pikselleri: kelime piksel fontla küçük çizilir, eşikten geçen her nokta bir blok
function blkGlyphs(word){
  let r = BLK.words.get(word); if (r) return r;
  const c = document.createElement('canvas'), x = c.getContext('2d'), fs = 16.8;   // fontun pikseli 2 blok: harfler net ve okunaklı
  x.font = '500 ' + fs + 'px "Pixelify Sans", monospace'; const w = Math.ceil(x.measureText(word).width) + 2, h = 26;
  c.width = Math.max(1, w); c.height = h; x.font = '500 ' + fs + 'px "Pixelify Sans", monospace'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff'; x.fillText(word, 1, 20);
  const d = x.getImageData(0, 0, c.width, h).data, px = [];
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < c.width; xx++) if (d[(yy * c.width + xx) * 4 + 3] > 85) px.push([xx, yy]);   // düşük eşik: ö, ü, ı noktaları kaybolmasın
  let x1 = 0; px.forEach(p => { x1 = Math.max(x1, p[0]); });
  r = {px, w: Math.max(3, x1 + 1)}; if (BLK.words.size > 400) BLK.words.clear(); BLK.words.set(word, r); return r;
}
// arazi şeridi: bir kez çizilir (ekran boyutu değişince yeniden), sonra kaydırılır
function blkTerrain(W, H){
  const k = W + 'x' + H; if (BLK.tk === k) return BLK.terr; BLK.tk = k;
  const tw = W * 2, th = Math.round(H * .42), c = document.createElement('canvas'); c.width = tw; c.height = th; const x = c.getContext('2d');
  const T8 = 8, cols = Math.ceil(tw / T8);
  // arka tepeler (soluk)
  x.fillStyle = '#5c8a6a'; for (let i = 0; i < cols; i++){ const hh = Math.round(th * .55 + Math.sin(i * .21) * th * .12 + Math.sin(i * .07 + 2) * th * .1); x.fillRect(i * T8, th - hh, T8, hh); }
  x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(160,200,255,.35)'; x.fillRect(0, 0, tw, th); x.globalCompositeOperation = 'source-over';   // uzak tepeler soluk (yalnız tepelerin üstüne)
  // ön arazi: çimen, toprak, taş
  const top = [];
  for (let i = 0; i < cols; i++){
    const hh = Math.max(3, Math.round((th * .34 + Math.sin(i * .33) * th * .08 + Math.sin(i * .11 + 1) * th * .06) / T8)) * T8; top.push(th - hh);
    for (let y = th - hh; y < th; y += T8){
      const depth = (y - (th - hh)) / T8, base = depth === 0 ? '#5aa83a' : depth < 3 ? '#8a5a35' : '#7d7d7d';
      for (let py = 0; py < T8; py += 2) for (let pxx = 0; pxx < T8; pxx += 2){
        const n = blkH(i * 97 + y * 13 + py * 5 + pxx, 3); let col = blkCol(base, (n - .5) * .22);
        if (depth === 0 && py >= 4) col = blkCol('#8a5a35', (n - .5) * .2);   // çimenin altı toprak
        if (depth >= 3 && n > .965) col = ['#f2d25a', '#6fe0e8', '#d9483b', '#3a3a3a'][Math.floor(blkH(i + y, 9) * 4)];   // cevher noktaları
        x.fillStyle = col; x.fillRect(i * T8 + pxx, y + py, 2, 2);
      }
    }
    // kübik ağaç
    if (blkH(i, 5) > .9 && i > 1 && i < cols - 2){
      const y0 = th - hh; x.fillStyle = '#6b4a2b'; x.fillRect(i * T8 + 3, y0 - 20, 3, 20);
      for (let a = 0; a < 4; a++) for (let b = 0; b < 3; b++){ x.fillStyle = blkCol('#3f8a2e', (blkH(i * 31 + a * 7 + b, 6) - .5) * .3); x.fillRect(i * T8 - 6 + a * 5, y0 - 34 + b * 5, 5, 5); }
    }
  }
  BLK.terr = {c, th, top}; return BLK.terr;
}
// satır planı: her söz satırı bir sahne; satır sonraki satır gelince kırılır
function blkPlan(){
  const key = (M.key || '') + ':' + lineWords.length; if (BLK.key === key) return BLK.plan;
  BLK.key = key; const plan = [];
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return;
    const nx = lineWords.slice(li + 1).find(x => x && x.length), end = lw[lw.length - 1].t;
    plan.push({li, t0: lw[0].t - EARLY - .35, tb: nx ? Math.min(nx[0].t - EARLY - .1, end + 2.8) : end + 3, ch: isChorusLi(li)});
  });
  BLK.plan = plan; return plan;
}
function drawBlok(T, P, VW, VH, li){
  const portrait = VW < VH, W = portrait ? 216 : 384, H = Math.max(120, Math.round(W * VH / VW));
  if (!BLK.lr){ BLK.lr = document.createElement('canvas'); BLK.lc = BLK.lr.getContext('2d'); }
  if (BLK.lr.width !== W || BLK.lr.height !== H){ BLK.lr.width = W; BLK.lr.height = H; }
  const x = BLK.lc, plan = blkPlan(), dur = M.dur || 200;
  x.setTransform(1, 0, 0, 1, 0, 0); x.imageSmoothingEnabled = false;
  // gökyüzü: kıta gündüz, nakarat gün batımı, uzun arada gece
  const cur = plan.find(p => T >= p.t0 && T < p.tb + .4), chorus = cur ? cur.ch : false;
  const nextP = plan.find(p => p.t0 > T), gap = !cur && (!nextP || nextP.t0 - T > 2.5);
  const want = gap ? 2 : chorus ? 1 : 0; BLK.sky = BLK.sky == null ? want : BLK.sky + (want - BLK.sky) * .03;
  const prog = clamp(T / dur, 0, 1), d3 = b3dInit();
  if (d3){ b3dDraw(T, VW, VH, BLK.sky, prog, chorus); x.clearRect(0, 0, W, H); }
  else blkBg2d(x, T, W, H, prog, portrait);
  // sözler: blok harfler
  const shake = cur && cur.ch && T - cur.t0 < .5 ? Math.round(Math.sin(T * 60) * 1.5) : 0;
  plan.forEach(p => { if (T >= p.t0 && T < p.tb + 1.2) blkLine(x, p, T, W, H, shake); });
  // ilerleme çubuğu (şarkının neresindeyiz)
  const bw = Math.round(W * .5), bx = Math.round((W - bw) / 2), by = H - 6;
  x.fillStyle = '#1b1b1b'; x.fillRect(bx - 1, by - 1, bw + 2, 4); x.fillStyle = '#3a3a3a'; x.fillRect(bx, by, bw, 2);
  x.fillStyle = '#7fd34e'; x.fillRect(bx, by, Math.round(bw * prog), 2);
  // ekrana: pikseller büyütülerek (3D varsa sözler onun üstüne)
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(BLK.lr, 0, 0, VW, VH); g.restore(); g.imageSmoothingEnabled = true;
}
function blkBg2d(x, T, W, H, prog, portrait){
  const s0 = BLK.sky, A = s0 < 1 ? BLK_SKY.gun : BLK_SKY.bat, B = s0 < 1 ? BLK_SKY.bat : BLK_SKY.gece, u = s0 < 1 ? s0 : s0 - 1;
  const top = mixHex(A[0], B[0], u), bot = mixHex(A[1], B[1], u);
  for (let y = 0; y < H; y += 2){ x.fillStyle = mixHex(top, bot, y / H); x.fillRect(0, y, W, 2); }
  // yıldızlar
  const night = clamp(s0 - 1, 0, 1); if (night > .05) for (let i = 0; i < 60; i++){ x.globalAlpha = night * (.5 + .5 * Math.sin(T * 2 + i)); x.fillStyle = '#fff'; x.fillRect(Math.floor(blkH(i, 1) * W), Math.floor(blkH(i, 2) * H * .5), 1, 1); }
  x.globalAlpha = 1;
  // güneş / ay: şarkı boyunca gökte ilerler
  const sx = Math.round(W * (.1 + .8 * prog)), sy = Math.round(H * (.32 - .2 * Math.sin(Math.PI * prog))), ss = portrait ? 12 : 16, pul = Math.round((L.beat || 0) * 2);
  x.fillStyle = night > .5 ? 'rgba(220,230,255,.25)' : 'rgba(255,240,180,.35)'; x.fillRect(sx - ss / 2 - 3 - pul, sy - ss / 2 - 3 - pul, ss + 6 + pul * 2, ss + 6 + pul * 2);
  x.fillStyle = night > .5 ? '#e8ecf4' : '#fff3b0'; x.fillRect(sx - ss / 2, sy - ss / 2, ss, ss);
  if (night > .5){ x.fillStyle = '#c9cfdc'; x.fillRect(sx - 3, sy - 2, 3, 3); x.fillRect(sx + 2, sy + 3, 2, 2); }
  // bulutlar
  for (let i = 0; i < 6; i++){
    const cw = 24 + Math.floor(blkH(i, 4) * 34), cx = ((blkH(i, 3) * (W + 80) + T * (3 + i % 3)) % (W + 80)) - 60, cy = Math.round(H * (.06 + blkH(i, 7) * .22));
    x.fillStyle = night > .5 ? 'rgba(120,130,170,.6)' : 'rgba(255,255,255,.9)'; x.fillRect(Math.round(cx), cy, cw, 6); x.fillRect(Math.round(cx) + 6, cy - 4, cw - 14, 4);
  }
  // arazi (iki kez yan yana, kayar)
  const tr = blkTerrain(W, H), off = Math.floor((T * 6) % tr.c.width);
  x.drawImage(tr.c, -off, H - tr.th); x.drawImage(tr.c, tr.c.width - off, H - tr.th);
  if (night > 0){ x.fillStyle = 'rgba(5,10,40,' + (night * .45).toFixed(3) + ')'; x.fillRect(0, 0, W, H); }
}
function blkLine(x, p, T, W, H, shake){
  const lw = lineWords[p.li], ws = lw.map(w => (w.raw || '').trim()).filter(Boolean); if (!ws.length) return;
  const gl = ws.map(blkGlyphs), sp = 5;
  // blok boyutu: satır ekrana sığsın; sığmazsa iki satıra böl
  // satır ekrana sığsın: gerekirse 2-3 satıra bölünür (bloklar en az 2 piksel kalsın)
  const wid = r => r.reduce((a, i) => a + gl[i].w, 0) + sp * (r.length - 1), all = ws.map((_, i) => i);
  let rows = [all], B = 1;
  for (let k = 1; k <= Math.min(3, ws.length); k++){
    const rr = []; let i0 = 0; for (let j = 0; j < k; j++){ const n = Math.round((ws.length - i0) / (k - j)); rr.push(all.slice(i0, i0 + n)); i0 += n; }
    rows = rr; B = Math.min(2, Math.floor(W * .92 / Math.max(1, ...rows.map(wid)))); if (B >= 2) break;
  }
  B = Math.max(1, B);
  const lineH = 22 * B, y0 = Math.round(H * .42 - rows.length * lineH / 2) + shake, brk = T - p.tb;
  const mat = p.ch ? '#f0c64a' : '#b28a58', hot = p.ch ? '#fff2a8' : '#ffd34d';
  rows.forEach((r, ri) => {
    let cx = Math.round((W - wid(r) * B / B * B) / 2), yRow = y0 + ri * lineH;
    cx = Math.round((W - wid(r) * B) / 2);
    r.forEach(wi => {
      const w = lw[lw.findIndex((q, k) => k === wi)] || lw[wi], g0 = gl[wi], ts = (lw[wi] ? lw[wi].t : lw[0].t) - EARLY, nxt = lw[wi + 1] ? lw[wi + 1].t - EARLY : ts + .6;
      const singing = T >= ts && T < nxt + .15, bob = singing ? Math.round((L.beat || 0) * 2) : 0;
      g0.px.forEach(([px, py], bi) => {
        const id = p.li * 1000 + wi * 97 + bi, bx = cx + px * B, by = yRow + py * B - bob;
        if (brk > 0){
          // kırıntı: her blok kendi hızıyla savrulur, yerçekimiyle düşer
          const t = brk, vx = (blkH(id, 1) - .5) * 60, vy = -20 - blkH(id, 2) * 40, life = .7 + blkH(id, 3) * .5; if (t > life) return;
          x.globalAlpha = 1 - t / life; x.fillStyle = blkCol(mat, (blkH(id, 4) - .5) * .4);
          const sz = Math.max(1, Math.round(B * (1 - t / life * .5)));
          x.fillRect(Math.round(bx + vx * t), Math.round(by + vy * t + 90 * t * t), sz, sz); x.globalAlpha = 1; return;
        }
        // yerleşme: sütun sütun yukarıdan düşer, sekerek oturur
        const tb = ts + px * .005 + py * .002, a = (T - tb) / .28; if (a <= 0) return;
        const e = a >= 1 ? 1 : 1 - Math.pow(1 - a, 3) * Math.abs(Math.cos(a * Math.PI * 1.5)), dy = Math.round((1 - e) * -10 * B);
        const col = singing ? hot : T > nxt ? mat : blkCol(mat, -.08);
        x.fillStyle = 'rgba(20,14,8,.55)'; x.fillRect(bx - 1, by + dy - 1, B + 2, B + 2); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(bx + 1, by + dy + 2, B, B);   // koyu kenar: arka plan ne olursa olsun okunur
        x.fillStyle = col; x.fillRect(bx, by + dy, B, B);
        if (B >= 3){ x.fillStyle = blkCol(col, .35); x.fillRect(bx, by + dy, B, 1); x.fillStyle = blkCol(col, -.35); x.fillRect(bx, by + dy + B - 1, B, 1); x.fillRect(bx + B - 1, by + dy, 1, B); }
        // satır bitmeden çatlar
        const crack = (T - (p.tb - .3)) / .3; if (crack > 0 && blkH(id, 8) < crack * .8){ x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(bx + Math.floor(blkH(id, 9) * B), by + dy + Math.floor(blkH(id, 10) * B), 1, 1); }
      });
      cx += (g0.w + sp) * B;
    });
  });
}

/* --- 3D blok dünyası (three.js): ada biçimli voksel arazi, su, ağaçlar, bulutlar, güneş/ay, yıldızlar ---
   Kendi küçük WebGL çizicisiyle yarım çözünürlükte çizilir (piksel dokular en yakın komşu süzgeçle keskin kalır),
   sonra 2D sahneye kopyalanır; sözler üstüne bloklarla yazılır. Kamera adanın çevresinde yavaşça döner. */
const B3D = {ok: null, r: null, sc: null, cam: null, mats: null, sun: null, moon: null, hemi: null, dir: null, stars: null, clouds: null, water: null, N: 56, WL: 4};
function b3dTex(draw){
  const c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); draw(x);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; return t;
}
function b3dNoise(x, base, amt, seed){ for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ x.fillStyle = blkCol(base, (blkH(i * 16 + j, seed) - .5) * amt); x.fillRect(i, j, 1, 1); } }
function b3dHeight(x, z){
  const N = B3D.N, vn = (px, pz, s) => { const xi = Math.floor(px / s), zi = Math.floor(pz / s), fx = px / s - xi, fz = pz / s - zi, h = (a, b) => blkH(a * 131 + b * 977, 21 + s);
    const sm = t => t * t * (3 - 2 * t), a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1); return (a + (b - a) * sm(fx)) * (1 - sm(fz)) + (c + (d - c) * sm(fx)) * sm(fz); };
  const dx = (x - N / 2) / (N / 2), dz = (z - N / 2) / (N / 2), fall = Math.max(0, 1 - Math.sqrt(dx * dx + dz * dz) * 1.05);
  return Math.round(1 + (vn(x, z, 12) * 11 + vn(x, z, 5) * 4) * Math.pow(fall, .7) + fall * 3);
}
function b3dInit(){
  if (B3D.ok !== null) return B3D.ok;
  try {
    if (!window.THREE) throw 0;
    const r = new THREE.WebGLRenderer({antialias: false, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
    r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace; B3D.r = r;
    const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(55, 16 / 9, .5, 400); B3D.sc = sc; B3D.cam = cam;
    sc.fog = new THREE.Fog('#c4dcff', 40, 120);
    // dokular
    const T = {
      gt: b3dTex(x => b3dNoise(x, '#5fae3c', .28, 1)),
      gs: b3dTex(x => { b3dNoise(x, '#8a5a35', .25, 2); for (let i = 0; i < 16; i++){ const d = 3 + Math.floor(blkH(i, 3) * 3); for (let j = 0; j < d; j++){ x.fillStyle = blkCol('#5fae3c', (blkH(i * 9 + j, 4) - .5) * .25); x.fillRect(i, j, 1, 1); } } }),
      di: b3dTex(x => b3dNoise(x, '#8a5a35', .25, 5)),
      st: b3dTex(x => { b3dNoise(x, '#808080', .3, 6); for (let k = 0; k < 6; k++){ x.fillStyle = '#5e5e5e'; x.fillRect(Math.floor(blkH(k, 7) * 14), Math.floor(blkH(k, 8) * 15), 2, 1); } }),
      sa: b3dTex(x => b3dNoise(x, '#dccf96', .14, 9)),
      ls: b3dTex(x => { for (let i = 0; i < 16; i++){ x.fillStyle = blkCol('#6b4a2b', (i % 4 === 0 ? -.25 : 0) + (blkH(i, 10) - .5) * .15); x.fillRect(i, 0, 1, 16); } }),
      lt: b3dTex(x => { b3dNoise(x, '#a8844f', .12, 11); x.strokeStyle = '#7d5c32'; x.strokeRect(3.5, 3.5, 9, 9); x.strokeRect(6.5, 6.5, 3, 3); }),
      le: b3dTex(x => { for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++){ const n = blkH(i * 16 + j, 12); if (n < .12) continue; x.fillStyle = blkCol('#3e8a2c', (n - .5) * .4); x.fillRect(i, j, 1, 1); } }),
      wa: b3dTex(x => b3dNoise(x, '#3b6fd8', .12, 13)),
      sn: b3dTex(x => b3dNoise(x, '#f4f8ff', .06, 14))
    };
    const L = (map, o) => new THREE.MeshLambertMaterial(Object.assign({map}, o || {}));
    const mGrass = [L(T.gs), L(T.gs), L(T.gt), L(T.di), L(T.gs), L(T.gs)], mLog = [L(T.ls), L(T.ls), L(T.lt), L(T.lt), L(T.ls), L(T.ls)];
    const box = new THREE.BoxGeometry(1, 1, 1), N = B3D.N, WL = B3D.WL;
    const lists = {grass: [], dirt: [], stone: [], sand: [], snow: [], log: [], leaf: []};
    const H = []; for (let x = 0; x < N; x++){ H[x] = []; for (let z = 0; z < N; z++) H[x][z] = b3dHeight(x, z); }
    const hAt = (x, z) => x < 0 || z < 0 || x >= N || z >= N ? 0 : H[x][z];
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++){
      const h = H[x][z], mn = Math.min(hAt(x - 1, z), hAt(x + 1, z), hAt(x, z - 1), hAt(x, z + 1), h);
      for (let y = Math.max(0, mn - 1); y <= h; y++){
        let t = y === h ? (h <= WL + 1 ? 'sand' : h >= 13 ? 'snow' : 'grass') : (h - y <= 2 && h > WL + 1 ? 'dirt' : h <= WL + 1 && h - y <= 2 ? 'sand' : 'stone');
        lists[t].push([x, y, z]);
      }
      // ağaç
      if (h > WL + 2 && h < 12 && blkH(x * 61 + z, 15) > .983 && x > 2 && z > 2 && x < N - 3 && z < N - 3){
        const th = 4 + Math.floor(blkH(x + z, 16) * 2);
        for (let y = 1; y <= th; y++) lists.log.push([x, h + y, z]);
        for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) for (let c = th - 1; c <= th + 1; c++){
          if (Math.abs(a) + Math.abs(b) > (c > th ? 2 : 3) || (a === 0 && b === 0 && c <= th)) continue; lists.leaf.push([x + a, h + c, z + b]); }
      }
    }
    const mats = {grass: mGrass, dirt: L(T.di), stone: L(T.st), sand: L(T.sa), snow: L(T.sn), log: mLog, leaf: L(T.le, {transparent: false, alphaTest: .5, side: THREE.DoubleSide})};
    const m4 = new THREE.Matrix4();
    for (const k in lists){ const a = lists[k]; if (!a.length) continue; const im = new THREE.InstancedMesh(box, mats[k], a.length);
      a.forEach(([x, y, z], i) => { m4.makeTranslation(x - N / 2 + .5, y + .5, z - N / 2 + .5); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; sc.add(im); }
    // su
    const wm = new THREE.MeshLambertMaterial({map: T.wa, transparent: true, opacity: .78}); T.wa.wrapS = T.wa.wrapT = THREE.RepeatWrapping; T.wa.repeat.set(200, 200);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), wm); water.rotation.x = -Math.PI / 2; water.position.y = WL + .85; sc.add(water); B3D.water = T.wa;
    // bulutlar
    const cl = []; for (let i = 0; i < 26; i++){ const cx = (blkH(i, 17) - .5) * 160, cz = (blkH(i, 18) - .5) * 160, w = 6 + Math.floor(blkH(i, 19) * 10), d = 4 + Math.floor(blkH(i, 20) * 7); for (let a = 0; a < w; a += 2) for (let b = 0; b < d; b += 2) if (blkH(i * 97 + a * 13 + b, 22) > .2) cl.push([cx + a, 34, cz + b]); }
    const cm = new THREE.InstancedMesh(new THREE.BoxGeometry(2, 1, 2), new THREE.MeshLambertMaterial({color: '#ffffff', emissive: '#bbbbbb', transparent: true, opacity: .9}), cl.length);
    cl.forEach(([x, y, z], i) => { m4.makeTranslation(x, y, z); cm.setMatrixAt(i, m4); }); sc.add(cm); B3D.clouds = cm;
    // ışık, güneş, ay, yıldızlar
    B3D.hemi = new THREE.HemisphereLight('#cfe3ff', '#6b5a3a', .9); sc.add(B3D.hemi);
    B3D.dir = new THREE.DirectionalLight('#ffffff', 1.4); sc.add(B3D.dir); sc.add(B3D.dir.target);
    const sq = (c, s) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({color: c, fog: false})); sc.add(m); return m; };
    B3D.sun = sq('#fff3b0', 14); B3D.moon = sq('#e8ecf4', 10);
    const sp = new Float32Array(600 * 3); for (let i = 0; i < 600; i++){ const u = blkH(i, 23) * 2 - 1, th = blkH(i, 24) * Math.PI * 2, rr = Math.sqrt(1 - u * u); sp[i * 3] = rr * Math.cos(th) * 300; sp[i * 3 + 1] = Math.abs(u) * 300; sp[i * 3 + 2] = rr * Math.sin(th) * 300; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    B3D.stars = new THREE.Points(sg, new THREE.PointsMaterial({color: '#ffffff', size: 1.5, sizeAttenuation: false, fog: false, transparent: true, opacity: 0})); sc.add(B3D.stars);
    B3D.ok = true;
  } catch (e){ B3D.ok = false; }
  return B3D.ok;
}
// 3D sahneyi çiz ve ana tuvale koy
function b3dDraw(T, VW, VH, sky, prog, chorus){
  const r = B3D.r, k = APP ? .4 : .5, w = Math.max(160, Math.round(VW * k)), h = Math.max(90, Math.round(VH * k));
  const cs = r.getSize(new THREE.Vector2()); if (cs.x !== w || cs.y !== h){ r.setSize(w, h, false); B3D.cam.aspect = w / h; B3D.cam.updateProjectionMatrix(); }
  const night = clamp(sky - 1, 0, 1), sunset = 1 - Math.abs(clamp(sky, 0, 2) - 1);
  const A = sky < 1 ? BLK_SKY.gun : BLK_SKY.bat, Bc = sky < 1 ? BLK_SKY.bat : BLK_SKY.gece, u = sky < 1 ? sky : sky - 1;
  const bg = mixHex(A[1], Bc[1], u), top = mixHex(A[0], Bc[0], u);
  B3D.sc.background = new THREE.Color(mixHex(top, bg, .55)); B3D.sc.fog.color.set(bg);
  // güneş şarkı boyunca doğudan batıya
  const ang = Math.PI * (.12 + .76 * prog), sd = new THREE.Vector3(Math.cos(ang) * 150, Math.sin(ang) * 110 + 10, -60);
  B3D.sun.position.copy(sd); B3D.moon.position.set(-sd.x, Math.max(30, sd.y), 60);
  B3D.sun.visible = night < .7; B3D.moon.visible = night > .3;
  B3D.dir.position.copy(night > .5 ? B3D.moon.position : sd);
  B3D.dir.color.set(mixHex(mixHex('#ffffff', '#ffb070', sunset), '#8aa0ff', night)); B3D.dir.intensity = 1.4 - night * 1.05;
  B3D.hemi.color.set(mixHex(mixHex('#cfe3ff', '#ffc9a0', sunset), '#3a4880', night)); B3D.hemi.intensity = .9 - night * .55;
  B3D.stars.material.opacity = night;
  // bulutlar kayar, su akar
  B3D.clouds.position.x = (T * 1.2) % 40 - 20; B3D.water.offset.set(T * .01, T * .006);
  // kamera: adanın çevresinde döner; nakaratta biraz yükselir ve yaklaşır, vuruşta hafif sallanır
  B3D.ch = (B3D.ch || 0) + ((chorus ? 1 : 0) - (B3D.ch || 0)) * .02;
  const por = VH > VW, a = T * .045, rad = (por ? 70 : 44) - 8 * B3D.ch, cy = 20 + 6 * B3D.ch + Math.sin(T * .3) * 2 + (L.beat || 0) * .4;
  B3D.cam.position.set(Math.cos(a) * rad, cy, Math.sin(a) * rad); B3D.cam.lookAt(0, (por ? 4 : 7) + 2 * B3D.ch, 0);
  B3D.sun.lookAt(B3D.cam.position); B3D.moon.lookAt(B3D.cam.position);
  r.render(B3D.sc, B3D.cam);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.drawImage(r.domElement, 0, 0, VW, VH); g.restore();
}
