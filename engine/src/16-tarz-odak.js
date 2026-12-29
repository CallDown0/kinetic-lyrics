/* ---------- Odak ----------
   Sinematik derinlik: fotoğraf arkada yavaşça kayar, önünde ışık lekeleri süzülür. Satırın kelimeleri sahnede farklı
   derinliklere dağılır; kamera netliği söylenen kelimeye kaydırır (o kelime keskin ve parlak, diğerleri derinliğine göre bulanık).
   Satır bitince netlik arkaya kaçar, kelimeler dağılır, yenileri bulanık gelip netleşir. Geniş sinema bantları, film greni;
   nakaratta sıcak ışık sızıntısı ve bantlar biraz daha kalınlaşır. */
const ODK = {key: '', lines: null, tex: {}, texN: 0, grain: null, bok: null, f: null, lastT: null};
const odkF = s => '400 ' + s.toFixed(1) + 'px "Gloock", "Georgia", serif';
function odkLines(){
  const key = (M.key || '') + ':' + lineWords.length; if (ODK.lines && ODK.key === key) return ODK.lines;
  const ls = []; lineWords.forEach((lw, li) => { if (!lw || !lw.length) return; const n = lw.length;
    ls.push({li, ch: isChorusLi(li), words: lw.map((w, k) => ({s: (w.raw || '').trim(), t: w.t - EARLY,
      // kompozisyon: kelimeler gevşek bir yay üzerinde, derinlikleri dönüşümlü
      x: n === 1 ? .5 : .16 + .68 * (k / (n - 1)) + (hash01(li * 31 + k) - .5) * .06, y: .5 + Math.sin(k * 1.9 + li) * .13 + (hash01(li * 17 + k) - .5) * .06,
      z: [-.6, .5, -.1, .9, -.9, .2][(k + li) % 6] + (hash01(li * 7 + k) - .5) * .2}))}); });
  ls.forEach((l, i) => { const nx = ls[i + 1], lw = l.words; l.t0 = lw[0].t; l.end = nx ? nx.words[0].t - .3 : lw[lw.length - 1].t + 3; });
  ODK.lines = ls; ODK.key = key; ODK.tex = {}; ODK.texN = 0; return ls;
}
// kelime dokusu: keskin + üç bulanıklık seviyesi (küçültüp büyütmeyle)
function odkTex(s, fs){
  const key = s + '|' + Math.round(fs); if (ODK.tex[key]) return ODK.tex[key];
  if (ODK.texN > 260){ ODK.tex = {}; ODK.texN = 0; }
  g.save(); g.font = odkF(fs); const w = Math.ceil(g.measureText(s).width + fs * .6), h = Math.ceil(fs * 1.5); g.restore();
  const base = document.createElement('canvas'); base.width = w; base.height = h; const x = base.getContext('2d');
  x.font = odkF(fs); x.textBaseline = 'middle'; x.fillStyle = '#f6f1e6'; x.fillText(s, fs * .3, h * .52);
  const lv = [base]; [4, 9, 18].forEach(d => { const sm = document.createElement('canvas'); sm.width = Math.max(1, Math.round(w / d)); sm.height = Math.max(1, Math.round(h / d)); const sx = sm.getContext('2d'); sx.imageSmoothingEnabled = true; sx.drawImage(base, 0, 0, sm.width, sm.height); lv.push(sm); });
  ODK.tex[key] = {lv, w, h}; ODK.texN++; return ODK.tex[key];
}
function odkGrain(){
  if (ODK.grain) return ODK.grain; const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256);
  for (let i = 0; i < d.data.length; i += 4){ const v = hash01(i * .25 + 3) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 22; }
  x.putImageData(d, 0, 0); ODK.grain = c; return c;
}
function odkBokeh(){
  if (ODK.bok) return ODK.bok; const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), r = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,220,170,.55)'); r.addColorStop(.7, 'rgba(255,200,140,.25)'); r.addColorStop(.86, 'rgba(255,210,160,.35)'); r.addColorStop(1, 'rgba(255,200,150,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); ODK.bok = c; return c;
}
function drawOdak(T, P, VW, VH, li, im){
  const ls = odkLines(), wide = VW >= VH, fsB = wide ? VH * .15 : VW * .17;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  let i = -1; for (let k = 0; k < ls.length; k++) if (T >= ls[k].t0 - .6) i = k;
  const l = ls[i], chorus = l && l.ch;
  // arka plan: fotoğraf (yavaş yaklaşma), yoksa koyu degrade
  if (im){ g.save(); g.globalAlpha = 1; const z = 1.08 + .06 * Math.sin(T * .05), fx = .5 + .08 * Math.sin(T * .031), fy = .45 + .05 * Math.cos(T * .027);
    modCrop(g, modBlur(im), 0, 0, VW, VH, 1, .5, .5); g.globalAlpha = .22; modCrop(g, im, 0, 0, VW, VH, z, fx, fy); g.restore();
    g.fillStyle = 'rgba(8,8,10,.6)'; g.fillRect(0, 0, VW, VH); }
  else { const gr = g.createRadialGradient(VW * .5, VH * .45, 0, VW * .5, VH * .5, Math.hypot(VW, VH) * .6); gr.addColorStop(0, '#2a2420'); gr.addColorStop(1, '#08080a'); g.fillStyle = gr; g.fillRect(0, 0, VW, VH); }
  // arka ışık lekeleri
  const bk = odkBokeh(); g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 14; k++){ const sz = Math.min(VW, VH) * (.08 + hash01(k * 5) * .22), x = ((hash01(k * 3) + T * (.004 + hash01(k) * .006)) % 1.2 - .1) * VW, y = (hash01(k * 3 + 1) * .9 + .05) * VH + Math.sin(T * .3 + k) * VH * .01;
    g.globalAlpha = .18 + .14 * hash01(k * 9) + (chorus ? .08 : 0); g.drawImage(bk, x - sz / 2, y - sz / 2, sz, sz); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // netlik: söylenen kelimenin derinliğine kayar (yumuşak)
  if (l){
    let k0 = -1; l.words.forEach((w, k) => { if (T >= w.t) k0 = k; });
    const out = T > l.end - .35, fT = out ? 2.2 : k0 >= 0 ? l.words[k0].z : -1.6;
    const dt = ODK.lastT == null || Math.abs(T - ODK.lastT) > 1 ? 1 : clamp((T - ODK.lastT) * 7, 0, 1); ODK.lastT = T;
    ODK.f = ODK.f == null || dt >= 1 ? fT : ODK.f + (fT - ODK.f) * dt;
    const push = 1 + clamp(T - l.t0, 0, 6) * .012, cx = VW / 2, cy = VH / 2;
    const lk = VW + 'x' + VH; if (l.lay !== lk){ l.lay = lk; g.save(); const items = l.words.map(w => { const near = 1 / (1 + (w.z + 1) * .32), sc = .55 + .9 * near, fs = fsB * (.62 + .55 * (1 - near)); g.font = odkF(fs); return {w, ww: g.measureText(w.s).width * sc, hh: fs * sc}; }); g.restore();
      const maxW = VW * (wide ? .84 : .9), rows = [[]]; let cw2 = 0; items.forEach(it => { if (rows[rows.length - 1].length && cw2 + it.ww > maxW){ rows.push([]); cw2 = 0; } cw2 += it.ww + fsB * .25; rows[rows.length - 1].push(it); });
      const rh = fsB * 1.05, y0 = cy - (rows.length - 1) * rh / 2;
      rows.forEach((r, ri) => { const tot = r.reduce((a, it) => a + it.ww, 0) + fsB * .25 * (r.length - 1); let x = cx - tot / 2; r.forEach((it, j) => { it.w.px = x + it.ww / 2; it.w.py = y0 + ri * rh + (hash01(l.li * 13 + j + ri * 5) - .5) * fsB * .35; x += it.ww + fsB * .25; }); }); }
    // uzaktan yakına çiz
    const order = l.words.map((w, k) => k).sort((a, b) => l.words[a].z - l.words[b].z);
    order.forEach(k => {
      const w = l.words[k], sung = T >= w.t, near = 1 / (1 + (w.z + 1) * .32), sc = (.55 + .9 * near) * push, fs = fsB * (.62 + .55 * (1 - near));
      const tex = odkTex(w.s, Math.round(fs / 4) * 4), blur = clamp(Math.abs(w.z - ODK.f) * 1.9 + (sung ? 0 : 1.1), 0, 3), b0 = Math.floor(blur), bf = blur - b0;
      const appear = clamp((T - (l.t0 - .6)) / .6, 0, 1), fade = out ? clamp((l.end - T) / .35, 0, 1) : 1;
      const alpha = (sung ? 1 : .32) * appear * fade * (k === k0 ? 1 : .88);
      const x = cx + (w.px - cx) * push + Math.sin(T * .2 + k) * VW * .003, y = cy + (w.py - cy) * push;
      const dw = tex.w * sc * (fs / (Math.round(fs / 4) * 4)), dh = tex.h * sc * (fs / (Math.round(fs / 4) * 4));
      g.save(); g.imageSmoothingEnabled = true;
      if (k === k0 && blur < .6){ g.shadowColor = chorus ? 'rgba(255,190,110,.65)' : 'rgba(255,235,200,.45)'; g.shadowBlur = fs * .35; }
      g.globalAlpha = alpha * (1 - bf); g.drawImage(tex.lv[b0], x - dw / 2, y - dh / 2, dw, dh);
      if (bf > 0 && b0 < 3){ g.globalAlpha = alpha * bf; g.drawImage(tex.lv[b0 + 1], x - dw / 2, y - dh / 2, dw, dh); }
      g.restore();
    });
  }
  // nakaratta sıcak ışık sızıntısı
  if (chorus){ const sw = (T * .12) % 1.6 - .3, lg = g.createLinearGradient(VW * sw - VW * .4, 0, VW * sw + VW * .4, VH); lg.addColorStop(0, 'rgba(255,120,40,0)'); lg.addColorStop(.5, 'rgba(255,140,60,.16)'); lg.addColorStop(1, 'rgba(255,120,40,0)');
    g.globalCompositeOperation = 'lighter'; g.fillStyle = lg; g.fillRect(0, 0, VW, VH); g.globalCompositeOperation = 'source-over'; }
  // film greni
  const gr = odkGrain(), ox = Math.floor(hash01(Math.floor(T * 24)) * 256), oy = Math.floor(hash01(Math.floor(T * 24) + 7) * 256);
  g.save(); g.globalCompositeOperation = 'overlay'; g.fillStyle = g.createPattern(gr, 'repeat'); g.translate(-ox, -oy); g.fillRect(ox, oy, VW, VH); g.restore();
  // köşe karartması ve sinema bantları
  const vg = g.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * .3, VW / 2, VH / 2, Math.hypot(VW, VH) * .6); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.6)'); g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
  if (wide){ const ODKb = ODK.bar == null ? 0 : ODK.bar, bt = chorus ? .14 : .1; ODK.bar = ODKb + (bt - ODKb) * .05; const bh = VH * ODK.bar; g.fillStyle = '#000'; g.fillRect(0, 0, VW, bh); g.fillRect(0, VH - bh, VW, bh); }
  g.restore();
}
