package com.ferhat.kinetikklip;

import android.Manifest;
import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.media.MediaCodec;
import android.media.MediaCodecInfo;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMuxer;
import android.media.MediaRecorder;
import android.graphics.Canvas;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.SystemClock;
import android.view.PixelCopy;
import android.view.Surface;
import android.media.audiofx.Visualizer;
import android.media.projection.MediaProjectionManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowManager;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* Kinetik Klip: motor ve arayüz uygulamanın içindeki sayfada (assets/app) çalışır.
   Sayfa gerçek bir https adresinden açılmış gibi sunulur (YouTube çaları geçerli bir kaynak adresi ister).
   KKNative köprüsü: YouTube Music istekleri, kapak resmi, bildirim/kilit ekranı durumu, telefonun çaldığı sesin
   spektrumu (Visualizer) ve kaydedilen videonun Filmler klasörüne yazılması. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/app/index.html";
    private static final String YTM = "https://music.youtube.com/youtubei/v1/";
    static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
    private static final int BG = Color.parseColor("#0E0F12");
    private static final int REQ_AUDIO = 11, REQ_NOTIF = 12, REQ_STORE = 13, REQ_REC_AUDIO = 14, REQ_PROJ = 15, REQ_FILE = 16;
    private android.webkit.ValueCallback<Uri[]> fileCb;

    static MainActivity inst;          // bildirim düğmeleri sayfaya buradan ulaşır
    private BgWebView web;
    private final ExecutorService io = Executors.newFixedThreadPool(4);
    private boolean front = true;

    /* Uygulama arka plandayken de sayfa "görünür" sayılır: müzik çalarken sayfa uykuya alınmaz, YouTube çaları durmaz */
    static class BgWebView extends WebView {
        boolean keep;
        BgWebView(Activity a) { super(a); }
        @Override protected void onWindowVisibilityChanged(int v) { super.onWindowVisibilityChanged(keep ? View.VISIBLE : v); }
    }

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        inst = this;
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new BgWebView(this);
        web.setBackgroundColor(BG);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        setContentView(web);
        immersive();

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setSupportZoom(false);
        s.setSupportMultipleWindows(false);
        s.setTextZoom(100);

        CookieManager cm = CookieManager.getInstance();
        cm.setAcceptCookie(true);
        cm.setAcceptThirdPartyCookies(web, true);

        web.addJavascriptInterface(new Bridge(), "KKNative");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new WebChromeClient() {
            @Override public Bitmap getDefaultVideoPoster() { return Bitmap.createBitmap(1, 1, Bitmap.Config.ARGB_8888); }
            // ayarlardaki fotoğraf seçimi: telefonun galeri/dosya seçicisi açılır
            @Override public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<Uri[]> cb, FileChooserParams fp) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { Intent i = new Intent(Intent.ACTION_GET_CONTENT); i.addCategory(Intent.CATEGORY_OPENABLE); i.setType("image/*");
                    startActivityForResult(Intent.createChooser(i, "Fotoğraf seç"), REQ_FILE); return true; }
                catch (Throwable e) { fileCb = null; return false; }
            }
        });
        web.loadUrl(HOME);
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
            | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }

    @Override
    public void onWindowFocusChanged(boolean has) { super.onWindowFocusChanged(has); if (has) immersive(); }

    void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    /* bildirim / kilit ekranı / kulaklık düğmesi → sayfa */
    void mediaCmd(String cmd, long arg) { js("window.KKN&&window.KKN.cmd&&window.KKN.cmd(" + JSONObject.quote(cmd) + "," + arg + ")"); }

    @Override
    protected void onStart() {
        super.onStart();
        front = true; js("window.KKN&&window.KKN.bg&&window.KKN.bg(false)");
        if (vizWanted) vizStart();
    }

    @Override
    protected void onStop() {
        front = false; js("window.KKN&&window.KKN.bg&&window.KKN.bg(true)");
        vizStop();      // arka planda görüntü yok: ses okunmaz
        super.onStop();
    }

    private static String mime(String p) {
        if (p.endsWith(".html")) return "text/html";
        if (p.endsWith(".js")) return "application/javascript";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".css")) return "text/css";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".jpg")) return "image/jpeg";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    private class Client extends WebViewClient {
        /* sayfanın çizim süreci çökerse (çoğunlukla video kaydında bellek yetmez) uygulama kapanmasın: kayıt durur, sayfa yeniden açılır */
        @Override
        public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {
            try { appRun = false; appRelease(); } catch (Throwable ignored) { }
            try { getSharedPreferences("kk", MODE_PRIVATE).edit().putString("cokme", (d != null && d.didCrash() ? "çöktü" : "bellek yetmedi") + (appUsed ? " · kayıt sırasında" : "")).apply(); } catch (Throwable ignored) { }
            try { if (web != null){ ((android.view.ViewGroup) web.getParent()).removeView(web); web.destroy(); web = null; } } catch (Throwable ignored) { }
            try { recreate(); } catch (Throwable ignored) { }
            return true;
        }
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) {
                String up = u.getPath();
                if (!r.isForMainFrame() && "GET".equals(r.getMethod()) && "https".equals(u.getScheme()) && up != null && up.startsWith("/embed/")
                    && ("www.youtube.com".equals(u.getHost()) || "www.youtube-nocookie.com".equals(u.getHost()))) return tapEmbed(r);
                return null;
            }
            String p = u.getPath() == null ? "" : u.getPath();
            if (p.startsWith("/app/") && !p.contains("..")) {
                try {
                    InputStream in = getAssets().open(p.substring(1));
                    return new WebResourceResponse(mime(p), "utf-8", in);
                } catch (Exception ignored) { }
            }
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
            if (!r.isForMainFrame()) return false;          // gömülü YouTube çaları kendi çerçevesinde kalır
            return !HOST.equals(r.getUrl().getHost());      // ana sayfa uygulamadan dışarı çıkmaz
        }
    }

    /* Gömülü çaların sayfası uygulama tarafından indirilir ve içine küçük bir betik eklenir: video kaydı sırasında çaların sesi
       doğrudan çalardan okunur (Android'in ekran kaydı izni gerekmez). Bir şey ters giderse sayfa olağan yoldan yüklenir. */
    private static final String TAP_JS = "(function(){if(window.__kkTap)return;window.__kkTap=1;var ctx,src,node,on=false;"
        + "function setup(){var N=window.KKNative,v=document.querySelector('video');if(!N||!N.tapPcm||!v)return 0;"
        + "if(src&&src.mediaElement===v)return 1;var u=v.currentSrc||v.src||'';if(u.indexOf('blob:')!==0)return 0;"
        + "try{ctx=ctx||new AudioContext({sampleRate:44100});src=ctx.createMediaElementSource(v);src.connect(ctx.destination);"
        + "node=ctx.createScriptProcessor(4096,2,2);var z=ctx.createGain();z.gain.value=0;src.connect(node);node.connect(z);z.connect(ctx.destination);"
        + "node.onaudioprocess=function(e){if(!on)return;var a=e.inputBuffer.getChannelData(0),b=e.inputBuffer.numberOfChannels>1?e.inputBuffer.getChannelData(1):a,n=a.length,o=new Uint8Array(n*4),i,x,y,s='';"
        + "for(i=0;i<n;i++){x=Math.max(-1,Math.min(1,a[i]))*32767|0;y=Math.max(-1,Math.min(1,b[i]))*32767|0;o[i*4]=x&255;o[i*4+1]=x>>8&255;o[i*4+2]=y&255;o[i*4+3]=y>>8&255;}"
        + "for(i=0;i<o.length;i+=8192)s+=String.fromCharCode.apply(null,o.subarray(i,i+8192));try{if(N.tapPcmAt)N.tapPcmAt(btoa(s),v.currentTime-n/ctx.sampleRate);else N.tapPcm(btoa(s));}catch(_){}};return 1;}catch(_){return 0;}}"
        + "window.addEventListener('message',function(e){var d=e.data;if(d==='kk-tap-prep'){var ok=setup();try{if(ctx)ctx.resume();}catch(_){}"
        + "try{parent.postMessage({kkTap:ok},'*');}catch(_){}}else if(d==='kk-tap-go'){on=!!src;}else if(d==='kk-tap-off'){on=false;}});})();";

    private WebResourceResponse tapEmbed(WebResourceRequest r) {
        HttpURLConnection c = null;
        try {
            String url = r.getUrl().toString();
            c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(8000); c.setReadTimeout(12000); c.setInstanceFollowRedirects(false);
            boolean ref = false;
            Map<String, String> rh = r.getRequestHeaders();
            if (rh != null) for (Map.Entry<String, String> e : rh.entrySet()) {
                String k = e.getKey(); if (k == null || k.equalsIgnoreCase("Accept-Encoding") || k.equalsIgnoreCase("Cookie")) continue;
                if (k.equalsIgnoreCase("Referer")) ref = true;
                c.setRequestProperty(k, e.getValue());
            }
            if (!ref) c.setRequestProperty("Referer", "https://" + HOST + "/");
            String ck = CookieManager.getInstance().getCookie(url);
            if (ck != null && !ck.isEmpty()) c.setRequestProperty("Cookie", ck);
            if (c.getResponseCode() != 200) return null;
            String ct = c.getContentType();
            if (ct == null || !ct.startsWith("text/html")) return null;
            String html = new String(readAll(c.getInputStream()), "UTF-8");
            int at = html.indexOf("<head>");
            if (at < 0) return null;
            html = html.substring(0, at + 6) + "<script>" + TAP_JS + "</script>" + html.substring(at + 6);
            Map<String, String> out = new HashMap<>();
            for (Map.Entry<String, java.util.List<String>> e : c.getHeaderFields().entrySet()) {
                String k = e.getKey(); if (k == null || e.getValue() == null) continue;
                if (k.equalsIgnoreCase("Set-Cookie")) { for (String v : e.getValue()) CookieManager.getInstance().setCookie(url, v); continue; }
                String lk = k.toLowerCase();
                if (lk.startsWith("content-security-policy") || lk.equals("content-encoding") || lk.equals("content-length") || lk.equals("transfer-encoding") || lk.equals("content-type")) continue;
                if (!e.getValue().isEmpty()) out.put(k, e.getValue().get(0));
            }
            return new WebResourceResponse("text/html", "utf-8", 200, "OK", out, new ByteArrayInputStream(html.getBytes("UTF-8")));
        } catch (Throwable e) { return null; }
        finally { if (c != null) c.disconnect(); }
    }

    /* çalardan okunan ham ses (44,1 kHz, stereo, 16 bit) kayıt boyunca dosyaya eklenir */
    private OutputStream tapOut; private volatile long tapBytes;
    private synchronized void tapOpen() { tapClose(); tapBytes = 0; tapT0 = -1; try { pcmFile().delete(); tapOut = new java.io.BufferedOutputStream(new FileOutputStream(pcmFile()), 65536); } catch (Throwable e) { tapOut = null; } }
    private synchronized void tapWrite(byte[] b) { if (tapOut == null) return; try { tapOut.write(b); tapBytes += b.length; } catch (Throwable ignored) { } }
    /* zamanlı yazım: her parça şarkıdaki yerine konur; boşluk sessizlikle doldurulur, üst üste binen kısım atlanır
       (yoğun anlarda parça kaçarsa ses kaymasın ve sonraki ses öne kaymasın) */
    private volatile double tapT0 = -1;
    private synchronized void tapWriteAt(byte[] b, double t) {
        if (tapOut == null) return;
        if (tapT0 < 0) tapT0 = t;
        long want = Math.round((t - tapT0) * 44100.0) * 4L, have = tapBytes;
        try {
            if (want > have + 4096) { long pad = Math.min(want - have, 44100L * 4 * 3); byte[] z = new byte[8192]; while (pad > 0) { int k = (int) Math.min(z.length, pad); tapOut.write(z, 0, k); tapBytes += k; pad -= k; } }
            else if (want < have - 4096) { int skip = (int) Math.min(b.length, have - want); skip -= skip % 4; if (skip >= b.length) return; tapOut.write(b, skip, b.length - skip); tapBytes += b.length - skip; return; }
            tapOut.write(b); tapBytes += b.length;
        } catch (Throwable ignored) { }
    }
    private synchronized void tapClose() { try { if (tapOut != null) tapOut.close(); } catch (Throwable ignored) { } tapOut = null; }

    static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384]; int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return out.toByteArray();
    }

    private void done(final String id, final int status, final String text) {
        js("window.KKN&&window.KKN.done(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(text) + ")");
    }

    static boolean imageHost(String h) {
        return h != null && (h.endsWith(".ytimg.com") || h.endsWith(".googleusercontent.com") || h.endsWith(".ggpht.com"));
    }

    private boolean granted(String perm) { return checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED; }

    /* ---------- telefonun çaldığı sesin spektrumu ---------- */
    private Visualizer viz;
    private boolean vizWanted;
    private final int[] bandLo = new int[65];

    private void vizStart() {
        if (viz != null || !front) return;
        if (!granted(Manifest.permission.RECORD_AUDIO)) { requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_AUDIO); return; }
        try {
            final Visualizer v = new Visualizer(0);   // 0: cihazın çıkış karışımı (gömülü çaların sesi dahil)
            v.setEnabled(false);
            int size = Math.min(1024, Visualizer.getCaptureSizeRange()[1]);
            v.setCaptureSize(size);
            try { v.setScalingMode(Visualizer.SCALING_MODE_NORMALIZED); } catch (Exception ignored) { }
            final int bins = size / 2;
            final double hzPerBin = v.getSamplingRate() / 1000.0 / size;
            // 64 bant, 40 Hz – 16 kHz arası logaritmik (motorun beklediği sıra: pesten tize)
            for (int b = 0; b <= 64; b++) {
                double f = 40 * Math.pow(16000 / 40.0, b / 64.0);
                bandLo[b] = Math.max(1, Math.min(bins - 1, (int) Math.round(f / hzPerBin)));
            }
            v.setDataCaptureListener(new Visualizer.OnDataCaptureListener() {
                @Override public void onWaveFormDataCapture(Visualizer x, byte[] w, int rate) { }
                @Override public void onFftDataCapture(Visualizer x, byte[] fft, int rate) {
                    StringBuilder sb = new StringBuilder(260);
                    for (int b = 0; b < 64; b++) {
                        int lo = bandLo[b], hi = Math.max(lo + 1, bandLo[b + 1]);
                        double m = 0;
                        for (int k = lo; k < hi && 2 * k + 1 < fft.length; k++) m = Math.max(m, Math.hypot(fft[2 * k], fft[2 * k + 1]));
                        int val = (int) Math.min(255, m * 2.2);
                        if (b > 0) sb.append(',');
                        sb.append(val);
                    }
                    js("window.KKN&&window.KKN.audio&&window.KKN.audio('" + sb + "')");
                }
            }, Math.min(Visualizer.getMaxCaptureRate(), 20000), false, true);
            v.setEnabled(true);
            viz = v;
            js("window.KKN&&window.KKN.audioState&&window.KKN.audioState(1)");
        } catch (Throwable e) {
            vizStop();
            js("window.KKN&&window.KKN.audioState&&window.KKN.audioState(0)");
        }
    }

    private void vizStop() {
        try { if (viz != null) { viz.setEnabled(false); viz.release(); } } catch (Throwable ignored) { }
        viz = null;
    }

    /* ---------- video dosyası ----------
       Sayfa videoyu parça parça yollar; parçalar önce uygulamanın önbelleğine yazılır. Kayıt bitince telefonun çaldığı
       ses yakalandıysa videoyla birleştirilir (MP4 + AAC), sonra dosya Filmler / Kinetik Klip'e kopyalanır. */
    private final Map<String, OutputStream> saveOut = new HashMap<>();
    private final Map<String, String[]> saveInfo = new HashMap<>();   // tanıtıcı → {ad, tür}
    private final Map<String, Uri> saveUri = new HashMap<>();
    private int saveSeq = 0;
    private Runnable afterStore;
    private String recId;             // ses yakalama isteğinin sayfadaki kimliği (izin sonucu bekleniyor)
    private volatile boolean capOn;   // bu kayıtta ses yakalanıyor

    private File recDir() { File d = new File(getCacheDir(), "kayit"); d.mkdirs(); return d; }
    private File pcmFile() { return new File(recDir(), "ses.pcm"); }
    private File scrFile() { return new File(recDir(), "ekran.mp4"); }
    private boolean wantScreen, wantAudio = true;   // bu kayıtta ekranın kendisi de kaydedilecek mi; ses istenmiş mi

    private void saveBegin(String id, String name, String type) {
        try {
            String h = "s" + (++saveSeq);
            OutputStream out = new FileOutputStream(new File(recDir(), h + ".video"));
            synchronized (saveOut) { saveOut.put(h, out); saveInfo.put(h, new String[]{name.replaceAll("[^A-Za-z0-9._-]", "_"), type != null && type.startsWith("video/") ? type : "video/mp4"}); }
            done(id, 200, h);
        } catch (Throwable e) { done(id, 500, ""); }
    }

    private Uri publish(File f, String name, String type) throws Exception {
        ContentValues cv = new ContentValues();
        cv.put(MediaStore.Video.Media.DISPLAY_NAME, name);
        cv.put(MediaStore.Video.Media.MIME_TYPE, type);
        if (Build.VERSION.SDK_INT >= 29) {
            cv.put(MediaStore.Video.Media.RELATIVE_PATH, Environment.DIRECTORY_MOVIES + "/Kinetik Klip");
            cv.put(MediaStore.Video.Media.IS_PENDING, 1);
        } else {
            File dir = new File(Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_MOVIES), "Kinetik Klip");
            if (!dir.exists() && !dir.mkdirs()) throw new IllegalStateException("klasör açılamadı");
            cv.put(MediaStore.Video.Media.DATA, new File(dir, name).getAbsolutePath());
        }
        Uri uri = getContentResolver().insert(MediaStore.Video.Media.EXTERNAL_CONTENT_URI, cv);
        if (uri == null) throw new IllegalStateException("kayıt açılamadı");
        try {
            OutputStream out = getContentResolver().openOutputStream(uri); InputStream in = new FileInputStream(f);
            byte[] buf = new byte[65536]; int n;
            try { while ((n = in.read(buf)) > 0) out.write(buf, 0, n); } finally { in.close(); out.close(); }
            if (Build.VERSION.SDK_INT >= 29) { ContentValues d = new ContentValues(); d.put(MediaStore.Video.Media.IS_PENDING, 0); getContentResolver().update(uri, d, null, null); }
            return uri;
        } catch (Exception e) { try { getContentResolver().delete(uri, null, null); } catch (Throwable ignored) { } throw e; }
    }

    /* Dosyayı telefonun kendi oynatıcısıyla açmayı dener: açılıyorsa "genişlik x yükseklik, süre" döner, açılmıyorsa null */
    private static String playable(File f) {
        android.media.MediaPlayer mp = new android.media.MediaPlayer();
        try {
            mp.setDataSource(f.getAbsolutePath()); mp.prepare();
            int d = mp.getDuration(), w = mp.getVideoWidth(), h = mp.getVideoHeight();
            return d > 300 && w > 0 && h > 0 ? w + "x" + h + ", " + Math.round(d / 1000f) + " sn" : null;
        } catch (Throwable e) { return null; }
        finally { try { mp.release(); } catch (Throwable ignored) { } }
    }

    /* ---------- uygulama içi video kaydı ----------
       Ekran kaydı kullanılmaz: uygulamanın kendi penceresi kare kare kopyalanıp (PixelCopy) H.264 / MP4 olarak sıkıştırılır.
       Bildirimler, durum çubuğu ve başka uygulamalar videoya girmez. Müzik ayrıca yakalanır ve kayıt bitince eklenir. */
    private MediaRecorder appRec; private Surface appSurf; private Bitmap appBmp; private HandlerThread appTh;
    private volatile boolean appRun; private boolean appPending, appUsed, appDone;

    private boolean appPrepare() {
        appRelease(); appUsed = true; appDone = false;
        if (Build.VERSION.SDK_INT < 26) return false;
        try {
            View d = getWindow().getDecorView(); int vw = d.getWidth(), vh = d.getHeight();
            if (vw < 16 || vh < 16) return false;
            for (int maxW : new int[]{1080, 720}) {
                float k = Math.min(1f, (float) maxW / Math.min(vw, vh));
                int w = Math.round(vw * k) & ~1, h = Math.round(vh * k) & ~1;
                MediaRecorder r = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
                try {
                    scrFile().delete();
                    r.setVideoSource(MediaRecorder.VideoSource.SURFACE);
                    r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
                    r.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
                    r.setVideoSize(w, h); r.setVideoFrameRate(30); r.setVideoEncodingBitRate(w >= 1000 ? 10000000 : 6000000);
                    r.setOutputFile(scrFile().getAbsolutePath());
                    r.prepare();
                    appRec = r; appSurf = r.getSurface(); appBmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
                    return true;
                } catch (Throwable e) { try { r.release(); } catch (Throwable ignored) { } }
            }
        } catch (Throwable ignored) { }
        return false;
    }

    /* kayıt tam şu an başlar: pencere saniyede 30 kez kopyalanıp sıkıştırıcıya çizilir */
    private void appStart() {
        if (appRec == null || appRun || Build.VERSION.SDK_INT < 26) return;
        try { appRec.start(); } catch (Throwable e) { appRelease(); return; }
        appRun = true;
        appTh = new HandlerThread("kk-kayit"); appTh.start();
        final Handler h = new Handler(appTh.getLooper());
        final Bitmap bmp = appBmp; final Surface sf = appSurf;
        h.post(new Runnable() {
            @Override public void run() {
                if (!appRun) return;
                final Runnable me = this; final long next = SystemClock.uptimeMillis() + 33;
                try {
                    PixelCopy.request(getWindow(), bmp, new PixelCopy.OnPixelCopyFinishedListener() {
                        @Override public void onPixelCopyFinished(int res) {
                            if (!appRun) return;
                            if (res == PixelCopy.SUCCESS) {
                                try {
                                    bmp.setPixel(0, 0, bmp.getPixel(0, 0));   // çizim önbelleği yeni kareyi görsün
                                    Canvas c = sf.lockHardwareCanvas();
                                    try { c.drawBitmap(bmp, 0, 0, null); } finally { sf.unlockCanvasAndPost(c); }
                                } catch (Throwable ignored) { }
                            }
                            h.postAtTime(me, next);
                        }
                    }, h);
                } catch (Throwable e) { h.postAtTime(me, next); }
            }
        });
    }

    /* kaydı kapatır (çağıran arka plan iş parçacığıdır); appDone: dosya düzgün kapandı */
    private void appStop() {
        boolean was = appRun; appRun = false;
        try { if (appTh != null) { appTh.quitSafely(); appTh.join(4000); } } catch (Throwable ignored) { }
        appTh = null;
        if (appRec != null && was) { try { appRec.stop(); appDone = true; } catch (Throwable ignored) { } }
        appRelease();
    }

    private void appRelease() {
        appRun = false;
        try { if (appRec != null) appRec.release(); } catch (Throwable ignored) { }
        appRec = null; appSurf = null;
        appBmp = null;   // geri dönüştürülmez: bekleyen bir pencere kopyası yarıda kalırsa çökme olurdu; çöp toplayıcı temizler
    }

    /* ses yakalama hazır (ya da olmadı): sayfaya haber ver */
    void captureReady(boolean ok) {
        if (appPending) {   // uygulama içi kayıt: ses olsa da olmasa da görüntü kaydedilir
            appPending = false; capOn = ok && PlayService.audOn;
            String id0 = recId; recId = null; boolean v = appPrepare();
            if (!v) stopCapture();
            if (id0 != null) done(id0, v ? 200 : 0, v ? "v" + (capOn ? "a" : "") : "kayıt açılamadı");
            return;
        }
 capOn = ok && PlayService.audOn; String id = recId; recId = null; if (id != null) done(id, ok ? 200 : 0, ok ? (PlayService.scrOn ? "v" : "") + (PlayService.audOn ? "a" : "") : ""); }

    private void stopCapture() {
        capOn = false;
        try { PlayService p = PlayService.self; if (p != null) p.endCapture(); } catch (Throwable ignored) { }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        super.onActivityResult(req, res, data);
        if (req == REQ_FILE) {
            if (fileCb != null) { Uri u = res == RESULT_OK && data != null ? data.getData() : null; fileCb.onReceiveValue(u != null ? new Uri[]{u} : null); fileCb = null; }
            return;
        }
        if (req != REQ_PROJ) return;
        if (res != RESULT_OK || data == null) { captureReady(false); return; }
        try { pcmFile().delete(); scrFile().delete(); PlayService.startCapture(this, res, data, pcmFile(), wantScreen ? scrFile() : null, wantAudio && granted(Manifest.permission.RECORD_AUDIO)); }
        catch (Throwable e) { captureReady(false); }
    }

    private void askProjection() {
        try {
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            startActivityForResult(mpm.createScreenCaptureIntent(), REQ_PROJ);
        } catch (Throwable e) { captureReady(false); }
    }

    /* Ham sesi AAC'ye çevirip videonun yanına koyar (video yeniden sıkıştırılmaz) */
    private static void mux(File video, File pcm, File out) throws Exception {
        MediaExtractor ex = new MediaExtractor(); MediaCodec enc = null; MediaMuxer mx = null;
        try {
            ex.setDataSource(video.getAbsolutePath());
            int vt = -1; MediaFormat vf = null;
            for (int t = 0; t < ex.getTrackCount(); t++) { MediaFormat f = ex.getTrackFormat(t); String m = f.getString(MediaFormat.KEY_MIME); if (m != null && m.startsWith("video/")) { vt = t; vf = f; break; } }
            if (vt < 0) throw new IllegalStateException("video izi yok");
            ex.selectTrack(vt);

            // ses: bütün ham ses belleğe AAC olarak kodlanır (bir dakikalık kayıt ~1 MB)
            MediaFormat af = MediaFormat.createAudioFormat("audio/mp4a-latm", PlayService.CAP_RATE, PlayService.CAP_CH);
            af.setInteger(MediaFormat.KEY_AAC_PROFILE, MediaCodecInfo.CodecProfileLevel.AACObjectLC);
            af.setInteger(MediaFormat.KEY_BIT_RATE, 160000);
            af.setInteger(MediaFormat.KEY_MAX_INPUT_SIZE, 16384);
            enc = MediaCodec.createEncoderByType("audio/mp4a-latm");
            enc.configure(af, null, null, MediaCodec.CONFIGURE_FLAG_ENCODE); enc.start();
            ArrayList<byte[]> aData = new ArrayList<>(); ArrayList<long[]> aMeta = new ArrayList<>(); MediaFormat aOut = null;
            InputStream in = new FileInputStream(pcm);
            try {
                MediaCodec.BufferInfo bi = new MediaCodec.BufferInfo(); byte[] buf = new byte[8192];
                long fed = 0; boolean eosIn = false, eosOut = false; final int frame = 2 * PlayService.CAP_CH;
                while (!eosOut) {
                    if (!eosIn) {
                        int ix = enc.dequeueInputBuffer(10000);
                        if (ix >= 0) {
                            ByteBuffer ib = enc.getInputBuffer(ix); int want = Math.min(buf.length, ib.capacity()) / frame * frame, n = in.read(buf, 0, want);
                            long pts = fed / frame * 1000000L / PlayService.CAP_RATE;
                            if (n <= 0) { enc.queueInputBuffer(ix, 0, 0, pts, MediaCodec.BUFFER_FLAG_END_OF_STREAM); eosIn = true; }
                            else { ib.clear(); ib.put(buf, 0, n); enc.queueInputBuffer(ix, 0, n, pts, 0); fed += n; }
                        }
                    }
                    int ox = enc.dequeueOutputBuffer(bi, 10000);
                    if (ox == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) aOut = enc.getOutputFormat();
                    else if (ox >= 0) {
                        if ((bi.flags & MediaCodec.BUFFER_FLAG_CODEC_CONFIG) == 0 && bi.size > 0) {
                            ByteBuffer ob = enc.getOutputBuffer(ox); byte[] d = new byte[bi.size]; ob.position(bi.offset); ob.get(d);
                            aData.add(d); aMeta.add(new long[]{bi.presentationTimeUs, bi.flags});
                        }
                        if ((bi.flags & MediaCodec.BUFFER_FLAG_END_OF_STREAM) != 0) eosOut = true;
                        enc.releaseOutputBuffer(ox, false);
                    }
                }
            } finally { in.close(); }
            if (aOut == null || aData.isEmpty()) throw new IllegalStateException("ses kodlanamadı");

            mx = new MediaMuxer(out.getAbsolutePath(), MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4);
            int vOut = mx.addTrack(vf), aTrack = mx.addTrack(aOut);
            mx.start();
            int cap = 4 * 1024 * 1024; try { cap = Math.max(cap, vf.getInteger(MediaFormat.KEY_MAX_INPUT_SIZE)); } catch (Throwable ignored) { }
            ByteBuffer vb = ByteBuffer.allocate(cap); MediaCodec.BufferInfo vi = new MediaCodec.BufferInfo(); long first = -1;
            MediaCodec.BufferInfo ai = new MediaCodec.BufferInfo(); int k = 0; boolean vEnd = false;
            while (!vEnd || k < aData.size()) {   // ses ve görüntü örnekleri zaman sırasıyla iç içe yazılır (her oynatıcı sorunsuz açsın)
                long vt2 = Long.MAX_VALUE; int n = -1;
                if (!vEnd) { n = ex.readSampleData(vb, 0); if (n < 0) vEnd = true; else { long t = ex.getSampleTime(); if (first < 0) first = t; vt2 = Math.max(0, t - first); } }
                long at2 = k < aData.size() ? aMeta.get(k)[0] : Long.MAX_VALUE;
                if (!vEnd && vt2 <= at2) {
                    vi.set(0, n, vt2, (ex.getSampleFlags() & MediaExtractor.SAMPLE_FLAG_SYNC) != 0 ? MediaCodec.BUFFER_FLAG_KEY_FRAME : 0);
                    mx.writeSampleData(vOut, vb, vi); ex.advance();
                } else if (k < aData.size()) {
                    byte[] d = aData.get(k); long[] m = aMeta.get(k); k++;
                    ai.set(0, d.length, m[0], (int) m[1] & ~MediaCodec.BUFFER_FLAG_END_OF_STREAM);
                    mx.writeSampleData(aTrack, ByteBuffer.wrap(d), ai);
                }
            }
            mx.stop();
        } finally {
            try { if (enc != null) { enc.stop(); enc.release(); } } catch (Throwable ignored) { }
            try { if (mx != null) mx.release(); } catch (Throwable ignored) { }
            try { ex.release(); } catch (Throwable ignored) { }
        }
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] res) {
        boolean ok = res.length > 0 && res[0] == PackageManager.PERMISSION_GRANTED;
        if (code == REQ_AUDIO) {
            if (ok) vizStart(); else { vizWanted = false; js("window.KKN&&window.KKN.audioState&&window.KKN.audioState(0)"); }
        } else if (code == REQ_REC_AUDIO) {
            if (ok || wantScreen) askProjection(); else captureReady(false);
        } else if (code == REQ_STORE) {
            Runnable r = afterStore; afterStore = null;
            if (r != null) { if (ok) r.run(); else js("window.KKN&&window.KKN.storeDenied&&window.KKN.storeDenied()"); }
        }
    }

    private class Bridge {
        /* son çökme notu (varsa bir kez döner) */
        @JavascriptInterface
        public String cokme() { try { android.content.SharedPreferences p = getSharedPreferences("kk", MODE_PRIVATE); String v = p.getString("cokme", ""); p.edit().remove("cokme").apply(); return v; } catch (Throwable e) { return ""; } }
        /* YouTube Music iç arayüzüne istek (yalnız bu adres): arama, radyo, sözler */
        @JavascriptInterface
        public void post(final String id, final String url, final String body) {
            if (url == null || !url.startsWith(YTM)) { done(id, 0, ""); return; }
            io.execute(new Runnable() {
                @Override public void run() {
                    HttpURLConnection c = null;
                    try {
                        c = (HttpURLConnection) new URL(url).openConnection();
                        c.setConnectTimeout(10000); c.setReadTimeout(15000);
                        c.setRequestMethod("POST"); c.setDoOutput(true);
                        c.setRequestProperty("Content-Type", "application/json");
                        c.setRequestProperty("User-Agent", UA);
                        c.setRequestProperty("Origin", "https://music.youtube.com");
                        c.setRequestProperty("Accept-Language", "tr-TR,tr;q=0.9");
                        OutputStream o = c.getOutputStream();
                        o.write((body == null ? "" : body).getBytes(StandardCharsets.UTF_8)); o.close();
                        int st = c.getResponseCode();
                        InputStream in = st >= 400 ? c.getErrorStream() : c.getInputStream();
                        String text = in == null ? "" : new String(readAll(in), StandardCharsets.UTF_8);
                        done(id, st, text);
                    } catch (Exception e) { done(id, 0, ""); }
                    finally { if (c != null) c.disconnect(); }
                }
            });
        }

        /* Kapak resmi: tema renkleri için veri adresi olarak döner (yalnız YouTube'un resim sunucuları) */
        @JavascriptInterface
        public void image(final String id, final String url) {
            io.execute(new Runnable() {
                @Override public void run() {
                    HttpURLConnection c = null;
                    try {
                        URL u = new URL(url);
                        if (!"https".equals(u.getProtocol()) || !imageHost(u.getHost())) { done(id, 0, ""); return; }
                        c = (HttpURLConnection) u.openConnection();
                        c.setConnectTimeout(8000); c.setReadTimeout(10000);
                        c.setRequestProperty("User-Agent", UA);
                        int st = c.getResponseCode();
                        if (st != 200) { done(id, st, ""); return; }
                        String type = c.getContentType(); if (type == null || !type.startsWith("image/")) type = "image/jpeg";
                        int sc = type.indexOf(';'); if (sc > 0) type = type.substring(0, sc);
                        byte[] b = readAll(c.getInputStream());
                        if (b.length > 2000000) { done(id, 0, ""); return; }
                        done(id, 200, "data:" + type + ";base64," + Base64.encodeToString(b, Base64.NO_WRAP));
                    } catch (Exception e) { done(id, 0, ""); }
                    finally { if (c != null) c.disconnect(); }
                }
            });
        }

        /* Çalan şarkı ve durum: bildirim, kilit ekranı ve arka planda çalma (boş metin: çalan şarkı yok) */
        @JavascriptInterface
        public void media(final String json) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        if (json == null || json.isEmpty()) { if (web != null) web.keep = false; PlayService.stop(MainActivity.this); return; }
                        JSONObject o = new JSONObject(json);
                        boolean playing = o.optBoolean("playing");
                        if (web != null) web.keep = true;   // şarkı yüklüyken sayfa arka planda da çalışır (sıradaki şarkıya geçebilsin)
                        if (playing && Build.VERSION.SDK_INT >= 33 && !granted(Manifest.permission.POST_NOTIFICATIONS) && !askedNotif) {
                            askedNotif = true; requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF);
                        }
                        PlayService.update(MainActivity.this, o.optString("title"), o.optString("artist"), o.optString("thumb"), playing, o.optLong("pos"), o.optLong("dur"));
                    } catch (Throwable ignored) { }
                }
            });
        }

        /* Telefonun çaldığı sesin spektrumunu aç/kapat (ilk seferde mikrofon izni istenir) */
        @JavascriptInterface
        public void audio(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override public void run() { vizWanted = on; if (on) vizStart(); else vizStop(); }
            });
        }

        /* Video dosyası: başlat → parçalar → bitir */
        @JavascriptInterface
        public void saveBegin(final String id, final String name, final String type) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (Build.VERSION.SDK_INT < 29 && !granted(Manifest.permission.WRITE_EXTERNAL_STORAGE)) {
                        afterStore = new Runnable() { @Override public void run() { saveBegin(id, name, type); } };
                        requestPermissions(new String[]{Manifest.permission.WRITE_EXTERNAL_STORAGE}, REQ_STORE);
                        io.execute(new Runnable() { @Override public void run() {           // izin reddedilirse sayfa beklemesin
                            try { Thread.sleep(12000); } catch (InterruptedException ignored) { }
                            if (afterStore != null) { afterStore = null; done(id, 403, ""); }
                        } });
                        return;
                    }
                    MainActivity.this.saveBegin(id, name, type);
                }
            });
        }

        @JavascriptInterface
        public void saveChunk(final String id, final String h, final String b64) {
            io.execute(new Runnable() {
                @Override public void run() {
                    try {
                        OutputStream out; synchronized (saveOut) { out = saveOut.get(h); }
                        if (out == null) { done(id, 404, ""); return; }
                        synchronized (out) { out.write(Base64.decode(b64, Base64.DEFAULT)); }
                        done(id, 200, "");
                    } catch (Throwable e) { done(id, 500, ""); }
                }
            });
        }

        @JavascriptInterface
        public void saveEnd(final String id, final String h, final boolean keep) {
            io.execute(new Runnable() {
                @Override public void run() {
                    OutputStream out; String[] info;
                    synchronized (saveOut) { out = saveOut.remove(h); info = saveInfo.remove(h); }
                    File video = new File(recDir(), h + ".video"), mixed = new File(recDir(), h + ".mp4");
                    tapClose();
                    boolean hadAudio = capOn || pcmFile().length() > 20000;   // kare kare render: ses çalardan ya da seçilen dosyadan önceden yazıldı
                    stopCapture();
                    try {
                        if (out != null) synchronized (out) { out.flush(); out.close(); }
                        if (!keep || info == null) { done(id, keep ? 404 : 200, ""); return; }
                        File fin = video; int withAudio = 0;
                        if (hadAudio && info[1].contains("mp4") && pcmFile().length() > 20000) {
                            try { mux(video, pcmFile(), mixed); if (mixed.length() > 2000) { fin = mixed; withAudio = 1; } } catch (Throwable ignored) { }   // birleştirilemezse video sessiz kaydedilir
                        }
                        String pi = playable(fin); if (pi == null && fin == mixed) { fin = video; withAudio = 0; pi = playable(video); }
                        Uri uri = publish(fin, info[0], info[1]);
                        synchronized (saveOut) { saveUri.put(h, uri); }
                        done(id, 200, h + "|" + withAudio + "|" + (pi == null ? "x" : pi));
                    } catch (Throwable e) { done(id, 500, ""); }
                    finally { video.delete(); mixed.delete(); pcmFile().delete(); }
                }
            });
        }

        /* Video kaydı için telefonun çaldığı sesi yakalamaya başla: mikrofon izni ve Android'in ekran kaydı izni istenir.
           Sonuç KKN.done ile döner (200: ses yakalanıyor; 0: olmadı, video sessiz kaydedilir). */
        @JavascriptInterface
        public void recAudio(final String id) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (Build.VERSION.SDK_INT < 29 || recId != null) { done(id, 0, ""); return; }
                    recId = id; wantScreen = false; wantAudio = true;
                    if (!granted(Manifest.permission.RECORD_AUDIO)) requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_REC_AUDIO);
                    else askProjection();
                }
            });
        }

        /* Video kaydı tam şu an başladı: ses bu andan itibaren dosyaya yazılır */
        @JavascriptInterface
        public void tapBegin() { tapOpen(); }
        /* gömülü çaların çerçevesinden gelir: bir parça ham ses ve şarkıdaki başlangıç anı (sn) */
        @JavascriptInterface
        public void tapPcmAt(String b64, double t) { if (tapOut == null || b64 == null || b64.length() > 400000) return; try { tapWriteAt(Base64.decode(b64, Base64.DEFAULT), t); } catch (Throwable ignored) { } }
        /* sesin videodaki sıfır anı (şarkıda sn): ilk parça bundan sonra gelirse arası sessizlikle doldurulur */
        @JavascriptInterface
        public void tapOrigin(double t) { tapT0 = t; }
        /* gömülü çaların çerçevesinden gelir: bir parça ham ses */
        @JavascriptInterface
        public void tapPcm(String b64) { if (tapOut == null || b64 == null || b64.length() > 400000) return; try { tapWrite(Base64.decode(b64, Base64.DEFAULT)); } catch (Throwable ignored) { } }

        @JavascriptInterface
        public void recMark() { PlayService.mark(); runOnUiThread(new Runnable() { @Override public void run() { appStart(); } }); }

        /* Uygulama içi kayda hazırlan (ekran kaydı kullanılmaz). Müzik istenirse yalnız ses için Android'in izni sorulur.
           Sonuç KKN.done ile döner: 200 ve metinde "v" (görüntü hazır), "a" (ses yakalanıyor); 0: olmadı. */
        @JavascriptInterface
        public void recApp(final String id, final boolean audio) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (recId != null) { done(id, 0, "önceki istek sürüyor"); return; }
                    if (Build.VERSION.SDK_INT < 26) { done(id, 0, "eski Android"); return; }
                    recId = id; appPending = true; wantScreen = false; wantAudio = true;
                    if (!audio || Build.VERSION.SDK_INT < 29) { captureReady(false); return; }
                    if (!granted(Manifest.permission.RECORD_AUDIO)) requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_REC_AUDIO);
                    else askProjection();
                }
            });
        }

        /* Ekranın kendisini (ve istenirse müziği) kaydetmeye hazırlan: Android'in ekran kaydı izni istenir.
           Sonuç KKN.done ile döner: 200 ve metinde "v" (ekran kaydediliyor), "a" (ses yakalanıyor); 0: olmadı. */
        @JavascriptInterface
        public void recScreen(final String id, final boolean audio) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    if (recId != null) { done(id, 0, "önceki istek sürüyor"); return; }
                    recId = id; wantScreen = true; wantAudio = audio && Build.VERSION.SDK_INT >= 29;
                    if (wantAudio && !granted(Manifest.permission.RECORD_AUDIO)) requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, REQ_REC_AUDIO);
                    else askProjection();
                }
            });
        }

        /* Sorun bildirirken işe yarar: telefonun modeli ve Android sürümü */
        @JavascriptInterface
        public String cihaz() { return Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE; }

        /* Ekran kaydını bitir, sesi ekle, galeriye kaydet. Sonuç: 200 ve "tutamak|sesli(0/1)" */
        @JavascriptInterface
        public void recFinish(final String id, final String name) {
            io.execute(new Runnable() {
                @Override public void run() {
                    tapClose(); boolean hadAudio = capOn || tapBytes > 20000; tapBytes = 0; final boolean app = appUsed; appUsed = false;
                    if (app) appStop();
                    stopCapture();
                    File video = scrFile(), mixed = new File(recDir(), "ekran-sesli.mp4");
                    try {
                        if (video.length() < 2000 || !(app ? appDone : PlayService.scrDone)) { done(id, 500, "kayıt boş kaldı"); return; }
                        String info = playable(video);
                        if (info == null) { done(id, 500, "kaydedilen dosya telefonda açılamadı"); return; }
                        File fin = video; int withAudio = 0;
                        if (hadAudio && pcmFile().length() > 20000) {
                            try { mux(video, pcmFile(), mixed); String i2 = mixed.length() > 2000 ? playable(mixed) : null; if (i2 != null) { fin = mixed; withAudio = 1; info = i2; } } catch (Throwable ignored) { }   // sesli dosya açılmıyorsa sessiz olan kaydedilir
                        }
                        String h = "s" + (++saveSeq);
                        Uri uri = publish(fin, name.replaceAll("[^A-Za-z0-9._-]", "_"), "video/mp4");
                        synchronized (saveOut) { saveUri.put(h, uri); }
                        done(id, 200, h + "|" + withAudio + "|" + info);
                    } catch (Throwable e) { done(id, 500, String.valueOf(e.getMessage())); }
                    finally { video.delete(); mixed.delete(); pcmFile().delete(); }
                }
            });
        }

        /* Kayıt kaydedilmeden bitti: ses yakalamayı bırak */
        @JavascriptInterface
        public void recStop() { io.execute(new Runnable() { @Override public void run() { tapClose(); tapBytes = 0; if (appUsed) { appUsed = false; appStop(); scrFile().delete(); } stopCapture(); pcmFile().delete(); } }); }

        /* Kaydedilen videoyu paylaşım menüsüne ver */
        @JavascriptInterface
        public void share(final String h) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        Uri uri; synchronized (saveOut) { uri = saveUri.get(h); }
                        if (uri == null) return;
                        Intent i = new Intent(Intent.ACTION_SEND);
                        i.setType("video/*");
                        i.putExtra(Intent.EXTRA_STREAM, uri);
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(i, "Videoyu paylaş"));
                    } catch (Throwable ignored) { }
                }
            });
        }
    }
    private boolean askedNotif;

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        // açık panel ya da klavye varsa sayfa kapatır; yoksa uygulama arka plana geçer (müzik kesilmez)
        web.evaluateJavascript("window.KKBack?window.KKBack():false", new ValueCallback<String>() {
            @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); }
        });
    }

    @Override
    protected void onDestroy() {
        if (inst == this) inst = null;
        stopCapture();
        PlayService.stop(this);
        vizStop();
        io.shutdownNow();
        if (web != null) { web.loadUrl("about:blank"); web.destroy(); web = null; }
        super.onDestroy();
    }
}
