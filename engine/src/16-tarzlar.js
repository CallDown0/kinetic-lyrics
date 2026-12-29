/* ---------- fotoğraflı tarzlar (film temasının kardeşleri) ----------
   Bu temalarda yazıyı motorun kelime çizimi değil, buradaki çizerler çizer (kelime zamanları lineWords'ten okunur).
   polaroid: her satır yeni bir polaroid olarak masaya düşer; fotoğrafın başka bir yeri, köşede tarih damgası, alt boşlukta el yazısıyla söz
   gazete:   kâğıt üstünde fotokopi fotoğraf; sözler dergiden kesilmiş harflerle (her harf ayrı kâğıt parçası) tek tek yapıştırılır
   altyazi:  sinema bantları (2.39:1), her satır yeni bir çekim (fotoğrafın başka yeri, yavaş kamera), altta sade altyazı */
const MOD = {gz: null, gzSrc: null, bl: null, blSrc: null, tiles: {}, sizeKey: ''};
const modEase = q => 1 - Math.pow(1 - q, 3), modBack = q => { const c = 1.6; return 1 + (c + 1) * Math.pow(q - 1, 3) + c * Math.pow(q - 1, 2); };
const modH = (li, k) => hash01(li * 37 + k * 101 + 11);
function modCrop(c, im, x, y, w, h, z, fx, fy){   // fotoğrafı (x,y,w,h) kutusuna kaplayarak, z yakınlık ve (fx,fy) odakla çizer
  const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
  let sy0 = 0, sh0 = ih; if (iw / ih > 1.6){ sh0 = ih * .75; sy0 = ih * .125; }   // YouTube kapak bantları
  const k = Math.max(w / iw, h / sh0) * z, sw = w / k, sh = h / k;
  const sx = clamp(fx * iw - sw / 2, 0, Math.max(0, iw - sw)), sy = sy0 + clamp(fy * sh0 - sh / 2, 0, Math.max(0, sh0 - sh));
  c.drawImage(im, sx, sy, Math.min(sw, iw), Math.min(sh, sh0), x, y, w, h);
}
function modBlur(im){   // fotoğrafın çok küçültülmüş (dolayısıyla bulanık) kopyası
  if (MOD.blSrc !== im){ MOD.blSrc = im; const c = document.createElement('canvas'); c.width = 40; c.height = 40; modCrop(c.getContext('2d'), im, 0, 0, 40, 40, 1, .5, .5); MOD.bl = c; }
  return MOD.bl;
}
function modLine(li){ const lw = lineWords[li]; return lw && lw.length ? lw : null; }
function modWordOn(w, T){ return T >= w.t - EARLY; }
function drawModBg(T, P, VW, VH, li){
  const im = filmImage();
  if (TH.mod === 'polaroid') drawPolaroid(T, P, VW, VH, li, im);
  else if (TH.mod === 'gazete') drawGazete(T, P, VW, VH, li, im);
  else if (TH.mod === 'kod') drawKod(T, P, VW, VH, li);   // 16-tarz-kod.js
  else if (TH.mod === 'iz') drawIz(T, P, VW, VH, li);     // 16-tarz-iz.js
  else if (TH.mod === 'teeth') drawTeeth(T, P, VW, VH, li);   // 16-tarz-teeth.js
  else if (TH.mod === 'tebesir') drawTebesir(T, P, VW, VH, li);   // 16-tarz-tebesir.js
  else if (TH.mod === 'kaset') drawKaset(T, P, VW, VH, li);       // 16-tarz-kaset.js
  else if (TH.mod === 'daktilo') drawDaktilo(T, P, VW, VH, li);   // 16-tarz-daktilo.js
  else if (TH.mod === 'mesaj') drawMesaj(T, P, VW, VH, li);       // 16-tarz-mesaj.js
  else if (['dracula', 'yildiz', 'prizma'].includes(TH.mod)) drawHece(T, P, VW, VH, li);   // 16-tarz-hece.js
  else drawAltyazi(T, P, VW, VH, li, im);
}

/* --- polaroid --- */
function drawPolaroid(T, P, VW, VH, li, im){
  // masa: fotoğrafın bulanık hâli, koyu ve sıcak
  if (im){ g.save(); g.imageSmoothingEnabled = true; g.drawImage(modBlur(im), -VW * .05, -VH * .05, VW * 1.1, VH * 1.1); g.restore();
    g.globalAlpha = .55; g.fillStyle = P.bg; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
  else { const r = g.createRadialGradient(VW / 2, VH * .45, 0, VW / 2, VH * .45, Math.max(VW, VH) * .8); r.addColorStop(0, '#4a3a30'); r.addColorStop(1, P.bg); g.fillStyle = r; g.fillRect(0, 0, VW, VH); }
  const cw = Math.min(VW * .82, VH * .58), chh = cw * 1.21, m = cw * .065, ph = cw - 2 * m;
  const from = Math.max(0, li - 2);
  for (let k = from; k <= li; k++){
    const lw = modLine(k); if (!lw) continue;
    const t0 = lw[0].t - EARLY - .15, q = clamp((T - t0) / .9, 0, 1); if (q <= 0) continue;
    const e = modEase(q), side = modH(k, 1) < .5 ? -1 : 1, depth = li - k;
    const rot = (modH(k, 2) - .5) * .17, dx = (modH(k, 3) - .5) * cw * .14, dy = (modH(k, 4) - .5) * cw * .08;
    const x = VW / 2 + dx + side * (1 - e) * VW * .9, y = VH * .46 + dy + (1 - e) * VH * .15, r = rot + side * (1 - e) * .6, s = 1 + (1 - e) * .08;
    g.save(); g.translate(x, y); g.rotate(r); g.scale(s, s);
    g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = cw * .06; g.shadowOffsetY = cw * .02;
    g.fillStyle = '#f4f1ea'; g.fillRect(-cw / 2, -chh / 2, cw, chh);
    g.shadowColor = 'transparent';
    // fotoğraf: her polaroidde başka bir yer
    const px = -cw / 2 + m, py = -chh / 2 + m;
    if (im){ modCrop(g, im, px, py, ph, ph, 1.25 + modH(k, 5) * .9, .25 + modH(k, 6) * .5, .2 + modH(k, 7) * .5);
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = .18; g.fillStyle = '#e0a060'; g.fillRect(px, py, ph, ph); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; }
    else { g.fillStyle = '#2a2420'; g.fillRect(px, py, ph, ph); }
    // tarih damgası
    const d = new Date(), ds = "'" + String(d.getFullYear()).slice(2) + ' ' + String(d.getMonth() + 1).padStart(2, '0') + ' ' + String(d.getDate()).padStart(2, '0');
    g.font = '700 ' + (ph * .055).toFixed(1) + 'px "Courier New", monospace'; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
    g.shadowColor = 'rgba(255,120,40,.8)'; g.shadowBlur = ph * .02; g.fillStyle = '#ff9a4a'; g.fillText(ds, px + ph * .95, py + ph * .94); g.shadowColor = 'transparent';
    // bant
    g.save(); g.translate((modH(k, 8) - .5) * cw * .3, -chh / 2); g.rotate((modH(k, 9) - .5) * .3); g.globalAlpha = .62; g.fillStyle = '#e8dcc0'; g.fillRect(-cw * .16, -cw * .045, cw * .32, cw * .09); g.restore();
    // el yazısı: kelimeler yazıldıkça kalemle çıkar
    polaroidText(lw, T, -cw / 2 + m, py + ph + m * .4, ph, chh / 2 - (py + ph) - m * .6, k === li ? 1 : .85);
    if (depth > 0){ g.globalAlpha = Math.min(.5, depth * .2); g.fillStyle = '#000'; g.fillRect(-cw / 2, -chh / 2, cw, chh); g.globalAlpha = 1; }
    g.restore();
  }
}
function polaroidText(lw, T, x, y, w, h, al){
  const sp = .28, fam = '"Caveat", "Segoe Print", cursive';
  let fs = h * .48, rows;
  for (let it = 0; it < 8; it++){   // en çok 2 satıra sığacak boy
    g.font = '600 ' + fs.toFixed(1) + 'px ' + fam; rows = [[]]; let cw = 0;
    for (const wd of lw){ const ww = g.measureText(wd.raw).width, add = (rows[rows.length - 1].length ? fs * sp : 0) + ww;
      if (cw + add > w && rows[rows.length - 1].length){ rows.push([]); cw = 0; } cw += (rows[rows.length - 1].length ? fs * sp : 0) + ww; rows[rows.length - 1].push([wd, ww]); }
    if (rows.length <= 2 && rows.length * fs * 1.02 <= h) break; fs *= .88;
  }
  g.fillStyle = '#26252e'; g.textAlign = 'left'; g.textBaseline = 'middle';
  const lh = fs * 1.0, y0 = y + h / 2 - (rows.length - 1) * lh / 2;
  rows.forEach((row, ri) => {
    const tw = row.reduce((s, [, ww], i) => s + ww + (i ? fs * sp : 0), 0); let cx = x + (w - tw) / 2;
    row.forEach(([wd, ww]) => {
      const q = clamp((T - wd.t + EARLY) / Math.max(.25, Math.min(.6, wd.raw.length * .06)), 0, 1);
      if (q > 0){ g.save(); g.beginPath(); g.rect(cx - fs * .2, y0 + ri * lh - fs, ww * q + fs * .2, fs * 2); g.clip(); g.globalAlpha = al; g.fillText(wd.raw, cx, y0 + ri * lh + (modH(wd.idx, 1) - .5) * fs * .06); g.restore(); }
      cx += ww + fs * sp;
    });
  });
}

/* --- gazete (kesik harfler) --- */
const GZ_FONTS = ['900 {s}px "Big Shoulders Display", Impact, sans-serif', '400 {s}px "Gloock", Georgia, serif', 'italic 700 {s}px Georgia, "Times New Roman", serif',
  '700 {s}px "Courier New", monospace', '800 {s}px "Arial Black", Arial, sans-serif', '400 {s}px "Caveat", cursive', '500 {s}px "Big Shoulders Display", sans-serif'];
const GZ_TILES = [['#f6f1e4', '#141414'], ['#141414', '#f2eee4'], ['#c8202a', '#fff4e6'], ['#f2c94c', '#141414'], ['#d9d4c7', '#141414'], ['#f6f1e4', '#c8202a'], ['#2a4a8a', '#f6f1e4']];
function gzPaper(VW, VH){
  if (!MOD.pp){ const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), d = x.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4){ const v = 200 + Math.random() * 55; d.data[i] = v; d.data[i + 1] = v * .97; d.data[i + 2] = v * .9; d.data[i + 3] = 40; }
    x.putImageData(d, 0, 0); MOD.pp = g.createPattern(c, 'repeat'); }
  return MOD.pp;
}
function gzCopy(im){   // fotokopi: gri, sert kontrast
  if (MOD.gzSrc !== im){ MOD.gzSrc = im; const c = document.createElement('canvas'); c.width = c.height = 640; const x = c.getContext('2d');
    modCrop(x, im, 0, 0, 640, 640, 1, .5, .45);
    x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(0, 0, 640, 640);
    x.globalCompositeOperation = 'multiply'; x.drawImage(c, 0, 0); x.globalCompositeOperation = 'screen'; x.globalAlpha = .2; x.fillStyle = '#fff'; x.fillRect(0, 0, 640, 640);
    MOD.gz = c; }
  return MOD.gz;
}
function gzLayout(li, lw, VW, VH){
  const key = li + ':' + VW + 'x' + VH; if (MOD.tiles[key]) return MOD.tiles[key];
  const tiles = []; let i = 0;
  for (const wd of lw){ [...wd.raw].forEach((ch, ci) => { const h = hash01(li * 131 + i * 17 + 3);
    tiles.push({ch, wd, ci, f: GZ_FONTS[Math.floor(h * GZ_FONTS.length)], c: GZ_TILES[Math.floor(hash01(li * 71 + i * 13) * GZ_TILES.length)],
      sz: .85 + hash01(i * 7 + li) * .35, r: (hash01(i * 5 + li * 3) - .5) * .22, dy: (hash01(i * 11 + li) - .5) * .12, up: hash01(i * 3 + li * 9) < .5}); i++; });
    tiles.push(null); }   // kelime arası
  tiles.pop();
  // ölç ve satırlara diz (en çok 3 satır, genişliğin %88'i)
  const maxW = VW * .88;
  let base = Math.min(VW / 7, VH / 9), rows;
  for (let it = 0; it < 10; it++){
    rows = [[]]; let cw = 0; const word = []; const flush = () => { const ww = word.reduce((s, t) => s + t.w, 0); if (cw + ww > maxW && rows[rows.length - 1].length){ rows.push([]); cw = 0; } rows[rows.length - 1].push(...word); cw += ww + base * .35; word.length = 0; };
    for (const t of tiles){ if (!t){ flush(); continue; } const s = base * t.sz; g.font = t.f.replace('{s}', s.toFixed(1)); const ch = t.up ? t.ch.toLocaleUpperCase(UPL) : t.ch.toLocaleLowerCase(UPL); t.txt = ch; t.s = s; t.w = g.measureText(ch).width + s * .28; word.push(t); }
    flush();
    if (rows.length <= 3) break; base *= .88;
  }
  const lh = base * 1.45, out = {rows, lh, base};
  rows.forEach((row, ri) => { const tw = row.reduce((s, t, j) => s + t.w + (j && row[j - 1].wd !== t.wd ? base * .35 : 0), 0); let x = (VW - tw) / 2;
    row.forEach((t, j) => { if (j && row[j - 1].wd !== t.wd) x += base * .35; t.x = x + t.w / 2; t.y = ri * lh; x += t.w; }); });
  out.h = rows.length * lh;
  MOD.tiles[key] = out; const ks = Object.keys(MOD.tiles); if (ks.length > 12) delete MOD.tiles[ks[0]];
  return out;
}
function drawGazete(T, P, VW, VH, li, im){
  g.fillStyle = '#e8e1d2'; g.fillRect(0, 0, VW, VH); g.fillStyle = gzPaper(); g.fillRect(0, 0, VW, VH);
  // yırtık kenarlı fotokopi parçası
  if (im){
    const pw = Math.min(VW * .86, VH * .62), x0 = (VW - pw) / 2, y0 = VH * .08, jit = k => (hash01(k * 13 + 7) - .5) * pw * .025;
    g.save(); g.translate(VW / 2, y0 + pw / 2); g.rotate(-.025 + Math.sin(T * .05) * .004); g.translate(-VW / 2, -(y0 + pw / 2));
    g.beginPath(); const n = 26;
    for (let i = 0; i <= n; i++) g.lineTo(x0 + pw * i / n, y0 + jit(i));
    for (let i = 0; i <= n; i++) g.lineTo(x0 + pw + jit(i + 40), y0 + pw * i / n);
    for (let i = n; i >= 0; i--) g.lineTo(x0 + pw * i / n, y0 + pw + jit(i + 80));
    for (let i = n; i >= 0; i--) g.lineTo(x0 + jit(i + 120), y0 + pw * i / n);
    g.closePath(); g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = pw * .02; g.shadowOffsetY = pw * .008; g.fillStyle = '#f3efe6'; g.fill(); g.shadowColor = 'transparent';
    g.clip(); g.globalCompositeOperation = 'multiply'; g.drawImage(gzCopy(im), x0, y0, pw, pw); g.globalCompositeOperation = 'source-over';
    g.restore();
  }
  // önceki satır: parçalar dökülür; şimdiki satır: harfler tek tek yapıştırılır
  for (const k of [li - 1, li]){
    const lw = modLine(k); if (!lw) continue;
    const L = gzLayout(k, lw, VW, VH), yTop = VH * .66 - L.h / 2 + L.lh / 2;
    const nx = modLine(k + 1), tOut = nx ? nx[0].t - EARLY : 1e9, fall = Math.max(0, T - tOut);
    if (fall > 1.4) continue;
    for (const row of L.rows) for (const t of row){
      const t0 = t.wd.t - EARLY + t.ci * .045, q = clamp((T - t0) / .32, 0, 1); if (q <= 0) continue;
      const e = modBack(q), sc = 1 + (1 - e) * .9, fy = fall * fall * VH * .9 * (.6 + hash01(t.x) * .8);
      g.save(); g.translate(t.x, yTop + t.y + t.dy * t.s + fy); g.rotate(t.r + fall * (hash01(t.y + t.x) - .5) * 3); g.scale(sc, sc);
      g.globalAlpha = Math.min(1, q * 2) * (1 - clamp(fall / 1.4, 0, 1));
      const hw = t.w / 2, hh = t.s * .62;
      g.shadowColor = 'rgba(0,0,0,.28)'; g.shadowBlur = t.s * .08; g.shadowOffsetY = t.s * .04 * sc;
      g.fillStyle = t.c[0]; g.beginPath(); g.moveTo(-hw, -hh * 1.02); g.lineTo(hw * 1.03, -hh); g.lineTo(hw, hh * 1.04); g.lineTo(-hw * 1.02, hh); g.closePath(); g.fill();
      g.shadowColor = 'transparent'; g.fillStyle = t.c[1]; g.font = t.f.replace('{s}', t.s.toFixed(1)); g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(t.txt, 0, t.s * .04); g.restore();
    }
  }
}

/* --- sinema altyazısı --- */
/* sinema efektleri: çekim geçişleri (kesme, çözülme, hızlı kaydırma, odak çekme), film makarası titremesi, toz ve çizik,
   vuruşta anamorfik ışık çizgisi, nakarat girişinde ışık sızıntısı ve genişleyen bantlar; altyazı şarkı sözü gibi ♪ işaretli ve italik */
const ALT = {barK: 1, t: 0, specks: [], sf: -1};
function altShot(im, k, sn, top, VW, ih, dx){   // k satırının çekimi: fotoğrafın başka yeri, yavaş kamera
  const z = 1.15 + modH(k, 1) * .55 + clamp(sn / 8, 0, 1) * .08, fx = .3 + modH(k, 2) * .4 + sn * .004 * (modH(k, 3) - .5), fy = .3 + modH(k, 4) * .35;
  modCrop(g, im, dx, top, VW, ih, z, fx, fy);
}
function drawAltyazi(T, P, VW, VH, li, im){
  g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH);
  const now = nowS(), dt = clamp(now - (ALT.t || now), 0, .1); ALT.t = now;
  const lw = modLine(li), t0 = lw ? lw[0].t - EARLY - .2 : 0, since = T - t0, ch = li >= 0 && isChorusLi(li);
  // bantlar: şarkı başında içeri kayar, nakaratta biraz genişler (daha sinematik kadraj)
  ALT.barK += ((ch ? 1.28 : 1) - ALT.barK) * (1 - Math.exp(-dt * 1.2));
  const bar0 = VW > VH ? Math.max(0, (VH - VW / 2.39) / 2) : VH * .14, bar = Math.min(VH * .3, bar0 * ALT.barK * modEase(clamp(T / 2.2, 0, 1))), top = bar, ih = VH - 2 * bar;
  // çekim geçişi türü (satıra göre): 0 karartmalı kesme, 1 çözülme, 2 hızlı kaydırma, 3 odak çekme
  const tk = li >= 0 ? Math.floor(modH(li, 21) * 4) : 0, TD = [.9, 1.1, .55, 1.3][tk], q = lw && li > 0 ? clamp(since / TD, 0, 1) : 1, e = modEase(q);
  // makara titremesi: görüntü çok hafif kayar
  const weave = REDUCED ? 0 : Math.sin(T * 11.3) * ih * .0012 + Math.sin(T * 27.1) * ih * .0006;
  g.save(); g.beginPath(); g.rect(0, top, VW, ih); g.clip(); g.translate(0, weave);
  if (im){
    const k = Math.max(0, li), sp = since + 8;
    const fOk = 'filter' in g;
    if (q >= 1 || tk === 0) altShot(im, k, since, top, VW, ih, 0);
    else if (tk === 3){   // odak çekme: yeni çekim bulanıktan nete gelir
      if (fOk) g.filter = 'blur(' + ((1 - e) * Math.min(VW, ih) * .03).toFixed(1) + 'px)';
      else g.globalAlpha = e;
      altShot(im, k, since, top, VW, ih, 0); g.filter = 'none'; g.globalAlpha = 1;
    }
    else if (tk === 1){ altShot(im, k - 1, sp, top, VW, ih, 0); g.globalAlpha = e; altShot(im, k, since, top, VW, ih, 0); g.globalAlpha = 1; }   // çözülme
    else {   // hızlı kaydırma: eski çekim kayıp gider, yenisi gelir; hareket bulanıklığı
      const dir = modH(li, 22) < .5 ? 1 : -1, sw = Math.sin(Math.PI * q);
      if (fOk && sw > .05) g.filter = 'blur(' + (sw * Math.min(VW, ih) * .02).toFixed(1) + 'px)';   // hareket bulanıklığı
      altShot(im, k - 1, sp, top, VW, ih, -dir * VW * e); altShot(im, k, since, top, VW, ih, dir * VW * (1 - e));
      g.filter = 'none';
    }
    g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .5; g.fillStyle = '#1d5a66'; g.fillRect(0, top, VW, ih);
    g.globalCompositeOperation = 'screen'; g.globalAlpha = .07; g.fillStyle = '#ff9a5a'; g.fillRect(0, top, VW, ih);
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  } else { const r = g.createLinearGradient(0, top, 0, top + ih); r.addColorStop(0, '#10181c'); r.addColorStop(1, '#2a1c14'); g.fillStyle = r; g.fillRect(0, top, VW, ih); }
  g.restore();
  g.save(); g.beginPath(); g.rect(0, top, VW, ih); g.clip();
  // ışık sızıntısı: nakarat girişinde kenardan sıcak ışık süzülür
  if (ch && !isChorusLi(li - 1) && since > 0 && since < 4){
    const a = Math.sin(Math.PI * clamp(since / 4, 0, 1)) * .55, side = modH(li, 23) < .5 ? 0 : VW, r = g.createRadialGradient(side, top + ih * .4, 0, side, top + ih * .4, VW * .9);
    r.addColorStop(0, 'rgba(255,150,70,1)'); r.addColorStop(.4, 'rgba(255,90,40,.45)'); r.addColorStop(1, 'rgba(255,60,20,0)');
    g.globalCompositeOperation = 'screen'; g.globalAlpha = a; g.fillStyle = r; g.fillRect(0, top, VW, ih); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  // anamorfik ışık çizgisi: vuruşta yatay mavi parlama
  const fl = (S.beatflash !== false ? (L.beat || 0) : 0) * (ch ? .7 : .45);
  if (fl > .08){
    const y = top + ih * (.3 + modH(Math.max(0, li), 24) * .3), hgt = Math.max(1.5, ih * .006), lg = g.createLinearGradient(0, 0, VW, 0);
    lg.addColorStop(0, 'rgba(80,160,255,0)'); lg.addColorStop(.5, 'rgba(150,210,255,1)'); lg.addColorStop(1, 'rgba(80,160,255,0)');
    g.globalCompositeOperation = 'screen'; g.globalAlpha = Math.min(.7, fl); g.fillStyle = lg; g.fillRect(0, y - hgt / 2, VW, hgt);
    g.globalAlpha = Math.min(.12, fl * .2); g.fillRect(0, y - hgt * 5, VW, hgt * 10); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  }
  // kesme: kısa karartma (yalnız düz kesme geçişinde)
  if (lw && tk === 0 && q < 1){ g.globalAlpha = 1 - e; g.fillStyle = '#000'; g.fillRect(0, 0, VW, VH); g.globalAlpha = 1; }
  if (!REDUCED){
    // pozlama kıpırtısı, gren, toz ve çizikler (24 kare/sn değişir)
    const fr = Math.floor(now * 24);
    if (fr !== ALT.sf){
      ALT.sf = fr; ALT.fk = (Math.random() - .5) * .05; ALT.specks = [];
      const n = Math.random() < .5 ? 0 : 1 + (Math.random() * 3 | 0);
      for (let i = 0; i < n; i++) ALT.specks.push({x: Math.random(), y: Math.random(), r: .4 + Math.random() * 1.6, d: Math.random() < .5});
      ALT.scr = Math.random() < .12 ? {x: Math.random(), a: .1 + Math.random() * .2} : null;
    }
    g.globalAlpha = Math.abs(ALT.fk); g.fillStyle = ALT.fk > 0 ? '#fff' : '#000'; g.fillRect(0, top, VW, ih); g.globalAlpha = 1;
    if (FILM.gr){ g.save(); g.globalAlpha = .05; g.translate(FILM.gx || 0, FILM.gy || 0); g.fillStyle = FILM.gr; g.fillRect(-160, -160, VW + 320, VH + 320); g.restore(); }
    const u = Math.min(VW, VH) * .004;
    for (const sp of ALT.specks){ g.globalAlpha = .5; g.fillStyle = sp.d ? '#111' : '#eee'; g.beginPath(); g.arc(sp.x * VW, top + sp.y * ih, sp.r * u, 0, Math.PI * 2); g.fill(); }
    if (ALT.scr){ g.globalAlpha = ALT.scr.a; g.fillStyle = '#ddd'; g.fillRect(ALT.scr.x * VW, top, Math.max(1, u * .3), ih); }
    g.globalAlpha = 1;
  }
  const v = g.createRadialGradient(VW / 2, top + ih / 2, Math.min(VW, ih) * .3, VW / 2, top + ih / 2, Math.hypot(VW, ih) * .6);
  v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = v; g.fillRect(0, top, VW, ih);
  g.restore();
  g.fillStyle = '#000'; g.fillRect(0, 0, VW, bar); g.fillRect(0, VH - bar, VW, bar);
  // açılış: şarkı adı ortada, aralıklı ince harflerle
  if (!lw || li < 0 || since < 0){
    const a = clamp((T - (M.t0 || 0)) / 1.2, 0, 1); if (!M.title) return;
    g.globalAlpha = a * .92; g.fillStyle = '#f0ece4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const fs = Math.min(VW * .055, VH * .045); g.font = '300 ' + fs.toFixed(1) + 'px "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    if ('letterSpacing' in g) g.letterSpacing = (fs * .35).toFixed(1) + 'px';
    g.fillText(M.title.toLocaleUpperCase(UPL), VW / 2, VH / 2);
    g.font = '400 ' + (fs * .5).toFixed(1) + 'px "Segoe UI", Roboto, Arial, sans-serif'; if ('letterSpacing' in g) g.letterSpacing = (fs * .2).toFixed(1) + 'px';
    g.globalAlpha = a * .6; g.fillText((M.artist || '').toLocaleUpperCase(UPL), VW / 2, VH / 2 + fs * 1.3);
    if ('letterSpacing' in g) g.letterSpacing = '0px'; g.globalAlpha = 1; return;
  }
  // altyazı: satırın tamamı görünür, söylenen kelimeler tam beyaz
  const nx = modLine(li + 1), tEnd = nx ? nx[0].t - EARLY - .25 : 1e9, a = clamp(since / .3, 0, 1) * (1 - clamp((T - tEnd) / .25, 0, 1));
  if (a <= 0) return;
  let fs = VW > VH ? Math.min(VW * .032, VH * .052) : VW * .062; const fam = '"Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif', maxW = VW * .78;
  let rows;
  for (let it = 0; it < 6; it++){ g.font = 'italic 500 ' + fs.toFixed(1) + 'px ' + fam; rows = [[]]; let cw = 0; const sp = g.measureText(' ').width;
    for (const wd of lw){ const ww = g.measureText(wd.raw).width; if (cw + ww > maxW && rows[rows.length - 1].length){ rows.push([]); cw = 0; } rows[rows.length - 1].push([wd, ww]); cw += ww + sp; }
    if (rows.length <= 2) break; fs *= .9; }
  const sp = g.measureText(' ').width, lh = fs * 1.3, yb = VH - bar - fs * 1.5 - (rows.length - 1) * lh;   // resmin içinde, alt bandın hemen üstünde
  g.textAlign = 'left'; g.textBaseline = 'middle';
  rows.forEach((row, ri) => { const tw = row.reduce((s, [, ww], i) => s + ww + (i ? sp : 0), 0); let x = (VW - tw) / 2;
    g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = fs * .25; g.shadowOffsetY = fs * .04;
    if (ri === 0){ g.globalAlpha = a * .8; g.fillStyle = '#f5f3ee'; g.textAlign = 'right'; g.fillText('♪', x - sp, yb); g.textAlign = 'left'; }   // şarkı sözü işareti
    row.forEach(([wd, ww]) => { const k2 = clamp((T - wd.t + EARLY) / .35, 0, 1);
      g.globalAlpha = a * (.5 + .5 * k2); g.fillStyle = k2 > .5 ? '#f5f3ee' : '#d8d4cc'; g.fillText(wd.raw, x, yb + ri * lh - (k2 > 0 ? (1 - modEase(k2)) * fs * .08 : 0)); x += ww + sp; });
    if (ri === rows.length - 1){ g.globalAlpha = a * .8; g.fillStyle = '#f5f3ee'; g.fillText('♪', x, yb + ri * lh); } });
  g.shadowColor = 'transparent'; g.globalAlpha = 1;
}
