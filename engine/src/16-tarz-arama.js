/* ---------- Arama ----------
   Şarkı bir tarayıcıda gezinti olarak akar; tarayıcı penceresi 3D eğik bir düzlemdir, kamera o an okunan yazıya göre
   açısını ve uzaklığını ayarlar (yazı hep tam görünür). Satırlar dörtlü döngüyle gelir:
   1. arama: satır arama kutusuna (sonra adres çubuğuna) yazılır, öneriler açılır;
   2. sonuçlar: sonuç sayfası yavaşça yüklenir; sonuç başlıkları şarkının satırlarıdır (bağlantı), imleç söylenen kelimelerin
      üstünde gezer, sayfa biraz kayar; satır bitince imleç bağlantıya tıklar;
   3–4. site: tıklanan site yavaşça açılır (önce üst kısım, sonra başlık, sonra içerik); iki satır boyunca sitede kalınır,
      imleç sözlerin üstünde gezer, sayfa ikinci satıra kayar. Her döngüde başka tasarımda bir site açılır
      (koyu modern, gazete, renkli kartlar, akor sitesi, plak). Logo yazısı ayarlanabilir (S.aramaLogo). */
const ARA = {key: '', lines: null, cv: null, three: null, cam: null, lastT: null};
const ARA_C = {bg: '#202124', chrome: '#35363a', box: '#303134', line: '#3c4043', txt: '#e8eaed', sub: '#9aa0a6', acc: '#8ab4ff', bold: '#ffffff', url: '#bdc1c6', vis: '#c58af9'};
const ARA_LOGO = ['#4285f4', '#ea4335', '#fbbc05', '#4285f4', '#34a853', '#ea4335'];
const araF = (s, w) => (w || 400) + ' ' + s.toFixed(1) + 'px "Inter", "Segoe UI", system-ui, sans-serif';
const araSlug = s => s.toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 28);
const araName = () => S.aramaLogo || 'Coocle';
function araLines(){
  const key = (M.key || '') + ':' + lineWords.length; if (ARA.lines && ARA.key === key) return ARA.lines;
  const ls = []; lineWords.forEach((lw, li) => { if (!lw || !lw.length) return; const words = lw.map(w => (w.raw || '').trim()), times = lw.map(w => w.t - EARLY), last = times.length - 1;
    ls.push({li, words, times, t0: times[0], tEnd: times[last] + .45, ch: isChorusLi(li), text: words.join(' ')}); });
  ls.forEach((l, i) => { l.i = i; l.kind = ['ara', 'sonuc', 'sonuc2', 'site', 'site2'][i % 5]; l.cyc = Math.floor(i / 5); l.n = Math.round(1000 + hash01(l.li * 7) * 9e6); l.sec = (.2 + hash01(l.li * 3) * .6).toFixed(2).replace('.', ','); });
  ARA.lines = ls; ARA.key = key; return ls;
}
function araTyped(l, T){
  let s = '';
  l.words.forEach((w, k) => { const t = l.times[k], nt = l.times[k + 1] != null ? l.times[k + 1] : t + .5, d = clamp(nt - t, .12, .6) * .8;
    if (T < t) return; const n = Math.min(w.length, Math.ceil((T - t) / d * w.length)); s += (k ? ' ' : '') + w.slice(0, n); });
  return s;
}
function araFit(c, text, font, maxW){ c.font = font; if (c.measureText(text).width <= maxW) return text; let s = text; while (s.length > 1 && c.measureText(s + '…').width > maxW) s = s.slice(0, -1); return s + '…'; }
function araIcon(c, x, y, r, kind, col){
  c.strokeStyle = col; c.lineWidth = Math.max(1.5, r * .22); c.lineCap = 'round'; c.beginPath();
  if (kind === 'ara'){ c.arc(x - r * .15, y - r * .15, r * .62, 0, 6.283); c.moveTo(x + r * .3, y + r * .3); c.lineTo(x + r * .8, y + r * .8); }
  else if (kind === 'gecmis'){ c.arc(x, y, r * .78, 0, 6.283); c.moveTo(x, y - r * .42); c.lineTo(x, y); c.lineTo(x + r * .32, y + r * .22); }
  else if (kind === 'geri'){ c.moveTo(x + r * .6, y); c.lineTo(x - r * .6, y); c.moveTo(x - r * .1, y - r * .5); c.lineTo(x - r * .6, y); c.lineTo(x - r * .1, y + r * .5); }
  else if (kind === 'ileri'){ c.moveTo(x - r * .6, y); c.lineTo(x + r * .6, y); c.moveTo(x + r * .1, y - r * .5); c.lineTo(x + r * .6, y); c.lineTo(x + r * .1, y + r * .5); }
  else if (kind === 'yenile'){ c.arc(x, y, r * .55, -.4, 4.6); c.moveTo(x + r * .55, y - r * .55); c.lineTo(x + r * .5, y - .1 * r); c.lineTo(x + r * .1, y - r * .2); }
  else if (kind === 'kilit'){ c.rect(x - r * .4, y - r * .05, r * .8, r * .6); c.moveTo(x - r * .25, y - r * .05); c.arc(x, y - r * .2, r * .25, Math.PI, 0); }
  c.stroke();
}
function araLogo(c, text, x, y, size, align){
  c.font = araF(size, 500); c.textBaseline = 'middle'; let tw = 0; for (const ch of text) tw += c.measureText(ch).width;
  let xx = align === 'center' ? x - tw / 2 : x, n = 0; c.textAlign = 'left';
  for (const ch of text){ if (ch !== ' '){ c.fillStyle = ARA_LOGO[n % ARA_LOGO.length]; n++; } c.fillText(ch, xx, y); xx += c.measureText(ch).width; }
  return tw;
}
/* ---------- tarayıcı arayüzü (2D tuval; 3D düzleme doku olur) ---------- */
function araUI(c, W, H, T, st){
  const p = W < H, s = p ? W / 900 : W / 1600, f = v => v * s;
  c.save(); c.fillStyle = ARA_C.bg; c.fillRect(0, 0, W, H);
  const tabH = f(46), barH = f(56), top = tabH + barH;
  c.save(); c.beginPath(); c.rect(0, top, W, H - top); c.clip(); c.translate(0, top - st.scroll);
  if (st.page === 'ana') araHome(c, W, H - top, f, st, T);
  else if (st.page === 'sonuc') araSerp(c, W, H - top, f, st, T, p);
  else araSite(c, W, H - top, f, st, T, p);
  c.restore();
  if (st.load > 0 && st.load < 1){ c.fillStyle = ARA_C.acc; c.fillRect(0, top - f(3), W * st.load, f(3)); }
  // sekme çubuğu
  c.fillStyle = '#1a1b1e'; c.fillRect(0, 0, W, tabH);
  const tw = Math.min(W * .4, f(320)); c.fillStyle = ARA_C.chrome; c.beginPath(); c.roundRect(f(12), f(8), tw, tabH - f(8), [f(10), f(10), 0, 0]); c.fill();
  c.fillStyle = st.page === 'site' ? '#34a853' : '#4285f4'; c.beginPath(); c.arc(f(32), tabH / 2 + f(4), f(7), 0, 6.283); c.fill();
  c.fillStyle = ARA_C.txt; c.font = araF(f(15), 500); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(araFit(c, st.tabTitle, araF(f(15), 500), tw - f(60)), f(48), tabH / 2 + f(4));
  c.strokeStyle = ARA_C.sub; c.lineWidth = f(1.6); c.beginPath(); c.moveTo(f(12) + tw - f(24), tabH / 2); c.lineTo(f(12) + tw - f(16), tabH / 2 + f(8)); c.moveTo(f(12) + tw - f(16), tabH / 2); c.lineTo(f(12) + tw - f(24), tabH / 2 + f(8)); c.stroke();
  // adres çubuğu
  c.fillStyle = ARA_C.chrome; c.fillRect(0, tabH, W, barH);
  ['geri', 'ileri', 'yenile'].forEach((k, j) => araIcon(c, f(28 + j * 40), tabH + barH / 2, f(11), k, j === 1 ? '#6f7377' : ARA_C.txt));
  const ox = f(140), ow = W - ox - f(70), oy = tabH + f(9), oh = barH - f(18), omFocus = st.omni != null, dd = omFocus && st.sug && st.sug.length ? st.sug.length * f(44) + f(10) : 0;
  c.fillStyle = '#202124'; c.beginPath(); c.roundRect(ox, oy, ow, oh + dd, omFocus && dd ? [oh / 2, oh / 2, f(12), f(12)] : oh / 2); c.fill();
  if (omFocus){ c.strokeStyle = ARA_C.acc; c.lineWidth = f(2); c.stroke(); }
  c.font = araF(f(16), 400); c.textBaseline = 'middle';
  if (omFocus){ araIcon(c, ox + f(22), oy + oh / 2, f(8), 'ara', ARA_C.sub); c.fillStyle = ARA_C.txt; const tt = st.omni; let sh = tt; while (sh.length > 1 && c.measureText(sh).width > ow - f(80)) sh = sh.slice(1); c.fillText(sh, ox + f(44), oy + oh / 2);
    if (Math.floor(T * 2.4) % 2 === 0) c.fillRect(ox + f(46) + c.measureText(sh).width, oy + oh * .25, f(1.6), oh * .5);
    (st.sug || []).forEach((sg, j) => { const yy = oy + oh + f(5) + f(44) * (j + .5); if (!j){ c.fillStyle = 'rgba(255,255,255,.06)'; c.fillRect(ox, yy - f(22), ow, f(44)); }
      araIcon(c, ox + f(22), yy, f(8), sg.k, ARA_C.sub); const low = tt.toLocaleLowerCase('tr'), full = araFit(c, sg.t.toLocaleLowerCase('tr'), araF(f(16), 400), ow - f(90)), pre = full.startsWith(low) ? full.slice(0, tt.length) : '';
      c.font = araF(f(16), 400); c.fillStyle = sg.k === 'gecmis' ? ARA_C.vis : ARA_C.txt; c.fillText(pre, ox + f(44), yy); const pw = c.measureText(pre).width; c.font = araF(f(16), pre ? 700 : 400); c.fillText(full.slice(pre.length), ox + f(44) + pw, yy);
      c.font = araF(f(13), 400); c.fillStyle = ARA_C.sub; c.textAlign = 'right'; c.fillText(sg.k === 'gecmis' ? 'Kaldır' : '', ox + ow - f(18), yy); c.textAlign = 'left'; }); }
  else { araIcon(c, ox + f(22), oy + oh / 2, f(8), 'kilit', ARA_C.sub); c.fillStyle = ARA_C.txt; const u = st.url, dot = u.indexOf('/'); c.fillText(dot > 0 ? u.slice(0, dot) : u, ox + f(44), oy + oh / 2);
    if (dot > 0){ const w0 = c.measureText(u.slice(0, dot)).width; c.fillStyle = ARA_C.sub; c.fillText(araFit(c, u.slice(dot), araF(f(16), 400), ow - f(100) - w0), ox + f(44) + w0, oy + oh / 2); } }
  c.fillStyle = '#8ab4ff'; c.beginPath(); c.arc(W - f(34), tabH + barH / 2, f(13), 0, 6.283); c.fill(); c.fillStyle = '#202124'; c.font = araF(f(13), 700); c.textAlign = 'center'; c.fillText('K', W - f(34), tabH + barH / 2 + f(1)); c.textAlign = 'left';
  // imleç
  if (st.cur){ const [cx, cy] = st.cur; c.save(); c.translate(cx, cy);
    if (st.clickA > 0){ c.strokeStyle = 'rgba(138,180,255,' + (st.clickA * .8).toFixed(2) + ')'; c.lineWidth = f(2.5); c.beginPath(); c.arc(0, 0, f(10) + (1 - st.clickA) * f(26), 0, 6.283); c.stroke(); }
    c.scale(f(1.15), f(1.15)); c.fillStyle = '#fff'; c.strokeStyle = '#000'; c.lineWidth = 1.4; c.beginPath();
    if (st.hand){ c.moveTo(0, 0); c.lineTo(0, 15); c.lineTo(-4, 11); c.lineTo(-7, 13); c.lineTo(-3, 5); c.lineTo(-3, 18); c.lineTo(9, 18); c.lineTo(11, 9); c.lineTo(3, 6); c.lineTo(3, 0); }
    else { c.moveTo(0, 0); c.lineTo(0, 19); c.lineTo(4.5, 14.5); c.lineTo(8, 22); c.lineTo(11, 20.5); c.lineTo(7.5, 13.5); c.lineTo(13.5, 13.5); }
    c.closePath(); c.fill(); c.stroke(); c.restore(); }
  c.restore();
}
function araHome(c, W, H, f, st, T){
  const bw = Math.min(W * .62, f(640)), bh = f(52), bx = (W - bw) / 2, by = H * .4;
  araLogo(c, araName(), W / 2, by - f(80), f(84), 'center');
  const dd = st.sug && st.sug.length ? st.sug.length * f(44) + f(10) : 0;
  c.fillStyle = ARA_C.box; c.beginPath(); c.roundRect(bx, by, bw, bh + dd, dd ? [bh / 2, bh / 2, f(14), f(14)] : bh / 2); c.fill(); c.strokeStyle = '#5f6368'; c.lineWidth = f(1); c.stroke();
  araIcon(c, bx + f(26), by + bh / 2, f(9), 'ara', ARA_C.sub); c.font = araF(f(18), 400); c.textBaseline = 'middle'; c.fillStyle = ARA_C.txt; c.textAlign = 'left';
  const tt = st.homeTyped || ''; c.fillText(tt, bx + f(52), by + bh / 2); if (Math.floor(T * 2.4) % 2 === 0) c.fillRect(bx + f(54) + c.measureText(tt).width, by + bh * .28, f(1.6), bh * .44);
  (st.sug || []).forEach((sg, j) => { const yy = by + bh + f(5) + f(44) * (j + .5); araIcon(c, bx + f(26), yy, f(8), sg.k, ARA_C.sub); const low = tt.toLocaleLowerCase('tr'), full = araFit(c, sg.t.toLocaleLowerCase('tr'), araF(f(17), 400), bw - f(80)), pre = full.startsWith(low) ? full.slice(0, tt.length) : '';
    c.font = araF(f(17), 400); c.fillStyle = sg.k === 'gecmis' ? ARA_C.vis : ARA_C.txt; c.fillText(pre, bx + f(52), yy); const pw = c.measureText(pre).width; c.font = araF(f(17), pre ? 700 : 400); c.fillText(full.slice(pre.length), bx + f(52) + pw, yy); });
  if (!dd){ c.font = araF(f(15), 400); c.textAlign = 'center'; ['Şarkıda Ara', 'Şansıma Dizeler'].forEach((t, k) => { const w2 = c.measureText(t).width + f(34), cx = W / 2 + (k ? 1 : -1) * (w2 / 2 + f(8)), cy = by + bh + f(52);
    c.fillStyle = '#303134'; c.beginPath(); c.roundRect(cx - w2 / 2, cy - f(18), w2, f(36), f(6)); c.fill(); c.fillStyle = ARA_C.txt; c.fillText(t, cx, cy); }); c.textAlign = 'left'; }
}
/* ---------- 3D: arayüz tuvali eğik bir düzlem ---------- */
function araThree(W, H){
  if (ARA.three === false) return false;
  if (ARA.three && ARA.three.W === W && ARA.three.H === H) return ARA.three;
  try {
    if (!window.THREE) throw 0;
    const r = ARA.three && ARA.three.r ? ARA.three.r : new THREE.WebGLRenderer({antialias: true, alpha: false, preserveDrawingBuffer: true}); r.setPixelRatio(1); r.outputColorSpace = THREE.SRGBColorSpace;
    const sc = new THREE.Scene(); sc.background = new THREE.Color('#0a0b0e'); sc.fog = new THREE.Fog('#0a0b0e', 18, 46);
    const cam = new THREE.PerspectiveCamera(38, 16 / 9, .1, 200);
    const tex = new THREE.CanvasTexture(ARA.cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = r.capabilities.getMaxAnisotropy(); tex.minFilter = THREE.LinearMipmapLinearFilter;
    const pw = 16, ph = pw * H / W, plane = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({map: tex})); sc.add(plane);
    const mk = (stops, add) => { const cv2 = document.createElement('canvas'); cv2.width = cv2.height = 128; const x2 = cv2.getContext('2d'), gr = x2.createRadialGradient(64, 64, 6, 64, 64, 64); stops.forEach(([o, col]) => gr.addColorStop(o, col)); x2.fillStyle = gr; x2.fillRect(0, 0, 128, 128);
      return new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv2), transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending}); };
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(pw * 1.35, ph * 1.35), mk([[0, 'rgba(0,0,0,.85)'], [1, 'rgba(0,0,0,0)']])); shadow.position.set(.6, -.8, -1.6); sc.add(shadow);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(pw * 2.2, ph * 2.2), mk([[0, 'rgba(110,140,255,.35)'], [1, 'rgba(110,140,255,0)']], true)); halo.position.z = -4; sc.add(halo);
    const grid = new THREE.GridHelper(140, 70, 0x1c2030, 0x141722); grid.position.y = -ph / 2 - 3; sc.add(grid);
    // keskinlik: kameranın baktığı bölge her karede yüksek çözünürlükte ayrıca çizilip öne konur
    const DW = W >= H ? (APP ? 1600 : 2400) : (APP ? 1000 : 1400), DH = Math.round(DW * H / W); ARA.cvD = document.createElement('canvas'); ARA.cvD.width = DW; ARA.cvD.height = DH;
    const dtex = new THREE.CanvasTexture(ARA.cvD); dtex.colorSpace = THREE.SRGBColorSpace; dtex.generateMipmaps = false; dtex.minFilter = THREE.LinearFilter; dtex.anisotropy = r.capabilities.getMaxAnisotropy();
    const detail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: dtex, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1})); sc.add(detail);
    ARA.three = {r, sc, cam, tex, plane, pw, ph, W, H, halo, dtex, detail}; return ARA.three;
  } catch (e){ ARA.three = false; return false; }
}
/* ---------- söz satırı çizimi: sarılır, söylenen kelimeler işaretlenir; imlecin gideceği yer ve odak kutusu döner ---------- */
function araLyr(c, l, x, y, maxW, font, lh, T, sty){
  c.font = font; const sp = c.measureText(' ').width, out = {at: null, rect: null};
  let cx = x, row = 0, k0 = -1; l.words.forEach((w, k) => { if (T >= l.times[k]) k0 = k; });
  const pos = l.words.map(w => { const ww = c.measureText(w).width; if (cx > x && cx + ww > x + maxW){ cx = x; row++; } const p0 = {x: cx, y: y + row * lh, w: ww}; cx += ww + sp; return p0; });
  const chH = sty.chord ? lh * .6 : 0;
  pos.forEach((p0, k) => {
    const on = T >= l.times[k], a = clamp((T - l.times[k]) / .18, 0, 1), now = k === k0, yy = p0.y + chH * (row + 1) * 0 + (sty.chord ? (Math.floor((p0.y - y) / lh)) * chH + chH : 0);
    if (sty.chord && (k % 2 === 0 || k === 0)){ const CH = ['Am', 'F', 'C', 'G', 'Em', 'Dm', 'E7', 'Am7', 'Fmaj7', 'G/B']; c.save(); c.font = sty.chordFont; c.fillStyle = on ? sty.chordOn : sty.chordCol; c.fillText(CH[Math.floor(hash01(l.li * 11 + k) * CH.length)], p0.x, yy - lh * .92); c.restore(); }
    if (on && sty.mark){ c.save(); c.globalAlpha = .9 * a; c.fillStyle = sty.mark; c.fillRect(p0.x - lh * .06, yy - lh * .72, (p0.w + lh * .12) * a, lh * .86); c.restore(); }
    c.font = font; c.fillStyle = on ? sty.sung : sty.unsung; if (now && sty.now) c.fillStyle = sty.now; c.fillText(l.words[k], p0.x, yy);
    if ((sty.under && on) || (now && sty.hover)){ c.fillRect(p0.x, yy + lh * .1, p0.w * (now ? a : 1), Math.max(1.5, lh * .04)); }
    if (now) out.at = [p0.x + p0.w * .55, yy - lh * .3];
  });
  if (!out.at) out.at = [pos[0].x + pos[0].w * .3, pos[0].y - lh * .3];
  const rows = row + 1, h = rows * lh + rows * chH; out.rect = [x - lh * .2, y - lh * .9 - chH, Math.min(maxW, Math.max(...pos.map(p0 => p0.x + p0.w)) - x) + lh * .4, h + lh * .3]; out.h = h; out.k0 = k0;
  return out;
}
/* ---------- sonuç sayfası: başlıklar şarkı satırları ---------- */
function araSerp(c, W, H, f, st, T, p){
  const q = st.q, ls = st.ls, cur = st.l, lx = p ? f(28) : f(180), colW = p ? W - f(56) : Math.min(W * .5, f(700));
  araLogo(c, araName(), p ? W / 2 : f(30), f(46), f(30), p ? 'center' : 'left');
  const bx = p ? f(20) : lx, by = p ? f(78) : f(24), bw = p ? W - f(40) : f(620), bh = f(46);
  c.fillStyle = ARA_C.box; c.beginPath(); c.roundRect(bx, by, bw, bh, bh / 2); c.fill(); c.strokeStyle = '#5f6368'; c.lineWidth = f(1); c.stroke();
  c.font = araF(f(16), 400); c.fillStyle = ARA_C.txt; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(araFit(c, q.text, araF(f(16), 400), bw - f(90)), bx + f(22), by + bh / 2); araIcon(c, bx + bw - f(28), by + bh / 2, f(9), 'ara', ARA_C.acc);
  let yy = by + bh + f(42); c.textBaseline = 'alphabetic'; c.font = araF(f(14), 500);
  let tx = lx; ['Tümü', 'Görseller', 'Videolar', 'Haberler', 'Daha fazla'].forEach((tb, k) => { c.fillStyle = k ? ARA_C.sub : ARA_C.txt; c.fillText(tb, tx, yy); const tw = c.measureText(tb).width; if (!k){ c.fillStyle = ARA_C.acc; c.fillRect(tx, yy + f(11), tw, f(3)); } tx += tw + f(26); });
  c.fillStyle = ARA_C.line; c.fillRect(0, yy + f(14), W, 1); yy += f(48);
  const A = st.reveal; c.globalAlpha = A;
  c.fillStyle = ARA_C.sub; c.font = araF(f(13), 400); c.fillText('Yaklaşık ' + q.n.toLocaleString('tr-TR') + ' sonuç (' + q.sec + ' saniye)', lx, yy); yy += f(38);
  if (q.ch){ c.font = araF(f(17), 400); c.fillStyle = '#f28b82'; const a = 'Bunu mu demek istediniz: '; c.fillText(a, lx, yy); const aw = c.measureText(a).width; c.font = 'italic ' + araF(f(17), 700); c.fillStyle = ARA_C.acc; c.fillText(araFit(c, q.text, 'italic ' + araF(f(17), 700), colW - aw), lx + aw, yy); yy += f(40); }
  const art = M.artist || 'Sanatçı', ttl = M.title || 'Şarkı', sites = [['Sözlerim', 'sozlerim.com'], ['Müzik Defteri', 'muzikdefteri.net'], ['Dizeler', 'dizeler.org'], ['Akorlar', 'akorlar.com'], ['Plak', 'plak.fm']];
  // sonuçlar: başlıkları sıradaki şarkı satırları (bağlantı); ilki söylenen satır
  const items = [ls[q.i + 1], ls[q.i + 2], ls[q.i + 3], ls[q.i + 4]].filter(Boolean);
  items.forEach((ln, k) => {
    const si = sites[(cur.cyc + (k === 1 ? 0 : k + 1)) % sites.length], ra = clamp((A - k * .12) / .6, 0, 1); c.globalAlpha = ra; const dy = (1 - ra) * f(14);
    c.fillStyle = '#303134'; c.beginPath(); c.arc(lx + f(13), yy - f(6) + dy, f(13), 0, 6.283); c.fill(); c.fillStyle = ARA_C.txt; c.font = araF(f(12), 700); c.textAlign = 'center'; c.fillText(si[0][0], lx + f(13), yy - f(2) + dy); c.textAlign = 'left';
    c.font = araF(f(14), 500); c.fillText(si[0], lx + f(34), yy - f(10) + dy); c.fillStyle = ARA_C.url; c.font = araF(f(12), 400); c.fillText(araFit(c, si[1] + ' › ' + araSlug(art) + ' › ' + araSlug(ln.text), araF(f(12), 400), colW - f(40)), lx + f(34), yy + f(6) + dy);
    yy += f(40);
    const me = ln === cur, past = ln.i < cur.i, r = araLyr(c, ln, lx, yy + dy, colW, araF(f(me ? 26 : 23), 400), f(me ? 32 : 29), me ? T : past ? 1e9 : -1e9, me ? {sung: ARA_C.vis, unsung: ARA_C.acc, now: '#d7aefb', hover: true, under: false} : past ? {sung: ARA_C.vis, unsung: ARA_C.vis} : {sung: ARA_C.acc, unsung: ARA_C.acc});
    if (me){ st.at = r.at; st.focusRect = [r.rect[0], r.rect[1] - f(60), Math.max(r.rect[2], f(420)), r.rect[3] + f(110)]; if (st.clicked) { c.fillStyle = ARA_C.vis; } }
    yy += r.h + f(4); c.font = araF(f(14), 400); c.fillStyle = ARA_C.sub;
    const sn = araFit(c, (ls[ln.i - 1] ? ls[ln.i - 1].text + ' … ' : '') + ln.text + (ls[ln.i + 1] ? ' … ' + ls[ln.i + 1].text : ''), araF(f(14), 400), colW); c.fillText(sn, lx, yy);
    yy += f(50);
    if (k === 0 && !p){ c.globalAlpha = A; c.fillStyle = ARA_C.txt; c.font = araF(f(20), 500); c.fillText('Diğer kullanıcılar şunları da sordu', lx, yy); yy += f(16);
      [q.text + ' ne demek?', q.text + ' hangi şarkı?', art + ' kimdir?'].forEach(qq => { c.fillStyle = ARA_C.line; c.fillRect(lx, yy, colW, 1); yy += f(36); c.fillStyle = ARA_C.txt; c.font = araF(f(16), 400); c.fillText(araFit(c, qq, araF(f(16), 400), colW - f(40)), lx, yy - f(8));
        c.strokeStyle = ARA_C.sub; c.lineWidth = f(1.6); c.beginPath(); c.moveTo(lx + colW - f(18), yy - f(18)); c.lineTo(lx + colW - f(11), yy - f(11)); c.lineTo(lx + colW - f(4), yy - f(18)); c.stroke(); yy += f(6); });
      c.fillStyle = ARA_C.line; c.fillRect(lx, yy, colW, 1); yy += f(44); }
  });
  // sağda bilgi kartı
  c.globalAlpha = A;
  if (!p){ const kx = lx + colW + f(70), kw = W - kx - f(60); if (kw > f(260)){ let ky = f(130); c.strokeStyle = ARA_C.line; c.lineWidth = 1; c.beginPath(); c.roundRect(kx, ky, kw, f(330), f(12)); c.stroke();
    const im = filmImage(); if (im){ c.save(); c.beginPath(); c.roundRect(kx + f(1), ky + f(1), kw - f(2), f(150), [f(12), f(12), 0, 0]); c.clip(); modCrop(c, im, kx, ky, kw, f(150), 1, .5, .4); c.restore(); }
    else { const gr = c.createLinearGradient(kx, ky, kx + kw, ky + f(150)); gr.addColorStop(0, '#3b2f6b'); gr.addColorStop(1, '#6b2f4f'); c.fillStyle = gr; c.beginPath(); c.roundRect(kx, ky, kw, f(150), [f(12), f(12), 0, 0]); c.fill(); }
    ky += f(190); c.fillStyle = ARA_C.txt; c.font = araF(f(26), 500); c.fillText(araFit(c, ttl, araF(f(26), 500), kw - f(40)), kx + f(20), ky); ky += f(28); c.fillStyle = ARA_C.sub; c.font = araF(f(15), 400); c.fillText('Şarkı · ' + art, kx + f(20), ky);
    ky += f(40); c.fillStyle = ARA_C.txt; c.font = araF(f(14), 400); c.fillText(araFit(c, '“' + q.text + '”', araF(f(14), 400), kw - f(40)), kx + f(20), ky); ky += f(34); c.fillStyle = ARA_C.acc; c.fillText('Sözlerin tamamını göster', kx + f(20), ky); } }
  c.globalAlpha = 1;
}
/* ---------- siteler: her döngüde başka tasarım ---------- */
const ARA_SITES = ['sozlerim', 'defter', 'dizeler', 'akor', 'plak'];
function araSite(c, W, H, f, st, T, p){
  const d = st.design, R = st.reveal, rv = (a, b) => clamp((R - a) / (b - a), 0, 1), lines = st.block, art = M.artist || 'Sanatçı', ttl = M.title || 'Şarkı', im = filmImage();
  const mx = p ? f(30) : Math.max(f(70), (W - f(1180)) / 2), cw = p ? W - f(60) : Math.min(f(1180), W - f(140));
  let y = 0; const res = {};
  const lyr = (ln, x, yy, mw, font, lh, sty) => { const me = ln === st.l, r = araLyr(c, ln, x, yy, mw, font, lh, me ? T : (ln.i < st.l.i ? 1e9 : -1e9), sty); if (me){ st.at = r.at; st.focusRect = r.rect; } return r; };
  c.textBaseline = 'alphabetic'; c.textAlign = 'left';
  if (d === 'sozlerim'){ // koyu modern
    c.fillStyle = '#111214'; c.fillRect(0, 0, W, H + st.scroll + f(400));
    c.globalAlpha = rv(0, .25); c.fillStyle = '#1a1b1f'; c.fillRect(0, 0, W, f(70)); c.fillStyle = '#8ab4ff'; c.font = araF(f(24), 800); c.fillText('sözlerim', mx, f(44));
    if (!p){ c.font = araF(f(15), 500); c.fillStyle = ARA_C.sub; let x = mx + f(200); ['Şarkılar', 'Sanatçılar', 'Albümler', 'Listeler'].forEach(t => { c.fillText(t, x, f(42)); x += c.measureText(t).width + f(30); }); }
    c.globalAlpha = rv(.15, .45); c.font = araF(f(13), 400); c.fillStyle = ARA_C.sub; c.fillText('Ana sayfa  ›  ' + art + '  ›  ' + ttl, mx, f(120));
    c.fillStyle = '#fff'; c.font = araF(f(46), 800); c.fillText(araFit(c, ttl, c.font, cw * .6), mx, f(180)); c.fillStyle = ARA_C.sub; c.font = araF(f(17), 500); c.fillText(art + ' · Şarkı sözleri', mx, f(214));
    const imW = p ? 0 : f(320); if (!p){ c.save(); c.beginPath(); c.roundRect(mx + cw - imW, f(110), imW, imW, f(16)); c.clip(); if (im) modCrop(c, im, mx + cw - imW, f(110), imW, imW, 1, .5, .4); else { c.fillStyle = '#2d3a6b'; c.fillRect(mx + cw - imW, f(110), imW, imW); } c.restore(); }
    y = f(300); c.globalAlpha = rv(.35, .7);
    lines.forEach((ln, j) => { c.fillStyle = '#8ab4ff'; c.fillRect(mx, y - f(40), f(4), f(10)); c.fillStyle = ARA_C.sub; c.font = araF(f(13), 600); c.fillText((ln.i + 1) + '. DİZE', mx + f(14), y - f(31));
      const r = lyr(ln, mx, y + f(10), cw - imW - f(60), araF(f(p ? 44 : 50), 800), f(p ? 54 : 62), {sung: '#fff', unsung: 'rgba(232,234,237,.3)', mark: ln.ch ? 'rgba(255,207,90,.3)' : 'rgba(138,180,255,.28)', hover: true}); y += r.h + f(110); });
  } else if (d === 'defter'){ // açık renk gazete
    c.fillStyle = '#f6f1e7'; c.fillRect(0, 0, W, H + st.scroll + f(400));
    c.globalAlpha = rv(0, .3); c.fillStyle = '#1d1b18'; c.font = '400 ' + f(p ? 40 : 54).toFixed(1) + 'px "Gloock", Georgia, serif'; c.textAlign = 'center'; c.fillText('Müzik Defteri', W / 2, f(70));
    c.fillRect(mx, f(92), cw, f(3)); c.fillRect(mx, f(100), cw, f(1)); c.font = araF(f(13), 600); c.fillStyle = '#6b655c'; c.fillText(('Şarkılar · Söyleşiler · Listeler · ' + new Date().toLocaleDateString('tr-TR', {day: 'numeric', month: 'long', year: 'numeric'})).toLocaleUpperCase('tr'), W / 2, f(126)); c.textAlign = 'left';
    c.globalAlpha = rv(.2, .5); c.fillStyle = '#b3261e'; c.font = araF(f(13), 700); c.fillText('ŞARKI SÖZLERİ', mx, f(178)); c.fillStyle = '#1d1b18'; c.font = '400 ' + f(p ? 36 : 46).toFixed(1) + 'px "Gloock", Georgia, serif'; c.fillText(araFit(c, art + ': ' + ttl, c.font, cw), mx, f(232));
    c.fillStyle = '#6b655c'; c.font = 'italic ' + araF(f(16), 400); c.fillText('Şarkının en çok aranan dizeleri ve hikâyesi', mx, f(266));
    y = f(340); c.globalAlpha = rv(.4, .75); const colw = p ? cw : cw * .62;
    lines.forEach(ln => { c.fillStyle = '#b3261e'; c.font = '400 ' + f(70).toFixed(1) + 'px "Gloock", serif'; c.fillText('“', mx - f(6), y + f(10));
      const r = lyr(ln, mx + f(42), y, colw - f(42), '400 ' + f(p ? 38 : 44).toFixed(1) + 'px "Gloock", Georgia, serif', f(p ? 48 : 56), {sung: '#1d1b18', unsung: 'rgba(29,27,24,.25)', now: '#b3261e', hover: true});
      y += r.h + f(30); c.fillStyle = '#6b655c'; c.font = araF(f(16), 400); const body = [st.ls[ln.i - 1], st.ls[ln.i + 1]].filter(Boolean).map(x => x.text).join(' — ');
      c.fillText(araFit(c, 'Dizenin öncesi ve sonrası: ' + body, c.font, colw), mx, y); y += f(70); c.fillStyle = 'rgba(29,27,24,.15)'; c.fillRect(mx, y - f(40), colw, 1); });
    if (!p){ const sx = mx + cw * .68, sw = cw * .32; c.fillStyle = '#1d1b18'; c.font = araF(f(13), 700); c.fillText('EN ÇOK OKUNANLAR', sx, f(340)); let yy = f(380);
      st.ls.slice(0, 6).forEach((ln, j) => { c.fillStyle = '#b3261e'; c.font = '400 ' + f(30).toFixed(1) + 'px "Gloock", serif'; c.fillText(String(j + 1), sx, yy + f(8)); c.fillStyle = '#1d1b18'; c.font = araF(f(16), 500); c.fillText(araFit(c, ln.text, c.font, sw - f(40)), sx + f(34), yy); yy += f(52); }); }
  } else if (d === 'dizeler'){ // renkli kartlar
    const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#3b1d8f'); gr.addColorStop(.55, '#8a2be2'); gr.addColorStop(1, '#ff5fa2'); c.fillStyle = gr; c.fillRect(0, 0, W, H + st.scroll + f(400));
    c.globalAlpha = rv(0, .3); c.fillStyle = '#fff'; c.font = '800 ' + f(26).toFixed(1) + 'px "Montserrat", sans-serif'; c.fillText('DİZELER', mx, f(50)); c.font = araF(f(15), 600); c.fillStyle = 'rgba(255,255,255,.75)'; c.textAlign = 'right'; c.fillText('Keşfet   Popüler   Giriş', mx + cw, f(48)); c.textAlign = 'left';
    c.globalAlpha = rv(.2, .5); c.fillStyle = '#fff'; c.font = '800 ' + f(p ? 40 : 58).toFixed(1) + 'px "Montserrat", sans-serif'; c.fillText(araFit(c, ttl.toLocaleUpperCase('tr'), c.font, cw), mx, f(150)); c.font = araF(f(18), 600); c.fillStyle = 'rgba(255,255,255,.8)'; c.fillText(art, mx, f(186));
    y = f(260); c.globalAlpha = rv(.4, .75);
    lines.forEach(ln => { const me = ln === st.l, ch = f(p ? 210 : 190); c.fillStyle = me ? 'rgba(255,255,255,.16)' : 'rgba(255,255,255,.08)'; c.beginPath(); c.roundRect(mx, y, cw, ch, f(24)); c.fill(); c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = f(1.5); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.font = araF(f(14), 700); c.fillText('♪  ' + (ln.ch ? 'NAKARAT' : (ln.i + 1) + '. DİZE'), mx + f(30), y + f(42));
      lyr(ln, mx + f(30), y + f(110), cw - f(60), '800 ' + f(p ? 36 : 44).toFixed(1) + 'px "Montserrat", sans-serif', f(p ? 46 : 54), {sung: '#fff', unsung: 'rgba(255,255,255,.32)', now: '#ffe86b', hover: false});
      c.fillStyle = 'rgba(255,255,255,.85)'; c.font = araF(f(15), 600); c.fillText('♥ ' + (120 + Math.floor(hash01(ln.li) * 900)) + '    Paylaş', mx + f(30), y + ch - f(22)); y += ch + f(30); });
  } else if (d === 'akor'){ // akor sitesi
    c.fillStyle = '#fafafa'; c.fillRect(0, 0, W, H + st.scroll + f(400));
    c.globalAlpha = rv(0, .3); c.fillStyle = '#e8590c'; c.fillRect(0, 0, W, f(64)); c.fillStyle = '#fff'; c.font = '700 ' + f(24).toFixed(1) + 'px "JetBrains Mono", monospace'; c.fillText('akorlar', mx, f(42)); c.font = araF(f(14), 600); c.textAlign = 'right'; c.fillText('Akor Ara   Gitar   Piyano', mx + cw, f(40)); c.textAlign = 'left';
    c.globalAlpha = rv(.2, .5); c.fillStyle = '#212529'; c.font = araF(f(p ? 34 : 40), 700); c.fillText(araFit(c, ttl + ' Akorları', c.font, cw), mx, f(130)); c.fillStyle = '#868e96'; c.font = araF(f(16), 500); c.fillText(art + ' · Ton: Am · Ritim: 4/4 · Kapo yok', mx, f(164));
    if (!p){ ['Transpoze  −  +', 'Otomatik kaydır', 'Yazdır'].forEach((t, j) => { c.fillStyle = '#fff'; c.strokeStyle = '#dee2e6'; c.lineWidth = 1; c.beginPath(); c.roundRect(mx + j * f(190), f(186), f(176), f(40), f(8)); c.fill(); c.stroke(); c.fillStyle = '#495057'; c.font = araF(f(14), 600); c.fillText(t, mx + j * f(190) + f(16), f(212)); }); }
    y = f(310); c.globalAlpha = rv(.4, .75);
    lines.forEach(ln => { c.fillStyle = '#adb5bd'; c.font = '500 ' + f(13).toFixed(1) + 'px "JetBrains Mono", monospace'; c.fillText(ln.ch ? '[Nakarat]' : '[Kıta]', mx, y - f(30));
      const r = lyr(ln, mx, y + f(40), cw * (p ? 1 : .72), '700 ' + f(p ? 30 : 36).toFixed(1) + 'px "JetBrains Mono", monospace', f(p ? 40 : 48), {sung: '#212529', unsung: '#ced4da', now: '#e8590c', hover: true, chord: true, chordFont: '700 ' + f(p ? 20 : 22).toFixed(1) + 'px "JetBrains Mono", monospace', chordCol: '#f8b48a', chordOn: '#e8590c'}); y += r.h + f(90); });
    if (!p){ const dx = mx + cw * .78, dw = cw * .22; c.fillStyle = '#212529'; c.font = araF(f(14), 700); c.fillText('AKOR ŞEMALARI', dx, f(310)); ['Am', 'F', 'C', 'G'].forEach((ch, j) => { const ox = dx + (j % 2) * dw * .5, oy = f(340) + Math.floor(j / 2) * f(150);
      c.fillStyle = '#495057'; c.font = '700 ' + f(16).toFixed(1) + 'px "JetBrains Mono", monospace'; c.fillText(ch, ox + f(20), oy + f(16)); c.strokeStyle = '#495057'; c.lineWidth = 1; for (let a = 0; a < 6; a++){ c.beginPath(); c.moveTo(ox + f(8) + a * f(14), oy + f(28)); c.lineTo(ox + f(8) + a * f(14), oy + f(108)); c.stroke(); } for (let b = 0; b < 5; b++){ c.beginPath(); c.moveTo(ox + f(8), oy + f(28) + b * f(20)); c.lineTo(ox + f(78), oy + f(28) + b * f(20)); c.stroke(); }
      c.fillStyle = '#e8590c'; for (let n = 0; n < 3; n++){ c.beginPath(); c.arc(ox + f(8) + Math.floor(hash01(j * 7 + n) * 6) * f(14), oy + f(38) + Math.floor(hash01(j * 3 + n) * 3) * f(20), f(5), 0, 6.283); c.fill(); } }); }
  } else { // plak
    c.fillStyle = '#1a120d'; c.fillRect(0, 0, W, H + st.scroll + f(400));
    c.globalAlpha = rv(0, .3); c.fillStyle = '#ff8a3d'; c.font = '800 ' + f(28).toFixed(1) + 'px "Bodoni Moda", serif'; c.fillText('Plak', mx, f(52)); c.fillStyle = '#c9a98a'; c.font = araF(f(14), 500); c.fillText('Dinle · Oku · Biriktir', mx + f(80), f(50));
    const rr = p ? f(150) : f(230), rx = p ? W / 2 : mx + cw - rr, ry = p ? f(250) : f(320), rot = T * 3.5;
    c.globalAlpha = rv(.15, .5); c.save(); c.translate(rx, ry); c.rotate(rot); c.fillStyle = '#0b0b0b'; c.beginPath(); c.arc(0, 0, rr, 0, 6.283); c.fill(); c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = 1; for (let k = rr * .38; k < rr; k += f(6)){ c.beginPath(); c.arc(0, 0, k, 0, 6.283); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rr, -.4, .1); c.fill(); c.beginPath(); c.arc(0, 0, rr * .34, 0, 6.283); c.clip(); if (im) modCrop(c, im, -rr * .34, -rr * .34, rr * .68, rr * .68, 1, .5, .4); else { c.fillStyle = '#ff8a3d'; c.fillRect(-rr, -rr, rr * 2, rr * 2); } c.restore();
    c.fillStyle = '#1a120d'; c.beginPath(); c.arc(rx, ry, f(6), 0, 6.283); c.fill();
    c.globalAlpha = rv(.25, .55); c.fillStyle = '#f3e3c3'; c.font = '800 ' + f(p ? 36 : 48).toFixed(1) + 'px "Bodoni Moda", serif'; const tx = p ? mx : mx, ty = p ? f(460) : f(180); c.fillText(araFit(c, ttl, c.font, p ? cw : cw - rr * 2 - f(40)), tx, ty); c.fillStyle = '#c9a98a'; c.font = araF(f(17), 500); c.fillText('A1 · ' + art, tx, ty + f(36));
    y = p ? f(580) : f(300); c.globalAlpha = rv(.4, .75);
    lines.forEach(ln => { c.fillStyle = '#ff8a3d'; c.font = araF(f(13), 700); c.fillText('◉ ' + (ln.ch ? 'NAKARAT' : 'KITA') + '  ' + (ln.i + 1), mx, y - f(14));
      const r = lyr(ln, mx, y + f(46), p ? cw : cw - rr * 2 - f(60), '400 ' + f(p ? 38 : 46).toFixed(1) + 'px "Gloock", Georgia, serif', f(p ? 48 : 58), {sung: '#f3e3c3', unsung: 'rgba(243,227,195,.25)', now: '#ff8a3d', hover: true}); y += r.h + f(100); });
  }
  c.globalAlpha = 1;
}
/* ---------- ana çizim ---------- */
function drawArama(T, P, VW, VH, li){
  const ls = araLines(), port = VW < VH, W = port ? 900 : 1600, H = port ? 1600 : 1000;
  if (!ARA.cv || ARA.cv.width !== W || ARA.cv.height !== H){ ARA.cv = document.createElement('canvas'); ARA.cv.width = W; ARA.cv.height = H; if (ARA.three) ARA.three = {r: ARA.three.r}; }
  const c = ARA.cv.getContext('2d'), s = port ? W / 900 : W / 1600, top = (46 + 56) * s, f = v => v * s;
  const seek = ARA.lastT == null || Math.abs(T - ARA.lastT) > 1, dt = seek ? 1 : clamp(T - ARA.lastT, 0, .2);
  let i = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].t0 - .35) i = k;
  const l = ls[i], st = {page: 'ana', scroll: 0, load: 0, url: araName().toLocaleLowerCase('tr') + '.com', tabTitle: araName(), omni: null, sug: null, cur: null, clickA: 0, hand: false, ls, reveal: 1};
  const sugFor = j => { const out = [{t: ls[j].text, k: 'ara'}]; for (let q = j + 1; q < ls.length && out.length < 4; q++) if (!out.some(o => o.t === ls[q].text)) out.push({t: ls[q].text, k: 'ara'});
    for (let q = j - 1; q >= 0 && out.length < 5; q--) if (!out.some(o => o.t === ls[q].text)) out.push({t: ls[q].text, k: 'gecmis'}); return out; };
  // bir sitenin durumu: o döngünün iki satırı; açılış = sonuç satırının sonu
  const siteSt = (ln, t) => { const cyc = ln.cyc, a = ls[cyc * 5 + 3], b = ls[cyc * 5 + 4], sr = ls[cyc * 5 + 2], open = sr ? sr.tEnd + .05 : a.t0 - 1; const design = window.__araDesign || ARA_SITES[cyc % ARA_SITES.length];   // __araDesign: yalnız test için
    const dom = {sozlerim: 'sozlerim.com', defter: 'muzikdefteri.net', dizeler: 'dizeler.org', akor: 'akorlar.com', plak: 'plak.fm'}[design];
    return {page: 'site', design, l: ln, block: [a, b].filter(Boolean), dom, url: dom + '/' + araSlug(M.artist || 'sanatci') + '/' + araSlug(a.text), tabTitle: (M.title || 'Şarkı') + ' | ' + dom.split('.')[0], load: clamp((t - open) / 1.1, 0, 1), reveal: clamp((t - open - .25) / 1.1, 0, 1)}; };
  let mode = 'ana', focus = null;
  if (l){
    if (l.kind === 'ara'){ const typed = T < l.tEnd ? araTyped(l, T) : l.text, prevSite = ls[i - 1] && (ls[i - 1].kind === 'site' || ls[i - 1].kind === 'site2') ? ls[i - 1] : null;
      if (!prevSite){ st.homeTyped = typed; st.sug = typed && T < l.tEnd ? sugFor(i) : null; mode = 'yaz'; }
      else { Object.assign(st, siteSt(prevSite, T)); st.l = prevSite; st.omni = typed; st.sug = typed && T < l.tEnd ? sugFor(i) : null; mode = 'adres'; }
      if (T >= l.tEnd && !ls[i + 1]){ st.page = 'sonuc'; st.q = l; st.l = l; st.reveal = clamp((T - l.tEnd) / 1, 0, 1); }
    } else if (l.kind === 'sonuc' || l.kind === 'sonuc2'){ const q = ls[i - (l.kind === 'sonuc' ? 1 : 2)]; st.page = 'sonuc'; st.q = q; st.l = l; st.load = clamp((T - q.tEnd) / 1, 0, 1); st.reveal = clamp((T - q.tEnd - .3) / .9, 0, 1);
      st.url = araName().toLocaleLowerCase('tr') + '.com/search?q=' + araSlug(q.text).replace(/-/g, '+'); st.tabTitle = q.text + ' - ' + araName(); st.clicked = l.kind === 'sonuc2' && T >= l.tEnd; if (st.clicked) st.clickA = clamp(1 - (T - l.tEnd) / .4, 0, 1); mode = 'sonuc'; st.link = true; }
    else { Object.assign(st, siteSt(l, T)); mode = 'site'; }
  }
  // kaydırma: odak kutusu ekranın üst üçte birine gelsin (yumuşak)
  const prevKey = ARA.pageKey, pageKey = st.page + ':' + (st.page === 'site' ? st.design + st.l.cyc : st.page === 'sonuc' ? st.q.i : '');
  if (pageKey !== prevKey || seek){ ARA.scroll = 0; ARA.scrollT = 0; ARA.pageKey = pageKey; }
  st.scroll = ARA.scroll || 0;
  araUI(c, W, H, T, st);
  if (st.focusRect && st.page !== 'ana'){ const want = Math.max(0, st.focusRect[1] - (H - top) * (port ? .22 : .18)); ARA.scrollT = want; }
  ARA.scroll = (ARA.scroll || 0) + ((ARA.scrollT || 0) - (ARA.scroll || 0)) * (seek ? 1 : clamp(dt * 1.6, 0, 1));
  // imleç: söylenen kelimeye süzülür (sonuç sayfasında bağlantıda el işareti)
  if (st.at && st.page !== 'ana' && st.omni == null){ const tgt = [st.at[0] + f(8), st.at[1] + top - st.scroll + f(6)];
    ARA.cur = !ARA.cur || seek ? tgt.slice() : [ARA.cur[0] + (tgt[0] - ARA.cur[0]) * clamp(dt * 7, 0, 1), ARA.cur[1] + (tgt[1] - ARA.cur[1]) * clamp(dt * 7, 0, 1)];
    st.cur = ARA.cur; st.hand = !!st.link || st.page === 'site'; }
  araUI(c, W, H, T, st);   // imleç ve son kaydırmayla
  // odak kutusu (tuval koordinatı)
  let fr;
  if (st.omni != null) fr = [f(140), (46 + 4) * s, Math.min(W - f(210), f(720)), f(44) + (st.sug ? st.sug.length * f(44) : 0) + f(30)];
  else if (st.page === 'ana') fr = [W / 2 - Math.min(W * .62, f(640)) / 2, top + (H - top) * .4 - f(140), Math.min(W * .62, f(640)), f(140) + (st.sug ? st.sug.length * f(44) + f(80) : f(110))];
  else if (st.focusRect) fr = [st.focusRect[0], st.focusRect[1] + top - st.scroll, st.focusRect[2], st.focusRect[3]];
  else fr = [W * .1, top, W * .8, H * .5];
  const TH3 = araThree(W, H);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  if (!TH3){ g.fillStyle = '#0a0b0e'; g.fillRect(0, 0, VW, VH); const k = Math.min(VW / W, VH / H) * .94; g.drawImage(ARA.cv, (VW - W * k) / 2, (VH - H * k) / 2, W * k, H * k); g.restore(); ARA.lastT = T; return; }
  const r = TH3.r, rw = Math.round(VW * (APP ? .8 : 1)), rh = Math.round(VH * (APP ? .8 : 1)), sz = r.getSize(new THREE.Vector2());
  if (sz.x !== rw || sz.y !== rh){ r.setSize(rw, rh, false); TH3.cam.aspect = rw / rh; TH3.cam.updateProjectionMatrix(); }
  TH3.tex.needsUpdate = true;
  // kamera: odak kutusunu ekrana sığdıracak uzaklık; her durumda farklı açı, yavaş salınım
  const cx = fr[0] + fr[2] / 2, cy = fr[1] + fr[3] / 2, fx = (cx / W - .5) * TH3.pw, fy = -(cy / H - .5) * TH3.ph, rwW = fr[2] / W * TH3.pw, rhW = fr[3] / H * TH3.ph;
  const tn = Math.tan(TH3.cam.fov * Math.PI / 360), asp = TH3.cam.aspect, yawB = {ana: 0, yaz: -.2, adres: -.24, sonuc: .28, site: [-.26, .24, -.18, .3, -.22][(st.l ? st.l.cyc : 0) % 5]}[mode], pitB = {ana: .05, yaz: .16, adres: .2, sonuc: -.1, site: .12}[mode];
  const dfit = Math.max(rwW * 1.5 / (2 * tn * asp), rhW * 1.6 / (2 * tn)) / Math.cos(Math.abs(yawB)), dist = clamp(dfit, 4.5, port ? 34 : 18);
  const want = {x: fx, y: fy, d: dist, yaw: yawB + Math.sin(T * .13) * .08, pit: pitB + Math.sin(T * .09) * .05};
  const kk = seek ? 1 : clamp(dt * 2.2, 0, 1);
  ARA.cam = !ARA.cam || seek ? want : Object.fromEntries(Object.keys(want).map(k => [k, ARA.cam[k] + (want[k] - ARA.cam[k]) * kk]));
  const C = ARA.cam, cam = TH3.cam;
  cam.position.set(C.x + Math.sin(C.yaw) * C.d, C.y + Math.sin(C.pit) * C.d, Math.cos(C.yaw) * Math.cos(C.pit) * C.d);
  cam.lookAt(C.x, C.y, 0); cam.rotation.z += Math.sin(T * .07) * .012;
  TH3.halo.material.opacity = .6 + .4 * (L.beat || 0);
  // ayrıntı bölgesi: kameranın gördüğü alanın biraz genişi, ayrıntı tuvalinin oranında
  { const vwW = 2 * C.d * tn * asp * 1.35, vhW = 2 * C.d * tn * 1.35, DW = ARA.cvD.width, DH = ARA.cvD.height;
    let rw2 = Math.min(W, vwW / TH3.pw * W), rh2 = Math.min(H, vhW / TH3.ph * H); if (rw2 / rh2 > DW / DH) rh2 = rw2 * DH / DW; else rw2 = rh2 * DW / DH;
    rw2 = Math.min(rw2, W); rh2 = Math.min(rh2, H);
    const ccx = (C.x / TH3.pw + .5) * W, ccy = (-C.y / TH3.ph + .5) * H, rx = clamp(ccx - rw2 / 2, 0, W - rw2), ry = clamp(ccy - rh2 / 2, 0, H - rh2);
    const d2 = ARA.cvD.getContext('2d'); d2.setTransform(DW / rw2, 0, 0, DH / rh2, -rx * DW / rw2, -ry * DH / rh2); araUI(d2, W, H, T, st); d2.setTransform(1, 0, 0, 1, 0, 0);
    TH3.dtex.needsUpdate = true; TH3.detail.scale.set(rw2 / W * TH3.pw, rh2 / H * TH3.ph, 1); TH3.detail.position.set(((rx + rw2 / 2) / W - .5) * TH3.pw, -((ry + rh2 / 2) / H - .5) * TH3.ph, 0); }
  r.render(TH3.sc, cam);
  g.drawImage(r.domElement, 0, 0, VW, VH);
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .35, VW / 2, VH / 2, Math.hypot(VW, VH) * .62); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.5)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  g.restore(); ARA.lastT = T;
}
