package com.ferhat.kinetikklip;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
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
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* Kinetik Klip: motor ve arayüz uygulamanın içindeki sayfada (assets/app) çalışır.
   Sayfa gerçek bir https adresinden açılmış gibi sunulur (YouTube çaları geçerli bir kaynak adresi ister);
   YouTube Music istekleri ve kapak resimleri KKNative köprüsünden gider. */
public class MainActivity extends Activity {
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/app/index.html";
    private static final String YTM = "https://music.youtube.com/youtubei/v1/";
    private static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
    private static final int BG = Color.parseColor("#0E0F12");

    private WebView web;
    private final ExecutorService io = Executors.newFixedThreadPool(4);

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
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
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
            Uri u = r.getUrl();
            if (!HOST.equals(u.getHost())) return null;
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

    private static byte[] readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384]; int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return out.toByteArray();
    }

    private void done(final String id, final int status, final String text) {
        runOnUiThread(new Runnable() {
            @Override public void run() {
                if (web == null) return;
                web.evaluateJavascript("window.KKN&&window.KKN.done(" + JSONObject.quote(id) + "," + status + "," + JSONObject.quote(text) + ")", null);
            }
        });
    }

    private static boolean imageHost(String h) {
        return h != null && (h.endsWith(".ytimg.com") || h.endsWith(".googleusercontent.com") || h.endsWith(".ggpht.com"));
    }

    private class Bridge {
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
    }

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
        io.shutdownNow();
        if (web != null) { web.loadUrl("about:blank"); web.destroy(); web = null; }
        super.onDestroy();
    }
}
