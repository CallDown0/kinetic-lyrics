/* ---------- kod teması (2D, "Satır Arası") ----------
   Sözler bir kod editöründe yazılır: her söz satırı bir kod deyimi, bölümler (kıta / nakarat, en çok 4 satır) bloklarla
   sarılır. Dil şarkıya göre seçilir ya da ayardan: JavaScript, Python, SQL, terminal. Kelimeler söylendiği anda harf harf
   yazılır; uzun tutulan bazı kelimeler önce yanlış yazılıp silinir, otomatik tamamlama menüsünden doğrusu seçilir.
   Uzun müzik aralarında ilerleme çubuğu satırı dolar. Kamera eğik düzlemde aktif satırı ve imleci izler; uzak satırlar
   bulanık; cam yansıması süzülür; nakaratta gece moduna geçer. Beş renk paleti (Kutup, Orkide, Mercan, Lagün, Fosfor).
   Tema listesinde 10 ayrı tema (kod_commit … kod_gizli); ek ayar yok. */
const KOD = {key: '', rows: [], cache: new Map(), night: 0, t: 0, vec: null, cam: null, lang: 'js'};
window.__KOD = KOD;
const KOD_PAL = [   // ad, açık zemin, gece orta, gece kenar, vurgu, sıcak, nane
  ['Kutup', '#e8f4f8', '#0f2f59', '#040c18', '#17ccff', '#ff958e', '#91eccf'],
  ['Orkide', '#f7edf9', '#3c205b', '#110c20', '#db9fff', '#ffa6c6', '#7af8e5'],
  ['Mercan', '#fff2e6', '#54212e', '#190d18', '#ff8d78', '#ffcc85', '#efbfed'],
  ['Lagün', '#e1f7f4', '#064743', '#03151d', '#2be6c4', '#ffbb83', '#c1f89a'],
  ['Fosfor', '#f0f6e9', '#213a26', '#080f0e', '#b4f86c', '#ffab84', '#5dedc9']];
const KOD_STEP = 78, KOD_CW = 29, KOD_FONT = '"JetBrains Mono", Consolas, monospace';
const KOD_KW = /^(const|let|var|while|function|async|await|if|else|for|of|in|return|try|catch|do|new|true|false|null|break|continue|def|not|with|as|except|pass|True|False|None|import|from|range|print|val|fun|GET|HTTP|Host|Location|SELECT|FROM|WHERE|ORDER|BY|LIMIT|DELETE|INSERT|INTO|VALUES|UPDATE|SET|BEGIN|COMMIT|ROLLBACK|AND|OR|DESC|WITH|AS|git|commit|checkout|cd|cat|echo|grep|ssh|exit|done|ping|tail)$/;
const kodSlug = s => (s || 'sarki').toLocaleLowerCase(UPL).replace(/[^a-z0-9çğıöşü]+/g, '_').replace(/^_|_$/g, '').slice(0, 22) || 'sarki';
const kodClean = w => (w.raw || '').toLocaleLowerCase(UPL).replace(/[^a-z0-9çğıöşüâîû'_-]/gi, '').replace(/['-]/g, '_');
// deyim şablonları: {w: i} kelime, {s: '…'} sözdizimi; n kelime sayısı; null: bu sayıya uymaz
const kodChain = (a, n, sep) => { const o = []; for (let i = a; i < n; i++){ if (i > a) o.push({s: sep || '.'}); o.push({w: i}); } return o; };
const KOD_DIL = {
  js: {ext: '.js', ind: '    ', bind: '  ', cm: '// ',
    head: (sl, ti) => ['// ' + ti, 'async function ' + sl + '() {'], end: '}',
    dey: [n => [...kodChain(0, n), {s: '();'}],
      n => n < 2 ? null : [{s: 'const '}, {w: 0}, {s: ' = '}, {w: 1}, {s: '('}, ...kodChain(2, n, ', '), {s: ');'}],
      n => n < 2 ? null : [{s: 'let '}, {w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '";'}],
      n => n < 3 ? null : [{s: 'if ('}, {w: 0}, {s: ' && !'}, {w: 1}, {s: ') '}, ...kodChain(2, n), {s: '();'}],
      n => [{s: 'return '}, ...kodChain(0, n), {s: ';'}],
      n => n < 2 ? null : [{s: 'await '}, {w: 0}, {s: '('}, ...kodChain(1, n, ', '), {s: ');'}],
      n => n < 2 ? null : [{w: 0}, {s: ' += '}, ...kodChain(1, n, ' + '), {s: ';'}],
      n => n < 3 ? null : [{s: 'if ('}, {w: 0}, {s: ' === '}, {w: 1}, {s: ') break; // '}, ...kodChain(2, n, ' ')]],
    blok: {kita: [x => ['for (const ' + x + ' of geceler) {', '}'], x => ['while (!' + x + ') {', '}'], x => ['if (' + x + '.varMı()) {', '}'], x => ['try {', '} catch (' + x + ') {}']],
      nakarat: [() => ['while (true) {', '}'], () => ['for (let i = 0; i < 3; i++) {', '}'], x => ['do {', '} while (' + x + ');'], x => ['if (seviyorum) {', '} else { ' + x + '(); }']]}},
  py: {ext: '.py', ind: '    ', bind: '', cm: '# ',
    head: (sl, ti) => ['# ' + ti, 'def ' + sl + '():'], end: null,
    dey: [n => [...kodChain(0, n, '_'), {s: '()'}],
      n => n < 2 ? null : [{w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '"'}],
      n => n < 3 ? null : [{s: 'if '}, {w: 0}, {s: ' in '}, {w: 1}, {s: ': '}, ...kodChain(2, n, '_'), {s: '()'}],
      n => [{s: 'return '}, ...kodChain(0, n, '_')],
      n => n < 2 ? null : [{s: 'print("'}, ...kodChain(0, n, ' '), {s: '")'}],
      n => n < 2 ? null : [{w: 0}, {s: ' += '}, ...kodChain(1, n, ' + ')],
      n => n < 3 ? null : [{s: 'for '}, {w: 0}, {s: ' in '}, {w: 1}, {s: ': continue  # '}, ...kodChain(2, n, ' ')]],
    blok: {kita: [x => ['while not ' + x + ':', null], x => ['for ' + x + ' in geceler:', null], x => ['if ' + x + ':', null], x => ['try:', 'except ' + x + ': pass']],
      nakarat: [() => ['while True:', null], () => ['for _ in range(3):', null], x => ['with ' + x + ' as sen:', null], x => ['def ' + x + '():', null]]}},
  sql: {ext: '.sql', ind: '  ', bind: '', cm: '-- ',
    head: (sl, ti) => ['-- ' + ti, '-- ' + sl + '.sql'], end: null,
    dey: [n => [{s: 'SELECT '}, ...kodChain(0, n, ', ')],
      n => [{s: 'FROM '}, ...kodChain(0, n, '_')],
      n => n < 2 ? null : [{s: 'WHERE '}, {w: 0}, {s: " = '"}, ...kodChain(1, n, ' '), {s: "'"}],
      n => n < 3 ? null : [{s: 'UPDATE '}, {w: 0}, {s: ' SET '}, {w: 1}, {s: " = '"}, ...kodChain(2, n, ' '), {s: "';"}],
      n => n < 2 ? null : [{s: 'INSERT INTO '}, {w: 0}, {s: " VALUES ('"}, ...kodChain(1, n, "', '"), {s: "');"}],
      n => n < 2 ? null : [{s: 'DELETE FROM '}, {w: 0}, {s: ' WHERE '}, ...kodChain(1, n, ' AND '), {s: ';'}],
      n => [{s: 'ORDER BY '}, ...kodChain(0, n, ', '), {s: ' DESC LIMIT 1;'}]],
    blok: {kita: [() => ['BEGIN;', 'COMMIT;'], x => ['WITH ' + x + ' AS (', ');'], () => ['BEGIN;', 'COMMIT;'], x => ['-- ' + x, null]],
      nakarat: [() => ['BEGIN;', 'ROLLBACK;'], x => ['WITH ' + x + ' AS (', ');'], () => ['BEGIN;', 'ROLLBACK;'], () => ['BEGIN;', 'COMMIT;']]}},
  sh: {ext: '', ind: '  ', bind: '', cm: '# ',
    head: (sl, ti) => ['# ' + ti, '$ cd ~/' + sl], end: '$ exit',
    dey: [n => [{s: '$ echo "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => [{s: '> '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ cat '}, ...kodChain(0, n, '_'), {s: '.txt'}],
      n => [{s: '$ git commit -m "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => n < 2 ? null : [{s: '$ grep -r "'}, {w: 0}, {s: '" '}, ...kodChain(1, n, '/'), {s: '/'}],
      n => [{s: '$ ping '}, ...kodChain(0, n, '.'), {s: '.local'}],
      n => [{s: '$ cd ~/'}, ...kodChain(0, n, '/')]],
    blok: {kita: [x => ['$ ssh ' + x + '@gece', '$ exit'], () => [null, null], x => ['$ cd ~/' + x, null], () => [null, null]],
      nakarat: [() => ['$ while true; do', '$ done'], () => ['$ for i in 1 2 3; do', '$ done'], x => ['$ tail -f ' + x + '.log', '^C'], () => ['$ while true; do', '$ done']]}}
};
// 10 konsept (Satır Arası hikâyeleri): her biri kendi diliyle yazar; sekmeler (kıta / nakarat / kıta), palet, ilerleme satırı adı
const kodHex = li => Math.floor(hash01(li * 7 + 1) * 0xfffffff).toString(16).padStart(7, '0');
const kodSaat = (li, k) => { const m = 13 + (li * 3 + (k || 0)) % 46; return '[00:' + String(m).padStart(2, '0') + ']'; };
const kodUp = (a, n) => ({up: [a, n]});
Object.assign(KOD_DIL, {
  commit: {ad: 'İlk Commit', tabs: ['git log', 'kalbim.js', 'git status'], pal: 0, bar: 'bellek', ind: '  ', bind: '', cm: '# ',
    head: () => ['kalbim  /  main', '$ git log --oneline'], end: '[main] 1 satır değişti.',
    dey: [(n, li) => [{s: kodHex(li) + '  '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ git commit -m "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => [{s: '- '}, ...kodChain(0, n, ' ')],
      n => [{s: '+ '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ git checkout '}, ...kodChain(0, n, '-')],
      n => [{s: 'error: '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [() => ['$ git log --oneline', null], () => ['$ git status', null], x => ['$ git checkout ' + x, null], () => [null, null]],
      nakarat: [() => ['$ git diff kalbim.js', null], () => ['$ git merge sen', 'CONFLICT (içerik): kalbim.js'], () => ['$ git stash', null], () => ['$ git diff kalbim.js', null]]}},
  bellek: {ad: 'Bellek Sızıntısı', tabs: ['hafıza.js', 'heap.log', 'unut.js'], pal: 1, bar: 'doluluk', ind: '  ', bind: '', cm: '// ',
    head: () => ['let sen = "bir yaz akşamı";', 'const aklım = [];'], end: '> hâlâ sen.',
    dey: [n => [{s: 'aklım.push("'}, ...kodChain(0, n, ' '), {s: '");'}],
      (n, li) => [{s: kodSaat(li).slice(1, -1).replace('00', '03') + '  '}, ...kodChain(0, n, ' ')],
      n => n < 2 ? null : [{s: 'let '}, {w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '";'}],
      n => [{s: 'setInterval('}, ...kodChain(0, n, '_'), {s: ', 1000);'}],
      n => [{s: 'Error: '}, ...kodChain(0, n, ' ')],
      n => [{s: 'console.log('}, ...kodChain(0, n, ', '), {s: ');'}]],
    blok: {kita: [() => ['function hatırla() {', '}'], () => ['> belleği tara', null], x => ['while (' + x + ') {', '}'], () => [null, null]],
      nakarat: [() => ['while (seniÖzlüyorum) {', '}'], () => ['setInterval(() => {', '}, 1000);'], () => ['> belleği tara', null], () => ['while (seniÖzlüyorum) {', '}']]}},
  adres: {ad: 'Adres Yok', tabs: ['adres.http', 'rota.js', 'index.html'], pal: 2, bar: 'tarama', ind: '  ', bind: '', cm: '// ',
    head: () => ['GET /biz HTTP/1.1', 'Host: eskisokak.test'], end: '> 404 Not Found',
    dey: [n => [{s: 'GET /'}, ...kodChain(0, n, '/'), {s: ' HTTP/1.1'}],
      n => [{s: 'Location: /'}, ...kodChain(0, n, '/')],
      n => [{s: '<p>'}, ...kodChain(0, n, ' '), {s: '</p>'}],
      n => [{s: '<h1>'}, ...kodChain(0, n, ' '), {s: '</h1>'}],
      n => [{s: 'seniAra("'}, ...kodChain(0, n, ' '), {s: '");'}],
      n => [{s: '> 404 '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [() => ['<main>', '</main>'], () => ['> 301 Moved Permanently', null], x => ['for (const ' + x + ' of yol) {', '}'], () => [null, null]],
      nakarat: [() => ['<main>', '</main>'], x => ['for (const ' + x + ' of yol) {', '}'], () => ['<section>', '</section>'], () => ['<main>', '</main>']]}},
  oturum: {ad: 'Son Oturum', tabs: ['terminal', 'mektup.txt', 'zsh'], pal: 4, bar: 'gün ışığı', ind: '', bind: '', cm: '# ',
    head: () => ['$ cd ~/gönderilmeyenler', '$ ls -a'], end: 'Oturum kapandı.',
    dey: [n => [...kodChain(0, n, ' ')], n => [...kodChain(0, n, ' ')],
      n => [{s: '$ cat '}, ...kodChain(0, n, '_'), {s: '.txt'}],
      n => [{s: '> '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ echo "'}, ...kodChain(0, n, ' '), {s: '" >> mektup.txt'}]],
    blok: {kita: [() => ['$ cat son_mektup.txt', null], () => [null, null], () => ['$ nano mektup.txt', null], () => [null, null]],
      nakarat: [() => ['$ cat mektup.txt', null], () => [null, null], () => ['$ date +%H:%M', '> 07:42'], () => [null, null]]}},
  basasar: {ad: 'Başa Sar', tabs: ['gece.py', 'loop.py', 'sabah.py'], pal: 0, bar: 'geceler', ind: '    ', bind: '', cm: '# ',
    head: () => ['saat = "02:17"', 'while uyumadım:'], end: '> 06:01  günaydın.',
    dey: KOD_DIL.py.dey, blok: KOD_DIL.py.blok},
  sinyal: {ad: 'Sinyal Kaybı', tabs: ['network', 'socket.js', 'reconnect'], pal: 1, bar: 'paket kaybı', ind: '  ', bind: '', cm: '// ',
    head: () => ['$ ping sen.local', '> 12 ms   buradayım'], end: '> Bağlantı kesildi.',
    dey: [(n, li) => [{s: '> ' + (12 + Math.floor(hash01(li) * 900)) + ' ms   '}, ...kodChain(0, n, ' ')],
      n => [{s: '$ send "'}, ...kodChain(0, n, ' '), {s: '"'}],
      n => [{s: '$ ping '}, ...kodChain(0, n, '.'), {s: '.local'}],
      n => [...kodChain(0, n), {s: '();'}],
      n => [{s: '> '}, ...kodChain(0, n, ' '), {s: '  — zaman aşımı.'}]],
    blok: {kita: [x => ['socket.onmessage = (' + x + ') => {', '};'], () => ['$ listen', null], () => ['$ reconnect --last', null], () => [null, null]],
      nakarat: [() => ['socket.onclose = () => {', '};'], () => ['$ listen', '...'], () => ['socket.onclose = () => {', '};'], () => [null, null]]}},
  taslak: {ad: 'Taslak', tabs: ['Mesaj.kt', 'Preview.kt', 'Taslak.kt'], pal: 2, bar: 'bekleme', ind: '    ', bind: '', cm: '// ',
    head: () => ['val kişi = "Sen"', 'val cesaret = false'], end: '// 0 yeni mesaj',
    dey: [n => n < 2 ? null : [{s: 'val '}, {w: 0}, {s: ' = "'}, ...kodChain(1, n, ' '), {s: '"'}],
      n => [{s: 'Text("'}, ...kodChain(0, n, ' '), {s: '")'}],
      n => [{s: 'Button("'}, ...kodChain(0, n, ' '), {s: '")'}],
      n => n < 2 ? null : [{s: 'if ('}, {w: 0}, {s: ') '}, ...kodChain(1, n), {s: '()'}],
      n => [{s: '// '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [x => ['fun ' + x + '() {', '}'], () => ['Column {', '}'], () => ['// Önizleme', null], () => ['Row {', '}']],
      nakarat: [() => ['fun mesaj() {', '}'], () => ['Column {', '}'], () => ['if (cesaret) {', '} else taslağaKaydet()'], () => ['fun mesaj() {', '}']]}},
  yeniden: {ad: 'Yeniden Başlat', tabs: ['system.log', 'recovery', 'boot.log'], pal: 3, bar: 'kurtarma', ind: '', bind: '', cm: '# ',
    head: () => ['[ OK ]  Kalp başlatıldı', '[ OK ]  Anılar yüklendi'], end: 'Ben.',
    dey: [n => [{s: '[ OK ]  '}, ...kodChain(0, n, ' ')],
      n => [{s: '[WARN]  '}, ...kodChain(0, n, ' ')],
      n => [{s: '> open '}, ...kodChain(0, n, '_'), {s: '.jpg'}],
      n => [{s: '[STOP]  '}, kodUp(0, n)],
      n => [{s: ':(  '}, ...kodChain(0, n, ' ')]],
    blok: {kita: [() => [null, null], () => ['> restore --keep memories', null], () => [null, null], () => ['> whoami', null]],
      nakarat: [() => [':(  Bir sorun oluştu.', null], () => [null, null], () => [':(  Bir sorun oluştu.', null], () => [null, null]]}},
  gizli: {ad: 'Gizli Oda', tabs: ['gece.net', 'şifre.txt', 'oda.log'], pal: 4, bar: 'çözümleme', ind: '', bind: '', cm: '// ',
    head: () => ['> kanal: gece yarısı', '> takma ad: kimse'], end: '// Ama okudum.',
    dey: [(n, li) => [{s: kodSaat(li) + '  '}, ...kodChain(0, n, ' ')], (n, li) => [{s: kodSaat(li, 1) + '  '}, ...kodChain(0, n, ' ')],
      n => [{s: '> '}, ...kodChain(0, n, ' ')],
      n => [{s: '> takma ad: '}, ...kodChain(0, n, '_')]],
    blok: {kita: [() => ['> yeni bir mesaj var.', null], () => [null, null], () => ['> çevrimiçi: 2 kişi', null], () => [null, null]],
      nakarat: [() => ['> oda: isimsiz', null], () => [null, null], () => ['> geçmiş temizlendi.', null], () => [null, null]]}}
});
KOD_DIL.sorgu = Object.assign({}, KOD_DIL.sql, {ad: 'Son Sorgu', tabs: ['kalp.sql', 'sonuc.sql', 'biz.sql'], pal: 3, bar: 'silinen'});
const KOD_KONSEPT = ['commit', 'bellek', 'adres', 'sorgu', 'oturum', 'basasar', 'sinyal', 'taslak', 'yeniden', 'gizli'];
const KOD_LANGS = KOD_KONSEPT;
function kodBuild(){
  // tek tema, 10 konsept: şarkıdaki her bölüm sıradaki konsepte geçer (başlangıç şarkıya göre)
  const k0 = Math.floor(hash01(strHash(M.key || M.title || '') + 7) * KOD_KONSEPT.length), lang = KOD_KONSEPT[k0];
  const key = (M.key || '') + ':' + lineWords.length + ':' + lang; if (KOD.key === key) return KOD.rows;
  KOD.key = key; KOD.lang = lang; KOD.cache.clear();
  let D = KOD_DIL[lang]; const sl = kodSlug(M.title), ti = ((M.artist || '') + ' – ' + (M.title || '')).slice(0, 40);
  const rows = [], allW = []; let curLang = lang;
  lineWords.forEach(lw => lw && lw.forEach(w => { const c = kodClean(w); if (c.length > 2) allW.push(c); }));
  // satır: [zaman, metin] parçalarından harf harf anahtarlar (zaman, o ana kadar görünen metin)
  const addRow = (items, li, tab, extra) => {
    const keys = []; let acc = '', tl = -1e9;
    for (const it of items){
      if (it.fix){ for (const k of it.fix){ tl = Math.max(tl, k[0]); keys.push([tl, k[1]]); } acc = it.fix[it.fix.length - 1][1]; continue; }
      const [a, b, raw] = it;
      for (let j = 0; j < raw.length; j++){
        const fr = (j + .42 + .19 * Math.sin(j * 4 + rows.length * 3)) / raw.length;
        tl = Math.max(tl, a + (b - a) * fr); acc += raw[j]; keys.push([tl, acc]);
      }
    }
    rows.push(Object.assign({keys, raw: acc, at: keys.length ? keys[0][0] : 0, li, tab, lang: curLang}, extra || {}));
  };
  const synthRow = (t, txt, li, tab, d) => addRow([[t, t + (d || 0), txt]], li, tab);
  let TB = D.tabs || [lang === 'sh' ? 'terminal' : sl + D.ext, lang === 'sh' ? 'zsh' : 'nakarat' + D.ext, lang === 'sh' ? 'terminal' : sl + D.ext], tab0 = TB[0], tabN = TB[1];
  const tabsOf = DD => DD.tabs || [sl + (DD.ext || ''), 'nakarat' + (DD.ext || ''), sl + (DD.ext || '')];
  const [h1, h2] = D.head(sl, ti);
  synthRow(0, h1, -1, tab0, 0); synthRow(0, h2, -1, tab0, 0);
  // deyim: sözdizimi parçaları kelimenin hemen önüne / arkasına; uzun tutulan bazı kelimeler önce yanlış yazılır, düzeltilir
  let typoLeft = false;   // her bölümde en az bir yazım hatası + otomatik tamamlama (uygun kelime varsa)
  const kodStmt = (lw, li, ind, tab, nextT) => {
    const ws = lw.map(kodClean), idx = ws.map((w, i) => w ? i : -1).filter(i => i >= 0); if (!idx.length) return;
    const n = idx.length, pick = Math.floor(hash01(li * 23 + 5) * D.dey.length);
    let tpl = null; for (let k = 0; k < D.dey.length && !tpl; k++) tpl = D.dey[(pick + k) % D.dey.length](n, li);
    // kelimenin süresi: sonraki kelimeye kadar; satırın son kelimesi sonraki satıra kadar uzayabilir (düzeltme oraya sığar)
    const tw = i => { const w = lw[idx[i]], nx = lw[idx[i] + 1]; return [w.t, nx ? Math.min(nx.t, w.t + 1.6) : Math.min(nextT != null ? nextT - .25 : w.t + .8, w.t + 2.6)]; };
    const items = [[tw(0)[0] - .2, tw(0)[0] - .19, ind]]; let last = tw(0)[0] - .18, pend = [], acc = ind, menu = null;
    const flush = a => { if (!pend.length) return; const d = Math.max(.02, (a - last) / (pend.length + 1)); pend.forEach((p, k) => { items.push([last + d * k, last + d * (k + .8), p.s]); acc += p.s; }); pend = []; };
    const tpl2 = []; for (const it of tpl){ if (it.up){ for (let i = it.up[0]; i < it.up[1]; i++){ if (i > it.up[0]) tpl2.push({s: '_'}); tpl2.push({w: i, U: 1}); } } else tpl2.push(it); }
    for (const it of tpl2){
      if (it.w === undefined){ pend.push(it); continue; }
      const [a, b] = tw(it.w), right = it.U ? ws[idx[it.w]].toLocaleUpperCase(UPL) : ws[idx[it.w]], d = b - a; flush(a);
      const wrong = allW.length ? allW[Math.floor(hash01(li * 41 + it.w) * allW.length)] : '';
      if (!menu && d >= .95 && right.length > 2 && wrong && wrong !== right && (typoLeft || hash01(li * 59 + it.w) < .3)){
        typoLeft = false;
        const fix = [], pre = acc;
        for (let j = 1; j <= wrong.length; j++) fix.push([a + d * .3 * j / wrong.length, pre + wrong.slice(0, j)]);
        for (let j = 1; j <= wrong.length; j++) fix.push([a + d * (.34 + .12 * j / wrong.length), pre + wrong.slice(0, wrong.length - j)]);
        fix.push([a + d * .78, pre + right[0]], [a + d * .86, pre + right]);
        items.push({fix}); menu = {start: a + d * .48, d: d * .3, items: [wrong, '…', right]};
      } else items.push([a, Math.max(a + .05, b - .08), right]);
      acc += right; last = b - .07;
    }
    pend.forEach((p, k) => { items.push([last + .02 * k, last + .02 * k + .05, p.s]); acc += p.s; });
    if (hash01(li * 17 + 3) < .16 && !/(\/\/|#|--) /.test(acc)) items.push([lw[lw.length - 1].t + .5, lw[lw.length - 1].t + .55, '  ' + D.cm + ['???', 'false', 'todo', 'yine', 'neden'][li % 5]]);
    addRow(items, li, tab, menu ? {menu} : null);
  };
  // bölümler: art arda nakarat / kıta satırları, en çok 4 satır; arada uzun müzik varsa ilerleme satırı
  const secs = []; let curS = null, prevEnd = 0;
  lineWords.forEach((lw, li) => {
    if (!lw || !lw.length) return; const ch = isChorusLi(li);
    if (!curS || curS.ch !== ch || curS.lines.length >= 4 || lw[0].t - prevEnd > 6){ curS = {ch, lines: []}; secs.push(curS); }
    curS.lines.push(li); prevEnd = lw[lw.length - 1].t + .6;
  });
  let endT = 0;
  secs.forEach((sec, si) => {
    curLang = KOD_KONSEPT[(k0 + si) % KOD_KONSEPT.length]; D = KOD_DIL[curLang]; TB = tabsOf(D);
    const f = lineWords[sec.lines[0]], l = lineWords[sec.lines[sec.lines.length - 1]], tab = sec.ch ? TB[1] : si % 2 ? TB[2] : TB[0];
    if (f[0].t - endT > 6){ const a = endT + .8; rows.push({keys: [[a, '~' + (D.bar || (si ? 'müzik' : 'yükleniyor'))]], raw: '~', at: a, end: f[0].t - 1.2, li: sec.lines[0], tab, bar: 1, lang: curLang}); }
    const x = kodClean(f[f.length - 1]) || 'sen', bl = D.blok[sec.ch ? 'nakarat' : 'kita'][Math.floor(hash01(si * 31 + sec.lines[0]) * 4)](x);
    const t0 = f[0].t - .55;
    if (bl[0]) synthRow(t0, D.bind + bl[0], sec.lines[0], tab, .35);
    typoLeft = true;
    sec.lines.forEach((li, j) => { const nl = lineWords.slice(li + 1).find(x => x && x.length); kodStmt(lineWords[li], li, bl[0] ? D.ind : D.bind, tab, nl ? nl[0].t : null); });
    endT = l[l.length - 1].t + .6;
    if (bl[1]) synthRow(endT, D.bind + bl[1], sec.lines[sec.lines.length - 1], tab, .25);
  });
  if (D.end && secs.length) synthRow(endT + .8, D.end, -1, TB[0], .2);
  rows.sort((a, b) => a.at - b.at);
  KOD.rows = rows; return rows;
}
function kodSample(r, t, sm){ let s = '', w = 0, old = 0; for (const [at, v] of r.keys){ if (t >= at) s = v; w += (v.length - old) * sm((t - at + .05) / .31); old = v.length; } return [s, w * KOD_CW]; }
// sözdizimi rengi: 0 düz, 1 anahtar kelime, 2 çağrı/özellik, 3 metin/sayı/istem, 4 yorum
function kodColors(str){
  const out = []; let quote = '', comment = false;
  const lead = str.trimStart(), whole = /^(\/\/|#|--)/.test(lead), err = /^(error:|Error:|\^C|\[STOP\]|:\(|- |CONFLICT)/.test(lead), ok = /^(\+ |\[ OK \])/.test(lead), out1 = /^> /.test(lead);
  for (let j = 0; j < str.length; j++){
    const ch = str[j];
    if (!quote && !comment && (str.startsWith('//', j) || str.startsWith('-- ', j) || (ch === '#' && (j === 0 || str[j - 1] === ' ')))) comment = true;
    const prefix = (str.slice(0, j).match(/[\p{L}\d_]+$/u) || [''])[0], next = (str.slice(j).match(/^[\p{L}\d_]+/u) || [''])[0], word = prefix + next;
    let col = 0;
    if (comment || whole) col = 4;
    else if (quote || ch === '"' || ch === "'"){ col = 3; if (quote === ch) quote = ''; else if (!quote) quote = ch; }
    else if (err || out1) col = 3;
    else if (ok) col = 4;
    else if (/^[0-9a-f]{7}$/.test(word) && j < 7) col = 2;
    else if (next && KOD_KW.test(word)) col = 1;
    else if (ch === '$' || ch === '>' || /\d/.test(ch)) col = 3;
    else if (next && (str[j + next.length] === '(' || str[j + next.length] === '.' || str[j - prefix.length - 1] === '.')) col = 2;
    out.push(col);
  }
  return out;
}
// satır görüntüsü bir kez çizilip saklanır. Uzaktaki satırların bulanıklığı filtreyle değil, küçük çözünürlükte çizip
// büyütülerek verilir (telefonlarda filtre çok pahalıydı); renkler bölümün hedef paletinden (geçiş sırasında her karede yeniden çizilmesin)
function kodSprite(str, i, mode, blur, cols){
  const id = str + '¦' + i + '¦' + mode + '¦' + blur + '¦' + cols[1] + cols[3] + cols[4]; if (KOD.cache.has(id)) return KOD.cache.get(id);
  const k = blur ? 2 / (1 + blur * .55) : 2, cv2 = document.createElement('canvas'), d = cv2.getContext('2d');
  cv2.width = Math.ceil(k * (210 + str.length * 30)); cv2.height = Math.ceil(k * 100); d.scale(k, k); d.textBaseline = 'middle';
  d.font = '500 28px ' + KOD_FONT; d.fillStyle = cols[2]; d.fillText(String(i + 1).padStart(2, '0'), 23, 50);
  const cc = kodColors(str); let run = '', rc = -1, rx = 0;
  const flush = () => { if (!run) return; d.fillStyle = cols[rc]; d.font = (rc === 4 || rc === 2 ? 'italic ' : '') + (rc === 1 ? '700' : '500') + ' 48px ' + KOD_FONT;
    for (let j = 0; j < run.length; j++) d.fillText(run[j], 112 + KOD_CW * (rx + j), 50); run = ''; };
  for (let j = 0; j < str.length; j++){ if (cc[j] !== rc){ flush(); rc = cc[j]; rx = j; } run += str[j]; }
  flush(); cv2.kw = 210 + str.length * 30;
  if (KOD.cache.size > 140) KOD.cache.delete(KOD.cache.keys().next().value);
  KOD.cache.set(id, cv2); return cv2;
}
const kodRR = (x, y, w, h, r) => { g.beginPath(); if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h); };
function drawKod(T, P, VW, VH, li){
  const T3 = window.THREE, rows = kodBuild(), sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, lerp = (a, b, u) => a + (b - a) * u;
  const now = nowS(), dt = clamp(now - (KOD.t || now), 0, .1); KOD.t = now; KOD.song = T;
  // dikey ekranda (telefon) satırlar sığsın: biraz uzaklaş, kamera uzun satırda imleci yatayda izlesin
  const portrait = VW < VH * .8, scale = portrait ? VW / 1220 : Math.min(VW, VH) / 1000, W = VW / scale, H = VH / scale;
  // aktif satırın konsepti ve paleti (palet renkleri yumuşakça geçer)
  // satır durumu ve kamera hedefi
  const state = rows.map(r => r.bar ? ['', 0] : kodSample(r, T, sm));
  let row = 1, y = 1;
  const aim = i => rows[i].bar ? 304 : portrait ? Math.max(W * .3, state[i][1] - W * .14) : Math.max(142, Math.min(470, state[i][1] - 131));
  let center = aim(1);
  for (let i = 2; i < rows.length; i++){ const at = rows[i].at; if (T >= at) row = i; y += sm((T - at + .055) / .37); center = lerp(center, aim(i), sm((T - at + .055) / .43)); }
  const cur = rows[row], LG = (cur && cur.lang) || KOD.lang, DK = KOD_DIL[LG] || {}, tp = KOD_PAL[DK.pal != null ? DK.pal : 0];
  if (!KOD.pc) KOD.pc = tp.slice(); else for (let k = 1; k < 7; k++) KOD.pc[k] = mixHex(KOD.pc[k], tp[k], 1 - Math.exp(-dt * 2.5));
  const [, light, mid, edge, accent, warm, mint] = KOD.pc, motion = 1;
  const C = [['#1e3146', '#12449a', '#00729b', '#ac4426', '#276957', '#657892'], ['#e9f6ff', accent, '#98d6ff', warm, mint, '#adc8da']];
  const CS = [C[0], ['#e9f6ff', tp[4], '#98d6ff', tp[5], tp[6], '#adc8da']];   // satır görüntüleri için hedef palet
  const wantNight = (cur && cur.li >= 0 && isChorusLi(cur.li) ? 1 : 0);
  KOD.night += (wantNight - KOD.night) * (1 - Math.exp(-dt * 4)); const night = sm(KOD.night);
  const beat = S.beatflash !== false ? (L.beat || 0) : 0, menu = cur && cur.menu;
  const punch = menu ? sm((T - menu.start + .38) / .42) - sm((T - menu.start - menu.d + .2) / .41) : 0;
  const z = (1 + motion * (.097 * Math.sin(T * .92) + .04 * beat + .07 * punch));
  const shake = cur && /^(\[STOP\]|> 404|Error:|CONFLICT)/.test((state[row][0] || '').trim()) ? Math.sin(T * 47) * 6 : 0;
  center += shake;
  const focusY = y * KOD_STEP, tilt = motion * (.125 + .039 * Math.sin(T * .52)), pitch = motion * (.29 + .12 * Math.sin(T * .58));
  g.save(); g.setTransform(scale, 0, 0, scale, VW / 2, VH / 2);
  // zemin ve cam yansıması küçük bir tuvalde çizilip büyütülür (tam ekran degradeler telefonda pahalı)
  if (!KOD.bg){ KOD.bg = document.createElement('canvas'); KOD.bgc = KOD.bg.getContext('2d'); }
  const bw = 192, bh = Math.max(48, Math.round(192 * H / W)), q = bw / W; if (KOD.bg.width !== bw || KOD.bg.height !== bh){ KOD.bg.width = bw; KOD.bg.height = bh; }
  { const x = KOD.bgc; x.setTransform(q, 0, 0, q, bw / 2, bh / 2);
    const gr = x.createRadialGradient(0, 26, 0, 0, 0, Math.max(W, H) * .72);
    gr.addColorStop(0, mixHex(light, mid, night)); gr.addColorStop(.68, mixHex('#f3f6fa', edge, night)); gr.addColorStop(1, mixHex('#d6dfeb', '#030509', night));
    x.fillStyle = gr; x.fillRect(-W / 2, -H / 2, W, H);
    const dx = -1300 + (T * 47) % 2600, bm = x.createLinearGradient(dx - 230, -390, dx + 410, 440);   // cam yansıması: çapraz ışık bandı yavaşça geçer
    for (const [p, a] of [[0, 0], [.41, 0], [.57, .054], [.575, .014], [.82, 0], [1, 0]]) bm.addColorStop(p, 'rgba(204,235,255,' + a + ')');
    x.fillStyle = bm; x.fillRect(-W / 2, -H / 2, W, H); }
  g.imageSmoothingEnabled = true; g.drawImage(KOD.bg, -W / 2, -H / 2, W, H);
  if (!T3){ g.restore(); g.setTransform(1, 0, 0, 1, 0, 0); return; }
  if (!KOD.cam){ KOD.cam = new T3.PerspectiveCamera(42, 1, 1, 10000); KOD.vec = new T3.Vector3(); }
  const cam = KOD.cam, vec = KOD.vec, dist = H * .5 / Math.tan(21 * Math.PI / 180) / z;
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.position.set(0, 0, dist); cam.updateMatrixWorld();
  const rot = new T3.Euler(-pitch, motion * (.105 + .046 * Math.cos(T * .33)), tilt, 'ZXY');
  const proj = (x, v) => { vec.set(x - center, focusY - v, 0).applyEuler(rot).project(cam); return [vec.x * W / 2, -vec.y * H / 2 + 57]; };
  const place = (x, v) => { const [a, b] = proj(x, v), [l, m] = proj(x + 580, v), [r, s] = proj(x, v + 100);
    g.setTransform(scale * (l - a) / 580, scale * (m - b) / 580, scale * (r - a) / 100, scale * (s - b) / 100, (a + W / 2) * scale, (b + H / 2) * scale); };
  const ink = k => mixHex(C[0][k], C[1][k], night);
  place(0, focusY); g.globalAlpha = .093; g.fillStyle = ink(1); g.fillRect(-4 * W, -38, 8 * W, 76); g.globalAlpha = 1;
  // sekme: bölümün dosyası
  const tab = (cur && cur.tab) || 'kod';
  place(0, -81); g.fillStyle = night > .5 ? accent + '22' : '#1d6cb617'; kodRR(-19, -25, tab.length * 17 + 45, 50, 8); g.fill();
  g.fillStyle = night > .5 ? accent : '#345f8c'; g.font = '500 27px ' + KOD_FONT; g.textBaseline = 'middle'; g.fillText(tab, 1, 0);
  for (let i = Math.max(0, Math.floor(y) - 9); i <= row; i++){
    const r = rows[i]; if (!r) continue;
    const dd = Math.abs(y - i), blur = dd < .71 ? 0 : dd < 1.67 ? 1.45 : dd < 2.63 ? 3 : dd < 4 ? 4.5 : 6, vis = Math.max(.13, 1 - dd * .17);
    place(0, i * KOD_STEP); g.globalAlpha = vis;
    if (r.bar){   // ilerleme satırı: müzik arası boyunca dolar
      const f = clamp((T - r.at) / Math.max(1, r.end - r.at), 0, 1);
      g.fillStyle = ink(2); g.font = '500 30px ' + KOD_FONT; g.fillText(r.keys[0][1].slice(1), 0, 0);
      for (let j = 0; j < 20; j++){ g.fillStyle = j / 20 < f ? (j > 15 ? ink(3) : ink(1)) : ink(5) + '48'; g.fillRect(189 + j * 17, -16, 11, 32); }
      g.fillStyle = f > .94 ? ink(3) : ink(0); g.fillText('%' + Math.round(f * 100), 556, 0); continue;
    }
    if (r.lang === 'commit') kodGit(r, i, rows, ink, sm, T);
    const str = state[i][0]; if (!str) continue;
    for (const mode of [0, 1]){
      const op = mode ? night : 1 - night; if (op < .003) continue;
      const sp = kodSprite(str, i, mode, blur, CS[mode]); g.globalAlpha = vis * op; g.drawImage(sp, -112, -50, sp.kw, 100);
    }
  }
  g.globalAlpha = 1;
  // imleç
  if (cur && !cur.bar){
    place(0, focusY); const x = state[row][0].length * KOD_CW;
    g.globalAlpha = .81 + .18 * Math.cos(13 * T); g.fillStyle = night > .5 ? accent : '#00baff'; const cc = g.fillStyle; g.globalAlpha *= .25; g.fillRect(x - 3, -34, 17.6, 68); g.globalAlpha = .81 + .18 * Math.cos(13 * T); g.fillStyle = cc;   // ışıma: gölge bulanıklığı yerine (telefonda pahalı)
    g.fillRect(x + 3, -28, 5.6, 56); g.globalAlpha = 1;
  }
  // konsepte özel canlı çizim
  if (cur && !cur.bar){ place(0, focusY + 109); kodWidget(LG, T, cur, state[row][0], night, ink, accent, edge, sm); }
  // otomatik tamamlama menüsü (yanlış kelime düzeltilirken)
  if (menu && T >= menu.start && T < menu.start + menu.d){
    const f = (T - menu.start) / menu.d, op = sm(f * 6) * (1 - sm((f - .9) * 10)), sel = Math.min(2, Math.floor(f * 4));
    place(center - 165, focusY + 56 + 15 * (1 - op));
    g.globalAlpha = op * .22; g.fillStyle = '#001c48'; kodRR(4, 12, 490, 192, 15); g.fill(); g.globalAlpha = op; g.fillStyle = night > .5 ? edge : '#fbfdff';   // gölge: bulanıklık yerine kaydırılmış koyu katman
    kodRR(0, 0, 490, 192, 13); g.fill();
    g.fillStyle = night > .5 ? accent : '#1472c9'; kodRR(8, 7 + sel * 59, 474, 59, 9); g.fill();
    g.font = '500 30px ' + KOD_FONT; menu.items.forEach((v, j) => { g.fillStyle = sel === j ? (night > .5 ? edge : '#fff') : ink(0); g.fillText(v, 29, 37 + j * 59); });
    g.globalAlpha = 1;
  }
  kodBSOD(T, rows, row, state, VW, VH);
  g.restore(); g.setTransform(1, 0, 0, 1, 0, 0);
}

/* ---------- konseptlere özel canlı çizimler (yazı satırının altında, eğik düzlemde) ----------
   commit: git ağacı (her satırın solunda düğüm, nakaratta dal ayrılıp birleşir) · bellek: dolan bellek çubuğu, dolunca kırmızı
   hata ve sarsıntı · adres: rota noktaları ve kaybolan hedef (×) · sorgu: sonuç tablosu (kayıt durumu değişir) · oturum: saat ve
   gün ışığı · basasar: sonsuzluk döngüsü · sinyal: sesle oynayan sinyal dalgası, satır sonunda kopar · taslak: mesaj kartı (söz
   kutuya yazılır, gönderilmez) · yeniden: başlatma yüzdesi, nakarat girişinde mavi ekran · gizli: sohbet balonları ve yazıyor… */
function kodWidget(lang, T, cur, str, night, ink, accent, edge, sm){
  if (!cur || cur.li < 0) return;
  const lw = lineWords[cur.li]; if (!lw) return;
  const t0 = lw[0].t - EARLY, t1 = lw[lw.length - 1].t + .6, u = T - t0, a = sm(u / .45) * (1 - sm((T - t1 - .4) / .5));
  if (a <= .01) return;
  const fill = (x, y, w, h, r, col) => { g.fillStyle = col; kodRR(x, y, w, h, r); g.fill(); };
  const msg = (s, x, y, size, col) => { g.font = '500 ' + size + 'px ' + KOD_FONT; g.fillStyle = col; g.fillText(s, x, y); };
  const card = night > .5 ? edge + 'cf' : '#ffffffce', tint = ink(1) + '26', prog = clamp((T - t0) / Math.max(.5, t1 - t0), 0, 1);
  const said = lw.filter(w => T >= w.t - EARLY).map(w => (w.raw || '').toLocaleLowerCase(UPL)).join(' ');
  g.globalAlpha = a * .94;
  if (lang === 'bellek'){
    const n = Math.min(24, Math.round(prog * 24) + cur.li % 6), full = n >= 22;
    msg('heap', 0, 0, 26, ink(5));
    for (let k = 0; k < 24; k++) fill(80 + k * 21 + (full ? Math.sin(T * 40 + k) * 2 : 0), -14, 15, 28, 3, k < n ? (k > 18 ? ink(3) : ink(1)) : ink(5) + '40');
    msg(full ? 'Error: Yer kalmadı.' : Math.round(n / 24 * 512) + ' MB', 80, 46, 24, full ? ink(3) : ink(0));
  } else if (lang === 'adres'){
    for (let k = 0; k < 32; k++){ const h = k / 31; fill(560 * h, 30 + 37 * Math.sin(8 * h + T), 8, 8, 4, h < prog ? ink(1) : tint); }
    msg('×', 569, 36 + 37 * Math.sin(8 + T) + Math.sin(T * 30) * (prog > .9 ? 3 : 0), 56, ink(3));
  } else if (lang === 'sorgu'){
    fill(0, -29, 595, 135, 9, card); msg('id   kayıt            durum', 19, 5, 26, ink(5)); fill(14, 34, 561, 2, 1, tint);
    const st = prog < .45 ? 'kayıtlı' : prog < .8 ? 'siliniyor' : 'korundu', last = said.split(' ').pop() || '';
    msg(String(cur.li + 1).padStart(2, '0') + '   ' + last.slice(0, 15).padEnd(17, ' ') + st, 19, 69, 26, prog < .8 ? ink(1) : ink(4));
  } else if (lang === 'oturum'){
    const mm = (17 + cur.li * 3) % 60, hh = 3 + Math.floor((17 + cur.li * 3) / 60);
    msg('> son düzenleme: ' + String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0'), 0, 10, 26, ink(5));
    fill(0, 34, 420, 6, 3, tint); fill(0, 34, 420 * prog, 6, 3, ink(3));
  } else if (lang === 'basasar'){
    g.lineWidth = 8;
    for (let l = 0; l < 2; l++){ g.beginPath(); g.strokeStyle = l ? ink(1) : tint;
      for (let k = 0; k <= 120; k++){ const th = 2 * Math.PI * (k / 120 + T * .42); g.lineTo(260 + 170 * Math.cos(th), 51 + 85 * Math.sin(2 * th)); if (l && k === 24) break; }
      g.stroke(); }
  } else if (lang === 'sinyal'){
    const lose = sm((prog - .75) / .25), lv = .6 + L.low * .9 + L.mid * .5;
    for (let l = 0; l < 60; l++){ const amp = (1 - lose) * lv * Math.abs(Math.sin(l * .36 - T * 5) * Math.cos(l * .82 + T * 2)), h = 4 + amp * 106; fill(l * 10, 46 - h / 2, 6, h, 3, l < 60 - 60 * lose ? ink(1) : ink(3)); }
  } else if (lang === 'taslak'){
    fill(-14, -30, 622, 181, 26, card); fill(9, -5, 55, 55, 28, tint); msg('S', 27, 24, 30, ink(1));
    msg('Sen', 82, 24, 28, ink(0)); msg('00:0' + (cur.li % 10), 465, 22, 24, ink(5)); fill(17, 68, 554, 62, 25, tint);
    const tx = said ? said.slice(-26) : 'Mesaj yaz…'; msg(tx, 44, 99, 29, said ? ink(0) : ink(5)); msg(prog > .92 ? '✕' : '↑', 504, 99, 38, prog > .92 ? ink(3) : ink(1));
  } else if (lang === 'yeniden'){
    msg(':( ' + Math.round(100 * sm(prog * 1.05)) + '%', 0, 38, 69, ink(1));
  } else if (lang === 'gizli'){
    const words = said.split(' ').filter(Boolean), me = cur.li % 2 === 1;
    if (words.length){ const tx = words.join(' ').slice(-30), w = Math.min(560, tx.length * 17 + 50), x = me ? 590 - w : 0;
      fill(x, -26, w, 58, 22, me ? ink(1) + '55' : card); msg(tx, x + 24, 4, 28, ink(0)); }
    if (prog < .97){ const x = me ? 0 : 520; fill(x, 46, 80, 38, 19, tint); for (let k = 0; k < 3; k++){ g.globalAlpha = a * (.35 + .6 * Math.max(0, Math.sin(T * 7 - k * .9))); fill(x + 16 + k * 19, 59, 11, 11, 6, ink(5)); } }
  }
  g.globalAlpha = 1;
}
// git ağacı: satırların solunda çizgi ve düğümler (nakarat satırları ayrı dalda)
function kodGit(r, i, rows, ink, sm, T){
  if (r.li < 0 && i < 2) return;
  const ch = r.li >= 0 && isChorusLi(r.li), nx = rows[i + 1], nch = nx && nx.li >= 0 && isChorusLi(nx.li), x = ch ? -20 : -50;
  g.strokeStyle = ink(2); g.lineWidth = 3; g.beginPath(); g.moveTo(x, -40); g.lineTo(nx ? (nch ? -20 : -50) : x, 40); g.stroke();
  if (ch){ g.strokeStyle = ink(2) + '66'; g.beginPath(); g.moveTo(-50, -40); g.lineTo(-50, 40); g.stroke(); }
  const pop = sm((T - r.at) / .3);
  g.fillStyle = ch ? ink(3) : ink(1); g.beginPath(); g.arc(x, 0, 10 * (.6 + .4 * pop), 0, 7); g.fill();
}
// mavi ekran (yeniden konsepti): "Bir sorun oluştu" anında gelir, bölüm bitene kadar kalır; sözler onarım adımları
// gibi yazılır (✓ biten satırlar, › yazılan satır), yüzde dolar, sonunda "yeniden başlatılıyor" ile normale döner
function kodBSOD(T, rows, row, state, VW, VH){
  if (!rows[row] || rows[row].lang !== 'yeniden') return;
  let s0 = row, s1 = row; while (s0 > 0 && rows[s0 - 1].lang === 'yeniden') s0--; while (s1 < rows.length - 1 && rows[s1 + 1].lang === 'yeniden') s1++;
  let tr = -1; for (let i = s0; i <= s1; i++){ const r = rows[i]; if (r.bar) continue; if (/^:\(/.test(r.raw || '') || (r.li >= 0 && isChorusLi(r.li))){ tr = i; break; } }
  if (tr < 0) tr = Math.min(s1, s0 + 2);
  const t0 = rows[tr].at - .25, tE = rows[s1 + 1] ? rows[s1 + 1].at : rows[s1].at + 5;
  if (T < t0 || T > tE + .7) return;
  const sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }, a = sm((T - t0) / .12) * (1 - sm((T - tE + .1) / .7));
  const m = Math.min(VW, VH), x0 = VW * (VW > VH ? .12 : .09), wMax = VW - 2 * x0, pr = clamp((T - t0) / Math.max(1, tE - .9 - t0), 0, 1), fin = T > tE - .9;
  g.setTransform(1, 0, 0, 1, 0, 0); if ('filter' in g) g.filter = 'none'; g.shadowBlur = 0; g.globalAlpha = a; g.fillStyle = '#0b5cd5'; g.fillRect(0, 0, VW, VH);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  const F = k => '500 ' + Math.round(m * k) + 'px ' + KOD_FONT, fit = (t, w) => { while (t.length > 1 && g.measureText(t).width > w) t = t.slice(1); return t; };
  let y = VH * .2; g.font = F(.14); g.fillText(fin ? ':)' : ':(', x0, y);
  y += m * .08; g.font = F(.034); g.fillText(fin ? 'Sorun giderildi. Yeniden başlatılıyor…' : 'Bir sorun oluştu. Sorun gideriliyor…', x0, y);
  y += m * .055; g.globalAlpha = a * .25; g.fillRect(x0, y, wMax, m * .012); g.globalAlpha = a; g.fillRect(x0, y, wMax * (fin ? 1 : pr), m * .012);
  g.font = F(.026); g.fillText(Math.round((fin ? 1 : pr) * 100) + '% tamamlandı', x0, y + m * .05);
  const ls = []; for (let i = tr; i <= s1 && i <= row; i++){ if (rows[i].bar || !state[i]) continue; const now = i === row && !fin, t = ((now ? state[i][0] : rows[i].raw) || '').replace(/^\s*(\[[^\]]*\]|:\(|>|#)\s*/, '').trim(); if (t) ls.push([t, now]); }
  y += m * .14; const lh = m * .058; g.font = F(.036);
  ls.slice(-5).forEach(([t, now], j, arr) => {
    g.globalAlpha = a * (now ? 1 : .45 + .4 * (j + 1) / arr.length);
    const pre = now ? '› ' : '✓ ', tx = pre + fit(t, wMax - g.measureText(pre).width);
    g.fillText(tx, x0, y + j * lh);
    if (now && Math.cos(T * 13) > 0) g.fillRect(x0 + g.measureText(tx).width + m * .008, y + j * lh - m * .03, m * .012, m * .036);
  });
  g.globalAlpha = a * .6; g.font = F(.02); g.fillText('DURDURMA KODU: KALP_YENIDEN_BASLAT', x0, VH - VH * .08);
  g.globalAlpha = 1;
}
