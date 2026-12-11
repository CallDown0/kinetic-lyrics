/* ---------- ses spektrumu (ayar spektrum: kapali | tel | izler | cetvel | yarimton | halka) ----------
   Wallpaper Engine'in 128 bantlık sesi (sol + sağ ortalaması, 64 kutu) 48 banda yayılır: baslara daha çok yer verilir
   (tizler çoğu şarkıda boş), her kutu kendi tepe değerine göre normalize edilir. Ses ~30/sn gelir; bantlar her karede
   hedefe doğru akar (hızlı çıkar, yavaş iner). SP.v ham bantlar, SP.s komşularıyla yumuşatılmış eğri, SP.pk yavaş inen zarf.
   Tasarım dili ekolayzır değil baskı/çizim: ince çizgiler, tek mürekkep (yazı rengi), vurgu rengi yalnız zarfta ve tek
   noktada. Ekranın alt ortasında, şarkı kartı ile durum yazısının arasındaki ölçüde durur; yazının arkasında çizilir.
   Aynı veri 3D arka plan 'spektrum' sahnesini de besler (14-arka3d.js). Boyut: ayar spektrumboy (S.specSize). */
const SPB = 64, SPN = 48, SPH = 9, SPK = ['tel', 'izler', 'cetvel', 'yarimton', 'halka'];
const SP = {raw: new Float32Array(SPB), bp: new Float32Array(SPB).fill(.03), nr: new Float32Array(SPB), tg: new Float32Array(SPN), v: new Float32Array(SPN),
  s: new Float32Array(SPN), tmp: new Float32Array(SPN), pk: new Float32Array(SPN), peak: .05, at: -9, stamp: -9, any: false, hist: [], hAcc: 0, dom: 8};
function spAudio(a){
  let mx = 0;
  for (let i = 0; i < SPB; i++){
    const v = ((a[i] || 0) + (a[i + 64] || 0)) / 2;
    SP.raw[i] = v; if (v > mx) mx = v; SP.bp[i] = Math.max(v, SP.bp[i] * .9993, .015);
  }
  SP.peak = Math.max(mx, SP.peak * .999, .03); SP.at = nowS();
}
// bantları bir kare ilerletir (karede bir kez; 2D çizim ve 3D sahne aynı kareyi paylaşır); görünür bir şey kalmadıysa false
function spStep(dt){
  const t = nowS(); if (t - SP.stamp < .002) return SP.any; SP.stamp = t;
  const live = t - SP.at < .5; let any = false;
  // yüksek kutular doğal olarak zayıf: her kutu çoğunlukla kendi tepesine, biraz da genel tepeye göre ölçeklenir
  for (let i = 0; i < SPB; i++) SP.nr[i] = live ? Math.min(1, Math.pow(SP.raw[i] / (SP.bp[i] * .85 + SP.peak * .15), 1.1)) : 0;
  for (let b = 0; b < SPN; b++){ const f = Math.pow(b / (SPN - 1), 1.45) * 50, i = Math.floor(f), k = f - i; SP.tg[b] = SP.nr[i] * (1 - k) + SP.nr[i + 1] * k; }
  for (let b = 0; b < SPN; b++) SP.v[b] += (SP.tg[b] - SP.v[b]) * Math.min(1, dt * (SP.tg[b] > SP.v[b] ? 24 : 5));
  // yumuşak eğri: iki tur komşu ortalaması (çizgi tasarımları titremesin, aksın)
  const blur = (a, o) => { for (let b = 0; b < SPN; b++) o[b] = a[b] * .4 + (a[b ? b - 1 : 0] + a[b < SPN - 1 ? b + 1 : SPN - 1]) * .3; };
  blur(SP.v, SP.tmp); blur(SP.tmp, SP.s);
  let mb = 0;
  for (let b = 0; b < SPN; b++){
    SP.pk[b] = Math.max(SP.s[b], SP.pk[b] - dt * .22);
    if (SP.pk[b] > .008) any = true;
    if (SP.s[b] > SP.s[mb]) mb = b;
  }
  SP.dom += (mb - SP.dom) * Math.min(1, dt * 5);
  // geçmiş: 'izler' tasarımı için 0.11 sn'de bir eğrinin kopyası (en yeni başta)
  SP.hAcc += dt / .11;
  if (SP.hAcc >= 1){ SP.hAcc = Math.min(SP.hAcc - 1, .99); const r = SP.hist.length > SPH ? SP.hist.pop() : new Float32Array(SPN); r.set(SP.s); SP.hist.unshift(r); }
  return SP.any = any;
}
// kesirli banttaki değer
const spAt = (a, f) => { const i = Math.min(SPN - 2, Math.max(0, Math.floor(f))), k = clamp(f - i, 0, 1); return a[i] * (1 - k) + a[i + 1] * k; };
// [x0, y0, x1, y1, …] noktalarından yumuşak eğri (orta noktalardan geçen ikinci derece yaylar); kapalı = halka
function spPath(p, closed){
  const n = p.length;
  if (closed){
    g.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2);
    for (let i = 0; i < n; i += 2){ const j = (i + 2) % n; g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[j]) / 2, (p[i + 1] + p[j + 1]) / 2); }
    g.closePath(); return;
  }
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < n - 2; i += 2) g.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
  g.lineTo(p[n - 2], p[n - 1]);
}
function drawSpectrum(P, VW, VH, dt){
  if (S.spec === 'kapali' || !S.spec) return;
  if (!spStep(dt)) return;
  const m = Math.min(VW, VH), k = S.specSize || 1, wide = VW >= VH;
  const x0 = VW * (wide ? .15 : .07), w = VW - 2 * x0, y0 = VH - m * .05; // şarkı kartı (sol alt) ile durum yazısının (sağ alt) arası
  const hair = Math.max(1, m * .0015), main = Math.max(1.5, m * .0027);
  const ink = mixHex(P.bg, P.fg, .72), dim = mixHex(P.bg, P.fg, .2), acc = mixHex(P.bg, P.ac, .92);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.lineCap = 'round'; g.lineJoin = 'round';
  if (S.spec === 'izler'){
    // üst üste dizili geçmiş çizgileri: öndeki şimdi, arkadakiler birer adım önce; her çizgi arkasındakini örter, eskidikçe solar ve daralır
    const mid = SPN - 1, n = mid * 2 + 1, gap = m * .013 * k, amp = m * .075 * k, fr = SP.hAcc, rows = SP.hist.length, pts = new Array(n * 2);
    for (let h = rows; h >= 0; h--){
      const arr = h ? SP.hist[h - 1] : SP.s, age = h ? h - 1 + fr : 0, t = 1 - age / (SPH + 1); if (t <= 0) continue;
      const ww = w * (1 - age * .03), xx = VW / 2 - ww / 2, yb = y0 - age * gap;
      for (let i = 0; i < n; i++){ const u = i / (n - 1); pts[i * 2] = xx + ww * u; pts[i * 2 + 1] = yb - arr[Math.abs(i - mid)] * amp * Math.sin(Math.PI * u) * (1 - age * .04); }
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); spPath(pts); g.closePath(); g.fill();
      g.globalCompositeOperation = 'source-over'; g.beginPath(); spPath(pts);
      g.strokeStyle = mixHex(P.bg, P.fg, .06 + .66 * t * t); g.lineWidth = h ? hair : main; g.stroke();
    }
  } else if (S.spec === 'cetvel'){
    // cetvel: sık ve çok ince çentikler (bas solda, tiz sağda); her on altıncısı uzun; zarf, çentiğin üstünde vurgu renginde kısa bir iz
    const cnt = (SPN - 1) * 4 + 1, step = w / (cnt - 1), amp = m * .085 * k;
    const len = i => m * (i % 16 ? .006 : .013) + spAt(SP.v, i / 4) * amp;
    g.lineCap = 'butt'; g.lineWidth = hair;
    g.beginPath(); for (let i = 0; i < cnt; i++){ const x = Math.round(x0 + i * step) + .5; g.moveTo(x, y0); g.lineTo(x, y0 - len(i)); } g.strokeStyle = ink; g.stroke();
    g.beginPath();
    for (let i = 0; i < cnt; i++){
      const pk = spAt(SP.pk, i / 4); if (pk < spAt(SP.v, i / 4) + .05) continue;
      const x = Math.round(x0 + i * step) + .5, y = y0 - m * .006 - pk * amp - m * .006; g.moveTo(x, y); g.lineTo(x, y - m * .004);
    }
    g.strokeStyle = acc; g.stroke();
  } else if (S.spec === 'yarimton'){
    // yarım ton baskı: sabit kafeste noktalar; ses noktaları yakmaz, büyütür — yukarı doğru küçülerek kaybolur
    const cols = Math.max(24, Math.round(w / (m * .017))), st = w / cols, rows = Math.max(3, Math.round(7 * k));
    g.beginPath();
    for (let j = 0; j < rows; j++) for (let c = 0; c < cols - (j & 1); c++){
      const u = (c + .5 + (j & 1) * .5) / cols, lv = spAt(SP.s, u * (SPN - 1)) * (rows + .6);
      const r = st * .42 * Math.max(j ? 0 : .12, clamp((lv - j * .8) / (rows * .55), 0, 1)); if (r < .4) continue;
      const x = x0 + u * w, y = y0 - st * .5 - j * st * .87; g.moveTo(x + r, y); g.arc(x, y, r, 0, 6.2832);
    }
    g.fillStyle = mixHex(P.bg, P.fg, .6); g.fill();
  } else if (S.spec === 'halka'){
    // titreşen halka: ekranın ortasında, yazının (ya da saatin) çevresinde tek ince çizgi; bas tepede, iki yana aynalı;
    // içinde sabit silik bir daire, dışında vurgu renginde zarf
    const cx = VW / 2, cy = VH / 2, R = m * .37, amp = m * .06 * k, cnt = SPN * 2 - 2, a = new Array(cnt * 2), b = new Array(cnt * 2);
    for (let i = 0; i < cnt; i++){
      const bi = i < SPN ? i : cnt - i, q = -1.5708 + i / cnt * 6.2832, c = Math.cos(q), s = Math.sin(q);
      const r1 = R + SP.s[bi] * amp, r2 = R + SP.pk[bi] * amp + m * .008;
      a[i * 2] = cx + c * r1; a[i * 2 + 1] = cy + s * r1; b[i * 2] = cx + c * r2; b[i * 2 + 1] = cy + s * r2;
    }
    g.beginPath(); g.arc(cx, cy, R - m * .012, 0, 6.2832); g.strokeStyle = dim; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(b, true); g.strokeStyle = acc; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(a, true); g.strokeStyle = ink; g.lineWidth = main; g.stroke();
  } else {
    // tel: gergin tek çizgi (bas solda, tiz sağda), uçları sabit; üstünde vurgu renginde ince zarf, en güçlü sesin üstünde tek nokta
    const amp = m * .13 * k, a = new Array(SPN * 2), b = new Array(SPN * 2), win = u => Math.pow(Math.sin(Math.PI * u), .6);
    for (let i = 0; i < SPN; i++){ const u = i / (SPN - 1), x = x0 + w * u, wn = win(u); a[i * 2] = b[i * 2] = x; a[i * 2 + 1] = y0 - SP.s[i] * amp * wn; b[i * 2 + 1] = y0 - SP.pk[i] * amp * wn; }
    g.beginPath(); g.moveTo(x0, y0 + .5); g.lineTo(x0 + w, y0 + .5); g.strokeStyle = dim; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(b); g.strokeStyle = acc; g.lineWidth = hair; g.stroke();
    g.beginPath(); spPath(a); g.strokeStyle = ink; g.lineWidth = main; g.stroke();
    const du = clamp(SP.dom / (SPN - 1), 0, 1), dv = spAt(SP.s, SP.dom);
    if (dv > .08){ g.beginPath(); g.arc(x0 + w * du, y0 - dv * amp * win(du), m * .0055, 0, 6.2832); g.fillStyle = acc; g.fill(); }
  }
  g.restore();
}

/* ---------- albüm kapağından arka plan (arka plan türü 'kapak') ----------
   Kapak 24 piksele küçültülüp ekrana yayılır (büyütme onu bulanık renk lekelerine çevirir), üstüne tema zemini yarı
   saydam biner: yazı okunur kalır. Yavaşça kayar, basla hafif büyür. Kapak yoksa düz zemin kalır. */
const COV = {src: '', cnv: null};
function coverCanvas(){
  if (!M.thumb){ COV.src = ''; COV.cnv = null; return null; }
  if (COV.src !== M.thumb){
    const src = COV.src = M.thumb; COV.cnv = null;
    const im = new Image();
    im.onload = () => { if (COV.src !== src) return; const c = document.createElement('canvas'); c.width = c.height = 24; c.getContext('2d').drawImage(im, 0, 0, 24, 24); COV.cnv = c; COV.t0 = nowS(); };
    im.src = src.startsWith('data:') ? src : 'data:image/png;base64,' + src;
  }
  return COV.cnv;
}
function drawCover(T, P, VW, VH){
  const c = coverCanvas(); if (!c) return;
  const k = Math.max(VW, VH) * (1.35 + .05 * Math.sin(T * .11) + L.lowSlow * .03), a = clamp((nowS() - COV.t0) / 1.2, 0, 1);
  g.save(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.translate(VW / 2 + Math.sin(T * .07) * VW * .04, VH / 2 + Math.cos(T * .09) * VH * .04); g.rotate(Math.sin(T * .05) * .12);
  g.globalAlpha = a; g.drawImage(c, 1, 1, 22, 22, -k / 2, -k / 2, k, k); // kenar pikselleri dışarıda: kenarda renk şeridi olmasın
  g.restore();
  // okunurluk perdesi: zemin rengi (yazıyla kontrastı tema belirler)
  g.globalAlpha = .58 * a; g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
}

/* ---------- şarkı kartı: ilerleme çizgisi ve dönen kapak ---------- */
setInterval(() => {
  const pg = $('pg'), im = $('art'); if (!pg || !im) return;
  const has = M.dur > 0 && !M.stopped;
  pg.hidden = !has;
  if (has) $('pgi').style.width = (clamp(songT() / M.dur, 0, 1) * 100).toFixed(2) + '%';
  im.classList.toggle('plak', !!S.record); im.classList.toggle('dur', !M.playing);
}, 500);

/* ---------- film teması ----------
   Arka plan: kapak fotoğrafı ekranı kaplar (kırpılarak), sıcak renk tonlaması, kenar kararması, çok yavaş yaklaşma.
   Satır değişince pozlama kısa bir an kıpırdar, nakarat girişinde ışık patlar (eski film makarası gibi). Kapak yoksa koyu, sıcak bir ışık lekesi.
   Yazı (drawFilm): kelimenin harfleri bulanıklıktan sırayla netleşir; renk satır boyunca pas renginden kreme kayar; yazı fotoğrafa yarı saydam karışır.
   Bazı satırların sonunda küçük bir yıldız çıkartması belirir. */
const FILM = {src: '', im: null, li: -1, tLi: 0, flash: 0, gi: 0, t: 0, g: {w: .35, s: 0, d: .18, l: 0}};
// renk tonları: her satırda biri seçilir ve fotoğraf yavaşça ona geçer (sıcak, soluk-soğuk, karanlık, açık; sırası şarkıdan)
// w: sıcak tonlama, s: soğuk soluklaştırma (renk çekilir, gri-mavi perde), d: karartma, l: aydınlatma
const FILM_G = [{w: .35, s: 0, d: .18, l: 0, c: '#5a2716'}, {w: .05, s: .6, d: .05, l: .14, c: '#56626a'}, {w: .45, s: 0, d: .45, l: 0, c: '#0d0807'}, {w: .2, s: .25, d: 0, l: .2, c: '#e6d5c0'}];
// renk değişiminde maske: zemin bir an düz renge boyanır, yazının içinden fotoğraf görünür (satır başında ~1,5 sn)
const filmSm = q => q * q * (3 - 2 * q), filmIO = q => q < .5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;   // yumuşak / sinematik (kübik) eğri
const filmMask = x => x < 0 ? 0 : x < 1.2 ? filmSm(x / 1.2) : x < 2.2 ? 1 : x < 4.4 ? 1 - filmSm((x - 2.2) / 2.2) : 0;   // yavaş: yazı okunur kalsın
function filmImage(){
  const s0 = S.foto || '';   // yalnız seçilen fotoğraf; albüm kapağı kullanılmaz (fotoğraf yoksa düz zemin)
  if (!s0){ FILM.src = ''; FILM.im = null; return null; }
  if (FILM.src !== s0){
    const src = FILM.src = s0; FILM.im = null;
    const im = new Image();
    im.onload = () => { if (FILM.src === src){ FILM.im = im; FILM.t0 = nowS(); } };
    im.src = /^(data:|blob:|https?:|file:)/.test(src) ? src : 'data:image/png;base64,' + src;
  }
  return FILM.im;
}
function drawFilmBg(T, P, VW, VH, li){
  if (TH.mod){ filmImage(); drawModBg(T, P, VW, VH, li); return; }   // polaroid / gazete / altyazı (16-tarzlar.js)
  const im = filmImage(), m = Math.max(VW, VH);
  if (li !== FILM.li){
    FILM.li = li; FILM.tLi = T; if (li >= 0 && isChorusLi(li) && !isChorusLi(li - 1)) FILM.flash = 1;
    let k = li < 0 ? 0 : strHash((M.key || '') + li) % FILM_G.length; if (k === FILM.gi) k = (k + 1) % FILM_G.length;
    const sab = {sicak: 0, soguk: 1, karanlik: 2, acik: 3, ozel: 0}[S.gecis]; if (sab !== undefined) k = sab;   // ayardan sabit geçiş rengi
    FILM.gi = k;
    // bazı renk geçişleri şekille gelir: 1 yıldız dönerek büyür, 2 daire açılır, 3 perde soldan/sağdan süpürür; 0 düz sönme
    const hh = strHash((M.key || '') + 'g' + li);
    FILM.ak = li < 0 ? 0 : [1, 1, 2, 3, 0, 0, 0][hh % 7]; FILM.ax = .3 + (hh >> 3) % 40 / 100; FILM.ay = .3 + (hh >> 9) % 40 / 100; FILM.ad = (hh >> 15) % 2 ? 1 : -1;
  }
  const now = nowS(), fdt = clamp(now - (FILM.t || now), 0, .1); FILM.t = now;
  { const G = FILM.g, Z = FILM_G[FILM.gi], kk = 1 - Math.exp(-fdt * .45); let ds = 0; for (const q in G){ if (q === 'c') continue; G[q] += (Z[q] - G[q]) * kk; ds = Math.max(ds, Math.abs(Z[q] - G[q])); } FILM.dist = ds; }   // ~1,5 sn'lik yumuşak geçiş
  const G = FILM.g;
  const since = T - FILM.tLi;
  g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH);
  if (im){
    const a = clamp((nowS() - FILM.t0) / 1.5, 0, 1), iw = im.naturalWidth || 1, ih = im.naturalHeight || 1;
    // YouTube kapaklarındaki siyah bantlar kırpılır (16:9 içinde kare kapak)
    let sx = 0, sy = 0, sw = iw, sh = ih; if (iw / ih > 1.6){ sh = ih * .75; sy = ih * .125; }
    const k = Math.max(VW / sw, VH / sh) * (1.07 + .035 * Math.sin(T * .035) + .025 * filmSm(clamp(since / 6, 0, 1)));
    const photo = (c, al) => { c.save(); c.globalAlpha = al; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
      c.translate(VW / 2 + Math.sin(T * .045) * VW * .014, VH / 2 + Math.cos(T * .037) * VH * .012);
      c.drawImage(im, sx, sy, sw, sh, -sw * k / 2, -sh * k / 2, sw * k, sh * k); c.restore(); };
    photo(g, a);
    // maske katmanı: renk değişirken yazı, fotoğrafın tonlanmamış (biraz aydınlatılmış) hâlini gösterir
    FILM.p = FILM.ak ? filmIO(clamp(since / 2, 0, 1)) : 1;   // şeklin ekranı kaplama oranı
    FILM.m = (li >= 0 && mode === 'lyrics' ? (FILM.ak ? (since < 2.2 ? 1 : filmMask(since)) * filmSm(Math.min(1, FILM.p * 1.1)) : filmMask(since)) : 0) * a;
    if (FILM.m > .02){
      const cw = cv.width, ch = cv.height;
      if (!FILM.mc || FILM.mc.width !== cw || FILM.mc.height !== ch){ FILM.mc = document.createElement('canvas'); FILM.mc.width = cw; FILM.mc.height = ch; }
      const mx = FILM.mc.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, cw, ch); mx.setTransform(g.getTransform());
      photo(mx, 1);
      mx.save(); mx.globalCompositeOperation = 'screen'; mx.globalAlpha = .12; mx.fillStyle = '#fff1e0'; mx.fillRect(0, 0, VW, VH); mx.restore();
      FILM.pat = g.createPattern(FILM.mc, 'no-repeat');
    } else FILM.pat = null;
    // sıcak tonlama (sepya/pas) ve hafif soluklaştırma: fotoğraf yazının arkasında kalır
    g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = G.w * a; g.fillStyle = '#c98a5a'; g.fillRect(0, 0, VW, VH); g.restore();
    if (G.s > .01){ g.save(); g.globalCompositeOperation = 'saturation'; g.globalAlpha = G.s * a; g.fillStyle = '#808080'; g.fillRect(0, 0, VW, VH); g.restore();
      g.globalAlpha = G.s * .35 * a; g.fillStyle = '#9aa6aa'; g.fillRect(0, 0, VW, VH); }
    g.globalAlpha = G.d * a; g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
  } else {
    // fotoğraf yok: sıcak ışık lekeli zemin; maske anında yazının içi bu zeminin parlak hâlini gösterir
    const glow = (c, k) => { const x = VW * (.38 + .06 * Math.sin(T * .05)), y = VH * (.4 + .05 * Math.cos(T * .04)), r = c.createRadialGradient(x, y, 0, x, y, m * .75 * k);
      r.addColorStop(0, k > 1 ? '#e8b48a' : '#6b3a24'); r.addColorStop(.45, k > 1 ? '#a05a36' : '#2e1a12'); r.addColorStop(1, k > 1 ? '#4a2a1c' : P.bg); c.fillStyle = r; c.fillRect(0, 0, VW, VH); };
    glow(g, 1);
    FILM.p = FILM.ak ? filmIO(clamp(since / 2, 0, 1)) : 1;
    FILM.m = li >= 0 && mode === 'lyrics' ? (FILM.ak ? (since < 2.2 ? 1 : filmMask(since)) * filmSm(Math.min(1, FILM.p * 1.1)) : filmMask(since)) : 0;
    if (FILM.m > .02){
      const cw = cv.width, ch = cv.height;
      if (!FILM.mc || FILM.mc.width !== cw || FILM.mc.height !== ch){ FILM.mc = document.createElement('canvas'); FILM.mc.width = cw; FILM.mc.height = ch; }
      const mx = FILM.mc.getContext('2d'); mx.setTransform(1, 0, 0, 1, 0, 0); mx.clearRect(0, 0, cw, ch); mx.setTransform(g.getTransform()); glow(mx, 1.3);
      FILM.pat = g.createPattern(FILM.mc, 'no-repeat');
    } else FILM.pat = null;
    if (G.s > .01){ g.globalAlpha = G.s * .4; g.fillStyle = '#7d8a90'; g.fillRect(0, 0, VW, VH); }
    g.globalAlpha = G.d * .8; g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1;
  }
  // pozlama: satır başında kısa kıpırtı (bir an açılıp kapanır), vuruşta çok hafif nefes
  const flick = Math.exp(-since * 1.6) * filmSm(clamp(since / .5, 0, 1)) * .06 + (S.beatflash ? L.beat * .05 : 0) + G.l * .5;
  FILM.flash = Math.max(0, FILM.flash - (1 / 60) * .8);
  const fl = Math.max(flick, filmSm(FILM.flash) * .7);
  if (fl > .005){ g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = fl; g.fillStyle = '#ffe9cf'; g.fillRect(0, 0, VW, VH); g.restore(); }
  // maske anı: zemin satırın tonunun düz rengine boyanır (fotoğraf yalnız yazının içinden görünür)
  if (FILM.m > .01){
    const ak = FILM.ak, p = FILM.p, cx = VW * FILM.ax, cy = VH * FILM.ay, dg = Math.hypot(Math.max(cx, VW - cx), Math.max(cy, VH - cy));
    g.save(); g.fillStyle = S.gecis === 'ozel' && S.gecisRenk ? S.gecisRenk : FILM_G[FILM.gi].c; g.globalAlpha = (ak && p < 1 ? 1 : FILM.m) * .8;
    if (ak && p < 1){
      if ('filter' in g) g.filter = 'blur(' + (Math.min(VW, VH) * (.012 + .03 * p)).toFixed(1) + 'px)';   // yumuşak kenar
      g.beginPath();
      if (ak === 1){   // yıldız: iç yarıçapı ekranı kaplayana dek dönerek büyür
        const R = p * dg / .4, rot = (1 - p) * (1 - p) * 2.2 * FILM.ad;
        for (let i = 0; i < 10; i++){ const r = i % 2 ? R * .45 : R, an = -Math.PI / 2 + rot + i * Math.PI / 5; g.lineTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); }
        g.closePath();
      } else if (ak === 2) g.arc(cx, cy, p * dg * 1.02, 0, Math.PI * 2);
      else { const x = FILM.ad > 0 ? -VW * .2 : VW * 1.2, x2 = x + FILM.ad * p * VW * 1.4; g.moveTo(x, -10); g.lineTo(x2 + FILM.ad * VW * .2, -10); g.lineTo(x2, VH + 10); g.lineTo(x, VH + 10); g.closePath(); }
      g.fill();
      g.filter = 'none';
      if (ak === 1 && p > .02){ g.globalAlpha = .4 * (1 - p) * (1 - p); g.strokeStyle = P.fg; g.lineWidth = Math.max(1.5, Math.min(VW, VH) * .003); g.stroke(); }
    } else g.fillRect(0, 0, VW, VH);
    g.restore();
  }
  // film greni
  if (!FILM.gr){ const c = document.createElement('canvas'); c.width = c.height = 160; const x = c.getContext('2d'), d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4){ const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); FILM.gr = g.createPattern(c, 'repeat'); }
  if (!REDUCED){ const fr = Math.floor(nowS() * 24); if (fr !== FILM.gf){ FILM.gf = fr; FILM.gx = (Math.random() * 160) | 0; FILM.gy = (Math.random() * 160) | 0; }   // gren 24 kare/sn değişir (film gibi)
    g.save(); g.globalAlpha = .045; g.translate(FILM.gx, FILM.gy);
    g.fillStyle = FILM.gr; g.fillRect(-160, -160, VW + 320, VH + 320); g.restore(); }
  // kenar kararması
  const v = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, m * .75);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(10,5,3,.62)');
  g.fillStyle = v; g.fillRect(0, 0, VW, VH);
}
// film yazısı: harfler sırayla bulanıklıktan netleşip hafifçe yerine oturur; gelecek kelimeler görünmez
function drawFilm(b, w, age, P, st, a, U, V, anchor){
  if (TH.mod || st === 0 || age <= 0) return;
  const A = w.asc, D = w.desc, H = A + D, n = w.chars.length, cy = (D - A) / 2;
  const scr = setXform(anchor, U, V, w.s, w.w100 / 2, cy); if (!scr) return;
  g.font = w.font;
  const blurOk = 'filter' in g, dpr = window.KK && window.KK.dpr || devicePixelRatio || 1;
  const lag = Math.min(.075, .6 / Math.max(1, n));
  // renk değişirken yazı maske gibi arkadaki fotoğrafı gösterir (desen ekran piksellerine hizalanır)
  let pat = FILM.pat && FILM.m > .02 ? FILM.pat : null;
  if (pat){ try { pat.setTransform(g.getTransform().invertSelf()); } catch(_){ pat = null; } }
  for (let i = 0; i < n; i++){
    const q = clamp((age - i * lag) / .85, 0, 1); if (q <= 0) break;
    const eq = 1 - Math.pow(1 - q, 3), ad = (i + 1 < n ? w.offs[i + 1] : w.w100) - w.offs[i];
    g.fillStyle = P.fg;   // tek renk: soluk beyaz
    const bl = (1 - eq) * 20 * dpr;
    if (blurOk) g.filter = bl > .4 ? 'blur(' + bl.toFixed(1) + 'px)' : 'none';
    const al = a * .86 * Math.min(1, eq * 1.3), y = (1 - eq) * H * .08, mk = pat ? FILM.m : 0;
    if (mk < .98){ g.globalAlpha = al * (1 - mk); g.fillText(w.chars[i], w.offs[i], y); }
    if (mk > .02){ const fs = g.fillStyle; g.fillStyle = pat; g.globalAlpha = Math.min(1, al * 1.15) * mk; g.fillText(w.chars[i], w.offs[i], y); g.fillStyle = fs; }
  }
  if (blurOk) g.filter = 'none';
  // yıldız çıkartması: bazı satırların son kelimesinin ardında, kelime söylendikten sonra döne döne belirir
  const lw = lineWords[w.li];
  if (lw && w === lw[lw.length - 1] && hash01(w.li * 29 + 5) < .28){
    const q = easeOut(clamp((age - .5) / .5, 0, 1)); if (q <= 0) return;
    const r = H * .32, x = w.w100 + r * 1.7, y = -A * .1 + (hash01(w.li * 3) - .5) * H * .5, rot = (1 - q) * 2 + age * .25;
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(q, q); g.beginPath();
    for (let k = 0; k < 10; k++){ const rr = k % 2 ? r * .45 : r, an = -Math.PI / 2 + k * Math.PI / 5; g.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
    g.closePath(); g.globalAlpha = a * .8; g.fillStyle = P.fg; g.fill(); g.restore();
  }
}
// film: satır, son kelimesi söylendikten sonra sıradaki satır gelmeden yavaşça söner (sıradaki satırdan en geç 1 sn önce başlar)
function filmFade(b, T){
  const nx = lineWords[b.li + 1], lw = lineWords[b.li]; if (!nx || !nx.length || !lw) return 1;
  const t1 = nx[0].t - EARLY, f0 = Math.max(lw[lw.length - 1].t + .6, t1 - 1.4);
  if (T <= f0) return 1;
  return 1 - filmIO(clamp((T - f0) / Math.max(.35, t1 - f0), 0, 1));
}
