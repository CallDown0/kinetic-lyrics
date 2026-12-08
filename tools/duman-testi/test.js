// Duvar kâğıdının duman testi: wallpaper/index.html başsız Chromium'da açılır, Wallpaper Engine'in medya olayları taklit
// edilir (sahte şarkı, LRCLIB yanıtı sahte) ve temel davranışlar denetlenir. İnternet ve sunucu gerekmez.
// Çalıştırma: npm install && npx playwright install chromium && npm test   (bu klasörde)
const path = require('path'), { chromium } = require('playwright');
const PAGE = 'file://' + path.resolve(__dirname, '..', '..', 'wallpaper', 'index.html').replace(/\\/g, '/');
const f = x => `00:${x.toFixed(2).padStart(5, '0')}`;
const LRC = Array.from({length: 20}, (_, i) => `[${f(i * 3)}] hello world this is line ${i} love fire rain`).join('\n');
const ELRC = Array.from({length: 20}, (_, i) => `[${f(i * 3)}] <${f(i * 3)}> hello <${f(i * 3 + .5)}> world <${f(i * 3 + 1.2)}> line${i} <${f(i * 3 + 2)}>`).join('\n');
let browser, failed = 0, SPI = 0;

// sayfayı açar, şarkıyı başlatır; senk: yerel sunucuya giden kelime senkronu isteklerinin sayısı
async function open(props, lrc, seed){
  const p = await (await browser.newContext({viewport: {width: 1280, height: 720}})).newPage(), o = {p, errs: [], senk: 0};
  p.on('pageerror', e => o.errs.push(String(e)));
  await p.addInitScript(() => { const L = {}; for (const n of ['Audio', 'MediaStatus', 'MediaProperties', 'MediaThumbnail', 'MediaPlayback', 'MediaTimeline']) window['wallpaperRegister' + n + 'Listener'] = fn => L[n] = fn; window.__L = L; });
  await p.route(u => /^https?:/.test(u.href), r => {
    const u = r.request().url();
    if (u.includes('lrclib.net')) return r.fulfill({contentType: 'application/json', body: JSON.stringify([{trackName: 'Test Song', artistName: 'Tester', duration: 60, instrumental: false, plainLyrics: 'a', syncedLyrics: lrc || LRC}])});
    if (u.includes('api.lrcmux.dev') && open.mux) return r.fulfill({contentType: 'application/json', body: JSON.stringify(open.mux)});
    if (u.includes('/senkron')) o.senk++;
    return r.abort();
  });
  await p.goto(PAGE);
  if (seed) await p.evaluate(seed);
  await p.evaluate(props => { window.wallpaperPropertyListener.applyUserProperties(props); const L = window.__L; L.MediaStatus({enabled: true}); L.MediaProperties({title: 'Test Song', artist: 'Tester'}); L.MediaPlayback({state: 1}); L.MediaTimeline({position: 0, duration: 60}); }, props || {});
  return o;
}
const set = (o, props) => o.p.evaluate(props => window.wallpaperPropertyListener.applyUserProperties(props), props);
const wait = (o, ms) => o.p.waitForTimeout(ms);
// koşul sağlanana dek bekler (yavaş makinede sabit süre yetmeyebilir); sağlanmazsa false
const until = (o, fn, ms) => o.p.waitForFunction(fn, null, {timeout: ms || 20000, polling: 200}).then(() => true, () => false);
const lyricsUp = o => until(o, () => /Sözler: Test Song/.test(document.getElementById('st').textContent));
// 2D tuvalde zeminden farklı piksel var mı (yazı çizildi mi)
const inked = o => o.p.evaluate(() => { const c = document.getElementById('cv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4 * 97) if (d[i + 3] > 0 && Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) > 60) n++; return n; });
async function test(name, fn){
  const t = Date.now();
  let o;
  try { o = await fn(); if (o && o.errs.length) throw new Error('sayfa hatası: ' + o.errs[0]); console.log('  geçti  ' + name + ' (' + ((Date.now() - t) / 1000).toFixed(1) + ' sn)'); }
  catch(e){ failed++; console.log('  KALDI  ' + name + '\n         ' + String(e.message || e)); }
  if (o) await o.p.context().close().catch(() => {});
}
const ok = (c, msg) => { if (!c) throw new Error(msg); };

(async () => {
  browser = await chromium.launch({args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader']});
  await test('şarkı çalınca sözler çizilir', async () => {
    const o = await open({arkaplan: {value: 'yok'}, sinema: {value: false}, stil: {value: 'sade'}});
    ok(await lyricsUp(o), 'durum yazısı sözleri göstermiyor'); await wait(o, 3000);
    ok(await inked(o) > 20, 'tuvalde yazı yok'); return o;
  });
  await test('varsayılan ayarlarla ekrana görüntü çıkar (WebGL zinciri dahil)', async () => {
    // boş ekranın görüntüsü birkaç KB'a sıkışır; yazılı kare onlarca KB tutar (son geçidi kapalı kalan zincir boş ekran verir)
    const o = await open({}); ok(await lyricsUp(o), 'sözler gelmedi'); await wait(o, 3000);
    const kb = (await o.p.screenshot()).length / 1024;
    ok(kb > 15, 'ekran boş görünüyor (' + kb.toFixed(1) + ' KB)'); return o;
  });
  await test('yapay zeka araçları kapalıyken sunucuya istek gitmez, açınca gider', async () => {
    const o = await open({yapayzeka: {value: false}}); ok(await lyricsUp(o), 'sözler gelmedi'); await wait(o, 2500);
    ok(o.senk === 0, 'kapalıyken ' + o.senk + ' istek gitti');
    await set(o, {yapayzeka: {value: true}}); await wait(o, 2500);
    ok(o.senk >= 1, 'açınca istek gitmedi'); return o;
  });
  await test('kelime damgalı (gelişmiş) LRC sunucusuz kelime zamanı verir', async () => {
    const o = await open({yapayzeka: {value: true}}, ELRC);
    ok(await until(o, () => /kelime zamanlı/.test(document.getElementById('st').textContent)), 'kelime zamanları kullanılmadı'); await wait(o, 2500);
    ok(o.senk === 0, 'gereksiz senkron isteği gitti'); return o;
  });
  await test('kelime zamanlı kaynak (lrcmux) satır zamanlı LRCLIB sözünün yerine geçer, heceler kelimeye birleşir', async () => {
    // "wor" + "ld " iki parça tek kelime; her satır 3 kelime
    open.mux = {track: {title: 'Test Song', artist: 'Tester', duration: 60}, meta: {level: 'word'}, lines: Array.from({length: 20}, (_, i) => ({text: 'hello world line' + i, start: i * 3000, end: i * 3000 + 2000,
      words: [{text: 'hello ', start: i * 3000, end: i * 3000 + 500}, {text: 'wor', start: i * 3000 + 500, end: i * 3000 + 800}, {text: 'ld ', start: i * 3000 + 800, end: i * 3000 + 1200}, {text: 'line' + i, start: i * 3000 + 1200, end: i * 3000 + 2000}]}))};
    const o = await open({yapayzeka: {value: true}});
    const geldi = await until(o, () => /kelime zamanlı/.test(document.getElementById('st').textContent)); open.mux = null;
    ok(geldi, 'kelime zamanlı kaynak kullanılmadı'); await wait(o, 2500);
    ok(o.senk === 0, 'gereksiz senkron isteği gitti');
    const lrc = await o.p.evaluate(() => { const k = Object.keys(localStorage).find(k => k.startsWith('kk4:')); return JSON.parse(localStorage.getItem(k)).lrc.split('\n')[1]; });
    ok(lrc === '[00:03.00] <00:03.00>hello <00:03.50>world <00:04.20>line1 <00:05.00>', 'gelişmiş LRC çevirisi yanlış: ' + lrc); return o;
  });
  await test('tanı kayıtları yalnız ayar açıkken yazılır', async () => {
    const o = await open({}); await wait(o, 2500);
    ok(await o.p.evaluate(() => !localStorage.getItem('kkdiag') && !localStorage.getItem('kkhb')), 'kapalıyken kayıt yazıldı');
    await set(o, {tani: {value: true}}); await o.p.evaluate(() => window.__L.MediaTimeline({position: 3, duration: 60})); await wait(o, 2500);
    ok(await o.p.evaluate(() => !!localStorage.getItem('kkdiag') && !!localStorage.getItem('kkhb')), 'açıkken kayıt yazılmadı'); return o;
  });
  await test('WebGL bağlamı kaybolunca 2D tuvale dönülür, geri gelince 3D açılır', async () => {
    const o = await open({stil: {value: 'uc'}, arkaplan: {value: '3d-parcacik'}}); ok(await lyricsUp(o), 'sözler gelmedi');
    await until(o, () => !document.getElementById('bg3').hidden, 8000);
    const st = () => o.p.evaluate(() => ({cv: document.getElementById('cv').style.visibility, gl: !document.getElementById('bg3').hidden}));
    let s = await st(); if (!s.gl){ console.log('         (WebGL yok: atlandı)'); return o; }
    ok(s.cv === 'hidden', 'sözler WebGL katmanında değil');
    await o.p.evaluate(() => { const c = document.getElementById('bg3'); window.__x = (c.getContext('webgl2') || c.getContext('webgl')).getExtension('WEBGL_lose_context'); window.__x.loseContext(); });
    ok(await until(o, () => document.getElementById('bg3').hidden && document.getElementById('cv').style.visibility === '', 8000), 'kayıpta 2D tuvale dönülmedi');
    await wait(o, 2500); ok(await inked(o) > 20, 'kayıpta tuvalde yazı yok');
    await o.p.evaluate(() => window.__x.restoreContext());
    ok(await until(o, () => !document.getElementById('bg3').hidden && document.getElementById('cv').style.visibility === 'hidden', 10000), 'bağlam geri gelince 3D açılmadı'); return o;
  });
  await test('söz önbelleği 300 şarkıyla sınırlanır, elle senkron silinmez', async () => {
    const o = await open({}, LRC, () => { const now = Date.now(); for (let i = 0; i < 320; i++){ localStorage.setItem('kk4:old' + i, JSON.stringify({ts: now - (400 - i) * 1000, lrc: '[00:01.00] x'})); localStorage.setItem('kk4t:old' + i, '[]'); } localStorage.setItem('kk2a:old0', '{"0":3}'); });
    ok(await lyricsUp(o), 'sözler gelmedi');
    const r = await o.p.evaluate(() => { const ks = Object.keys(localStorage); return {n: ks.filter(k => k.startsWith('kk4:')).length, old: ks.includes('kk4:old0'), tr: ks.includes('kk4t:old0'), nw: ks.includes('kk4:old319'), tap: ks.includes('kk2a:old0')}; });
    ok(r.n === 300 && !r.old && !r.tr && r.nw, 'sınır uygulanmadı: ' + JSON.stringify(r)); ok(r.tap, 'elle senkron silindi'); return o;
  });
  await test('tema fontları internetsiz yüklenir', async () => {
    const o = await open({});
    ok(await until(o, () => [...document.fonts].some(x => x.status === 'loaded')), 'gömülü font yüklenmedi'); return o;
  });
  await test('arka planlar, filtreler, satır sonu efektleri, geçişler, saat türleri ve özel tema hatasız çizilir', async () => {
    const o = await open({tema: {value: 'ozel'}, ozelzemin: {value: '0.05 0.2 0.18'}, ozelyazi: {value: '1 0.95 0.8'}, ozelvurgu: {value: '1 0.4 0.7'}, ozelfont: {value: 'serif'}});
    ok(await lyricsUp(o), 'sözler gelmedi');
    await o.p.evaluate(() => { let t = 0; setInterval(() => { t += .05; window.__L.Audio(Array.from({length: 128}, (_, i) => Math.abs(Math.sin(t * 5 + i)) * (i % 64 < 6 ? 1 : .3))); }, 50); });
    for (const v of ['3d-parcacik', '3d-zemin', '3d-tunel', '3d-su', '3d-bulut', '3d-spektrum', '3d-sehir', '3d-liman', '3d-stadyum', '3d-otoyol', '3d-metro', 'kapak', 'isin', 'cizgi', 'halka', 'sekil', 'izgara', 'serit', 'yok']){ await set(o, {arkaplan: {value: v}, spektrum: {value: ['tel', 'izler', 'cetvel', 'yarimton', 'halka'][SPI++ % 5]}}); await wait(o, 700); }
    ok(await o.p.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(13, 51, 46)', 'özel tema zemini uygulanmadı');
    // ekran filtreleri, satır sonu efektleri ve geçişler: kare içi hatalar tanı kaydına düşer
    await set(o, {tani: {value: true}, arkaplan: {value: 'isin'}});
    // fare: iz, tıklama dalgası ve bakış hatasız çizilir
    for (let i = 0; i < 12; i++){ await o.p.mouse.move(300 + i * 40, 300 + Math.sin(i) * 80); await wait(o, 30); }
    await o.p.mouse.click(640, 360); await wait(o, 400);
    for (const v of ['vhs', 'yarimton', 'kapali']){ await set(o, {filtre: {value: v}}); await wait(o, 700); }
    for (const v of ['yanma', 'buhar', 'piksel']){ await set(o, {cikis: {value: v}}); await wait(o, 3200); }
    for (const v of ['murekkep', 'iris', 'sayfa']){ await set(o, {gecis: {value: v}}); await o.p.evaluate(v => window.__L.MediaProperties({title: 'Test Song ' + v, artist: 'Tester'}), v); await wait(o, 1500); }
    const fe = await o.p.evaluate(() => JSON.parse(localStorage.getItem('kkdiag') || '[]').filter(d => d.k === 'err').map(d => d.m));
    ok(!fe.length, 'kare hatası: ' + fe[0]);
    await o.p.evaluate(() => window.__L.MediaProperties({title: '', artist: ''})); // saat ekranı
    for (const v of ['dijital', 'analog', 'dev', 'flip']){ await set(o, {saatturu: {value: v}}); await wait(o, 600); ok(await inked(o) > 20, v + ' saat çizilmedi'); }
    return o;
  });
  await test('şehir sahnesinde sözler şehrin yüzeylerinde durur (2D tuval boş kalır), sahneden çıkınca 2D yazı geri gelir', async () => {
    const o = await open({arkaplan: {value: '3d-sehir'}, stil: {value: 'sade'}, tani: {value: true}, parcacik: {value: false}, hava: {value: false}, spektrum: {value: 'kapali'}});
    ok(await lyricsUp(o), 'sözler gelmedi'); await wait(o, 3500);
    const hb = () => o.p.evaluate(() => JSON.parse(localStorage.getItem('kkhb') || '{}'));
    ok((await hb()).st === 'sehir', 'satır stili sehir değil: ' + (await hb()).st);
    ok(await inked(o) < 20, 'şehir sahnesinde 2D tuvale yazı çizildi');
    await set(o, {arkaplan: {value: 'yok'}}); await wait(o, 3500);
    ok((await hb()).st !== 'sehir', 'sahneden çıkınca satır stili değişmedi'); ok(await inked(o) > 20, 'sahneden çıkınca 2D yazı gelmedi');
    const fe = await o.p.evaluate(() => JSON.parse(localStorage.getItem('kkdiag') || '[]').filter(d => d.k === 'err').map(d => d.m));
    ok(!fe.length, 'kare hatası: ' + fe[0]); return o;
  });
  await test('karışık düzen: sis yalnız kelimelerin arasında kapanıp açılır, dönülen mekân satırı sisten önce hazırdır', async () => {
    // ELRC: satırlar 3 sn arayla, kelimeler +0 / +.5 / +1.2 (satır arası boşluk geçişe yeter)
    const o = await open({arkaplan: {value: '3d-sehir'}, mekankarma: {value: true}, stil: {value: 'sade'}, tani: {value: true}, parcacik: {value: false}, hava: {value: false}, spektrum: {value: 'kapali'}}, ELRC);
    ok(await lyricsUp(o), 'sözler gelmedi'); await wait(o, 3000);
    const hb = () => o.p.evaluate(() => JSON.parse(localStorage.getItem('kkhb') || '{}'));
    const v = await o.p.evaluate(() => (JSON.parse(localStorage.getItem('kkdiag') || '[]').filter(d => d.k === 'kmp').pop() || {}).v || []);
    ok(v.length > 0, 'ana sahne bölümü kurulmadı');
    for (const [liM, liE, r0, r1, f0, f1] of v){
      if (liM > 0) ok(r0 >= (liM - 1) * 3 + 1.2 + .25 - .01, 'sis son mekân kelimesi söylenirken kapanıyor (satır ' + liM + ')');
      if (f1 < 0) continue;
      ok(f0 >= liE * 3 + 1.2 + .35 - .01, 'sis ana sahnenin son kelimesi söylenirken açılıyor (satır ' + liE + ')');
      ok(f1 <= (liE + 1) * 3 - .3, 'sis mekân satırı başlarken hâlâ açılıyor (satır ' + (liE + 1) + ')');
      ok(r1 <= f0 + .01, 'sis tam kapanmadan açılıyor (satır ' + liM + ')');
    }
    const [liM, liE, , , , f1] = v[0], go = t => o.p.evaluate(t => window.__L.MediaTimeline({position: t, duration: 60}), t);
    await go(liM * 3 + .2); await wait(o, 2600); let h = await hb();
    ok(h.st && h.st !== 'sehir', 'ana sahne satırı mekân stiliyle geldi'); ok(h.kv > .9, 'ana sahne satırında sis kapalı değil: ' + h.kv);
    ok(await inked(o) > 20, 'ana sahne satırında 2D yazı yok');
    if (f1 >= 0){
      await go((liE + 1) * 3 - 1.2); await wait(o, 2400); h = await hb();
      ok(h.st === 'sehir', 'dönülen satır mekân stilinde değil: ' + h.st); ok(h.kv <= .02, 'mekân satırı söylenirken sis açık değil: ' + h.kv);
    }
    const fe = await o.p.evaluate(() => JSON.parse(localStorage.getItem('kkdiag') || '[]').filter(d => d.k === 'err').map(d => d.m));
    ok(!fe.length, 'kare hatası: ' + fe[0]); return o;
  });
  await test('karışık düzen: satırlar arasında boşluk yoksa geçiş kurulmaz (bütün satırlar mekânda kalır)', async () => {
    const SIKI = Array.from({length: 30}, (_, i) => `[${f(i * 2)}] <${f(i * 2)}> bir <${f(i * 2 + .45)}> iki <${f(i * 2 + .9)}> uc <${f(i * 2 + 1.35)}> satir${i} <${f(i * 2 + 1.8)}>`).join('\n');
    const o = await open({arkaplan: {value: '3d-sehir'}, mekankarma: {value: true}, stil: {value: 'sade'}, tani: {value: true}, parcacik: {value: false}, hava: {value: false}, spektrum: {value: 'kapali'}}, SIKI);
    ok(await lyricsUp(o), 'sözler gelmedi'); await wait(o, 3000);
    const v = await o.p.evaluate(() => (JSON.parse(localStorage.getItem('kkdiag') || '[]').filter(d => d.k === 'kmp').pop() || {v: null}).v);
    ok(v && v.length === 0, 'boşluksuz sözlerde geçiş kuruldu: ' + JSON.stringify(v));
    await o.p.evaluate(() => window.__L.MediaTimeline({position: 40, duration: 60})); await wait(o, 2500);
    const h = await o.p.evaluate(() => JSON.parse(localStorage.getItem('kkhb') || '{}'));
    ok(h.st === 'sehir', 'satır mekânda değil: ' + h.st); ok(h.kv === 0, 'sis açık değil: ' + h.kv); return o;
  });
  await browser.close();
  console.log(failed ? failed + ' test kaldı.' : 'Bütün testler geçti.');
  process.exit(failed ? 1 : 0);
})();
