/* ---------- kod teması (2D, "nakarat.js") ----------
   Sözler bir kod editöründe harf harf yazılır: her satır bir kod satırı (kelime.kelime.kelime();), satır numaraları,
   sözdizimi renkleri, dosya sekmesi ve parlayan imleç. Kamera eğik bir düzlemden aktif satırı ve imleci izler, hafifçe
   nefes alır; aktif satırdan uzaklaşan satırlar bulanıklaşıp soluklaşır. Nakarat satırlarında editör gece moduna geçer.
   Harf zamanları kelime zamanlarından gelir (kelimenin süresine yayılır). */
const KOD = {key: '', rows: [], cache: new Map(), night: 0, t: 0, vec: null, cam: null};
const KOD_COL = [['#1e3146', '#134c9a', '#047eac', '#a7532c', '#314965', '#3d8666', '#7684a2', '#04689e'],
                 ['#e3f5ff', '#04d5ff', '#75d2ff', '#ffce88', '#c5d9ff', '#91eccf', '#7394ae', '#8fe6ff']];
const KOD_TOK = ['base', 'i', 'b', 'em', 'u', 'strong', 'aside', 'object'];
const KOD_STEP = 76, KOD_CW = 29;
const kodFont = (tok, px) => (tok === 'i' ? '700 ' : ['object', 'aside', 'strong'].includes(tok) ? 'italic 500 ' : '500 ') + px + 'px "JetBrains Mono", Consolas, monospace';
const kodSlug = s => (s || 'sarki').toLocaleLowerCase(UPL).replace(/[^a-z0-9çğıöşü]+/g, '_').replace(/^_|_$/g, '').slice(0, 24) || 'sarki';
// sözlerden kod: her söz satırı bir kod deyimi (const, let, if, return, await, zincir çağrı…); satırlar bölümlere ayrılır
// (nakarat / kıta, en çok 4 satır) ve her bölüm bir blokla sarılır (for, while, if, do…while, try). Kelimeler söylendikçe yazılır.
const kodClean = w => (w.raw || '').toLocaleLowerCase(UPL).replace(/[^a-z0-9çğıöşüâîû'_-]/gi, '').replace(/['-]/g, '_');
// deyim şablonları: kelime ({w}) ve sözdizimi parçaları ({s}); n: kelime sayısı
const KOD_DEY = [
  n => [...kodChain(0, n), {s: '();', tok: 'u'}],
  n => n < 2 ? null : [{s: 'const ', tok: 'i'}, {w: 0}, {s: ' = ', tok: 'u'}, {w: 1, tok: 'b'}, {s: '(', tok: 'u'}, ...kodList(2, n, ', '), {s: ');', tok: 'u'}],
  n => n < 2 ? null : [{s: 'let ', tok: 'i'}, {w: 0}, {s: ' = "', tok: 'em'}, ...kodList(1, n, ' ', 'em'), {s: '";', tok: 'em'}],
  n => n < 3 ? null : [{s: 'if (', tok: 'i'}, {w: 0}, {s: ' && !', tok: 'u'}, {w: 1}, {s: ') ', tok: 'u'}, ...kodChain(2, n), {s: '();', tok: 'u'}],
  n => [{s: 'return ', tok: 'i'}, ...kodChain(0, n), {s: ';', tok: 'u'}],
  n => n < 2 ? null : [{s: 'await ', tok: 'i'}, {w: 0, tok: 'b'}, {s: '(', tok: 'u'}, ...kodList(1, n, ', '), {s: ');', tok: 'u'}],
  n => n < 2 ? null : [{w: 0}, {s: ' += ', tok: 'u'}, ...kodList(1, n, ' + '), {s: ';', tok: 'u'}],
  n => n < 3 ? null : [{s: 'if (', tok: 'i'}, {w: 0}, {s: ' === ', tok: 'u'}, {w: 1, tok: 'strong'}, {s: ') ', tok: 'u'}, {s: 'break', tok: 'i'}, {s: '; // ', tok: 'aside'}, ...kodList(2, n, ' ', 'aside')]
];
function kodChain(a, n){ const o = []; for (let i = a; i < n; i++){ if (i > a) o.push({s: '.', tok: 'u'}); o.push({w: i, tok: i === n - 1 ? 'b' : (i - a) % 2 ? 'em' : ''}); } return o; }
function kodList(a, n, sep, tok){ const o = []; for (let i = a; i < n; i++){ if (i > a) o.push({s: sep, tok: tok || 'u'}); o.push({w: i, tok: tok || ''}); } return o; }
// blok açılış/kapanışları (x: bölümün ilk satırından bir kelime)
const KOD_BLOK = {
  kita: [x => ['for (const ' + x + ' of geceler) {', '}'], x => ['while (!' + x + ') {', '}'], x => ['if (' + x + '.varMı()) {', '}'], x => ['try {', '} catch (' + x + ') {}']],
  nakarat: [x => ['while (true) {', '}'], x => ['for (let i = 0; i < 3; i++) {', '}'], x => ['do {', '} while (' + x + ');'], x => ['if (seviyorum) {', '} else { ' + x + '(); }']]
};
function kodBuild(){
  const key = (M.key || '') + ':' + lineWords.length; if (KOD.key === key) return KOD.rows; KOD.key = key; KOD.cache.clear();
  const rows = [], addRow = (items, li) => {   // items: [başlangıç, bitiş, metin, tür]
    const list = [];
    for (const [a, b, raw, tag] of items) for (let j = 0; j < raw.length; j++){
      const fr = (j + .42 + .19 * Math.sin(j * 4 + rows.length * 3)) / raw.length;
      list.push({ch: raw[j], time: a + (b - a) * fr, tok: tag || (/[a-zçğıöşü]/i.test(raw[j]) ? 'object' : 'base')});
    }
    rows.push({list, li, t0: items.length ? items[0][0] : 0});
  };
  const synth = (t, txt, tok, d) => [t, t + (d || .3), txt, tok];
  // sözdizimi parçalarını kelime zamanlarına bağla: kelimeden önceki parçalar kelimeden hemen önce, sonrakiler kelime bitince
  const kodStmt = (lw, li, ind) => {
    const ws = lw.map(kodClean), idx = ws.map((w, i) => w ? i : -1).filter(i => i >= 0); if (!idx.length) return;
    const n = idx.length, pick = Math.floor(hash01(li * 23 + 5) * KOD_DEY.length);
    let tpl = null; for (let k = 0; k < KOD_DEY.length && !tpl; k++) tpl = KOD_DEY[(pick + k) % KOD_DEY.length](n);
    const tw = i => { const w = lw[idx[i]], nx = lw[idx[i] + 1]; return [w.t, Math.min(nx ? nx.t : w.t + .7, w.t + 1.1)]; };
    const items = [[tw(0)[0] - .2, tw(0)[0] - .19, ind]];
    let last = tw(0)[0] - .18, pend = [];
    for (const it of tpl){
      if (it.w !== undefined){
        const [a, b] = tw(it.w);
        if (pend.length){ const d = Math.max(.02, (a - last) / (pend.length + 1)); pend.forEach((p, k) => items.push([last + d * k, last + d * (k + .8), p.s, p.tok])); pend = []; }
        items.push([a, Math.max(a + .05, b - .08), ws[idx[it.w]], it.tok]); last = b - .07;
      } else pend.push(it);
    }
    pend.forEach((p, k) => items.push([last + .02 * k, last + .02 * k + .05, p.s, p.tok]));
    if (hash01(li * 17 + 3) < .18 && !tpl.some(p => p.tok === 'aside')) items.push(synth(lw[lw.length - 1].t + .5, '  // ' + ['???', 'false', 'todo', 'yine', 'neden'][li % 5], 'aside', .05));
    addRow(items, li);
  };
  addRow([[0, 0, '// ' + ((M.artist || '') + ' – ' + (M.title || '')).toLocaleUpperCase(UPL).slice(0, 40), 'strong']], -1);
  addRow([[0, 0, 'async function ', 'i'], [0, 0, kodSlug(M.title), 'b'], [0, 0, '() {', 'u']], -1);
  // bölümler: art arda nakarat / kıta satırları, en çok 4 satır
  const secs = []; let curS = null;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return; const ch = isChorusLi(li);
    if (!curS || curS.ch !== ch || curS.lines.length >= 4){ curS = {ch, lines: []}; secs.push(curS); }
    curS.lines.push(li);
  });
  secs.forEach((sec, si) => {
    const f = lineWords[sec.lines[0]], l = lineWords[sec.lines[sec.lines.length - 1]];
    const x = kodClean(f[f.length - 1]) || 'sen', kind = sec.ch ? 'nakarat' : 'kita', bl = KOD_BLOK[kind][Math.floor(hash01(si * 31 + sec.lines[0]) * 4)](x);
    const t0 = f[0].t - .55, ws = bl[0].split(/(\s+|[(){};!.=<+]+)/).filter(Boolean);
    const kw = /^(for|const|of|while|if|try|do|let|true|catch|else)$/;
    addRow([[t0 - .01, t0, '  '], ...ws.map((w, i) => [t0 + i * .03, t0 + i * .03 + .03, w, kw.test(w) ? 'i' : /^[(){};!.=<+\s]+$/.test(w) ? 'u' : /^\d+$/.test(w) ? 'strong' : ''])], sec.lines[0]);
    sec.lines.forEach(li => kodStmt(lineWords[li], li, '    '));
    const t1 = l[l.length - 1].t + .6, cs = bl[1].split(/(\s+|[(){};!.=]+)/).filter(Boolean);
    addRow([[t1 - .01, t1, '  '], ...cs.map((w, i) => [t1 + i * .03, t1 + i * .03 + .03, w, kw.test(w) ? 'i' : /^[(){};!.=\s]+$/.test(w) ? 'u' : ''])], sec.lines[sec.lines.length - 1]);
  });
  const lastLw = lineWords.filter(Boolean).pop(); if (lastLw) addRow([[lastLw[lastLw.length - 1].t + 1.4, lastLw[lastLw.length - 1].t + 1.5, '}', 'u']], -1);
  rows.sort((a, b) => a.t0 - b.t0);   // kapanış ile sonraki açılış aynı anda gelirse sıra korunur
  KOD.rows = rows; return rows;
}
const kodCount = (r, t) => { const n = r.list.findIndex(v => v.time > t); return n < 0 ? r.list.length : n; };
function kodSprite(i, r, n, mode, blur){
  const id = i + '/' + n + '/' + mode + '/' + blur; if (KOD.cache.has(id)) return KOD.cache.get(id);
  const cv2 = document.createElement('canvas'), d = cv2.getContext('2d');
  cv2.width = 2 * (n * 30 + 212); cv2.height = 200; d.scale(2, 2); d.textBaseline = 'middle';
  if (blur && 'filter' in d) d.filter = 'blur(' + blur * 2 + 'px)';
  const col = KOD_COL[mode];
  d.font = '500 27px "JetBrains Mono", Consolas, monospace'; d.fillStyle = mode ? '#4ea5cd' : '#3d73af'; d.fillText(String(i + 1).padStart(2, '0'), 16, 51);
  for (let j = 0; j < n; j++){ const {ch, tok} = r.list[j]; d.fillStyle = col[KOD_TOK.indexOf(tok)]; d.font = kodFont(tok, 48); d.fillText(ch, 112 + j * KOD_CW, 50); }
  if (KOD.cache.size > 64) KOD.cache.delete(KOD.cache.keys().next().value);
  KOD.cache.set(id, cv2); return cv2;
}
function drawKod(T, P, VW, VH, li){
  const T3 = window.THREE, rows = kodBuild(), sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;
  const now = nowS(), dt = clamp(now - (KOD.t || now), 0, .1); KOD.t = now;
  const scale = Math.min(VW, VH) / 1000, W = VW / scale, H = VH / scale;
  // satır ilerleyişi: aktif satır ve kamera konumu (satır başladıkça yumuşakça aşağı kayar)
  let row = 1, y = 1;
  for (let i = 2; i < rows.length; i++){ if (T >= rows[i].t0) row = i; y += sm((T - rows[i].t0 + .09) / .38); }
  const cur = rows[row], wantNight = cur && cur.li >= 0 && isChorusLi(cur.li) ? 1 : 0;
  KOD.night += (wantNight - KOD.night) * (1 - Math.exp(-dt * 5)); const night = sm(KOD.night);
  let center = 0;
  for (let i = 1; i <= row; i++){
    const wgt = i === 1 ? 1 : sm((T - rows[i].t0 + .06) / .5); let xx = 0;
    for (const c of rows[i].list) xx += KOD_CW * (c.time === 0 ? 1 : sm((T - c.time + .055) / .32));
    center = lerp(center, Math.max(115, xx - 127), wgt);
  }
  const beat = S.beatflash !== false ? (L.beat || 0) : 0;
  const z = 1.01 + .105 * Math.sin(T * .91) + .03 * Math.sin(T * 2.2) + beat * .012;
  const focusY = y * KOD_STEP, tilt = .122 + .035 * Math.sin(T * .49), pitch = .29 + .13 * Math.sin(T * .27);
  g.save();
  g.setTransform(scale, 0, 0, scale, VW / 2, VH / 2);
  const rgb = (a, b) => 'rgb(' + a.map((v, j) => Math.round(lerp(v, b[j], night))).join(',') + ')';
  const gr = g.createRadialGradient(0, 60, 0, 0, 0, Math.max(W, H) * .77);
  gr.addColorStop(0, rgb([216, 242, 255], [15, 47, 89])); gr.addColorStop(.6, rgb([236, 244, 246], [4, 12, 24])); gr.addColorStop(1, rgb([209, 220, 236], [1, 3, 7]));
  g.fillStyle = gr; g.fillRect(-W / 2, -H / 2, W, H);
  if (!T3){ g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); return; }
  if (!KOD.cam){ KOD.cam = new T3.PerspectiveCamera(42, 1, 1, 10000); KOD.vec = new T3.Vector3(); }
  const cam = KOD.cam, vec = KOD.vec, dist = H * .5 / Math.tan(21 * Math.PI / 180) / z;
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.position.set(0, 0, dist); cam.updateMatrixWorld();
  const rot = new T3.Euler(-pitch, .105 + .046 * Math.cos(T * .33), tilt, 'ZXY');
  const proj = (x, v) => { vec.set(x - center, focusY - v, 0).applyEuler(rot).project(cam); return [vec.x * W / 2, -vec.y * H / 2 + 57]; };
  const place = (x, v) => { const [a, b] = proj(x, v), [l, m] = proj(x + 580, v), [r, s] = proj(x, v + 100);
    g.setTransform(scale * (l - a) / 580, scale * (m - b) / 580, scale * (r - a) / 100, scale * (s - b) / 100, (a + W / 2) * scale, (b + H / 2) * scale); };
  // aktif satır bandı ve dosya sekmesi
  place(0, focusY); g.globalAlpha = .092; g.fillStyle = night > .5 ? '#1adfff' : '#2972bf'; g.fillRect(-4 * W, -38, 8 * W, 76); g.globalAlpha = 1;
  place(0, -78); g.fillStyle = night > .5 ? '#143253' : '#d7e8f4'; g.fillRect(-15, -24, 30 + 16 * (kodSlug(M.title).length + 3), 48);
  g.font = '500 26px "JetBrains Mono", Consolas, monospace'; g.fillStyle = night > .5 ? '#8acff9' : '#416794'; g.textBaseline = 'middle'; g.fillText(kodSlug(M.title) + '.js', 9, 1);
  // satırlar: aktif satırdan uzaklaştıkça bulanık ve soluk; yalnız yakındakiler çizilir
  for (let i = Math.max(0, Math.floor(y) - 9); i <= row; i++){
    const r = rows[i]; if (!r) continue;
    const n = kodCount(r, T); if (!n) continue;
    const dy = Math.abs(i - y), blur = dy < .68 ? 0 : dy < 1.65 ? 1.4 : dy < 2.6 ? 3 : dy < 4 ? 5 : 7, vis = Math.max(.09, 1 - dy * .185);
    place(0, i * KOD_STEP);
    for (const mode of [0, 1]){
      const op = vis * (mode ? night : 1 - night); if (op < .003) continue;
      const sp = kodSprite(i, r, n, mode, blur); g.globalAlpha = op; g.drawImage(sp, -112, -50, sp.width / 2, 100);
    }
    g.globalAlpha = 1;
  }
  // imleç: aktif satırın sonunda yanıp söner, parlar
  place(0, focusY);
  const x = (cur ? kodCount(cur, T) : 0) * KOD_CW;
  g.globalAlpha = .88 + .12 * Math.cos(12 * T); g.fillStyle = '#00bfff'; g.shadowColor = '#00c5ff'; g.shadowBlur = scale * 23;
  g.fillRect(x + 3, -28, 5.7, 54); g.fillRect(x + 3, -28, 5.7, 54); g.shadowBlur = 0; g.globalAlpha = 1;
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
}
