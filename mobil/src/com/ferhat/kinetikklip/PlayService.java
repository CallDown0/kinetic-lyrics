package com.ferhat.kinetikklip;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioPlaybackCaptureConfiguration;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.util.DisplayMetrics;
import android.view.WindowManager;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Handler;
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

import java.io.BufferedOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/* Müzik çalarken uygulamayı ayakta tutan ön plan hizmeti: bildirim, kilit ekranı ve kulaklık düğmeleri.
   Sesin kendisi sayfadaki çalardan gelir; burası yalnız durumu gösterir ve düğmeleri sayfaya iletir. */
public class PlayService extends Service {
    private static final String CH = "calma", A_TOGGLE = "kk.toggle", A_NEXT = "kk.next", A_UPDATE = "kk.update", A_CAPTURE = "kk.capture";
    private static final int NID = 7;

    // son bilinen durum (hizmet yeniden başlasa da buradan kurulur)
    static String title = "", artist = "", thumb = "";
    static boolean playing; static long pos, dur, at;
    static Bitmap art; static String artFor = "";

    private MediaSession session;
    private PowerManager.WakeLock wake;
    private boolean fg;

    /* ---------- video kaydı için telefonun çaldığı sesi yakalama (Android 10+) ----------
       Kullanıcı her kayıtta Android'in ekran kaydı iznini verir; yalnız ses alınır (ekran görüntüsü sayfadan gelir).
       Ham ses (44,1 kHz, stereo, 16 bit) dosyaya yazılır; kayıt bitince videoyla birleştirilir. */
    static final int CAP_RATE = 44100, CAP_CH = 2;
    static volatile boolean capRun, capArmed;   // capArmed: video kaydı başladığı an açılır (ses ve görüntü aynı anda başlar)
    static PlayService self;
    private MediaProjection proj;
    private AudioRecord arec;
    private Thread capThread;
    private boolean capType;
    /* Ekranın kendisi de kaydedilir (H.264 / MP4: her telefonda ve iPhone'da oynar). Kayıt recMark anında başlar. */
    static volatile boolean scrOn, audOn, scrDone;   // scrDone: son ekran kaydı düzgün kapandı
    private MediaRecorder scr;
    private VirtualDisplay vd;

    private MediaRecorder makeRecorder(File out, int w, int h) throws Exception {
        MediaRecorder r = Build.VERSION.SDK_INT >= 31 ? new MediaRecorder(this) : new MediaRecorder();
        try {
            r.setVideoSource(MediaRecorder.VideoSource.SURFACE);
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4);
            r.setVideoEncoder(MediaRecorder.VideoEncoder.H264);
            r.setVideoSize(w, h); r.setVideoFrameRate(30); r.setVideoEncodingBitRate(w >= 1000 ? 10000000 : 6000000);
            r.setOutputFile(out.getAbsolutePath());
            r.prepare();
            return r;
        } catch (Exception e) { try { r.release(); } catch (Throwable ignored) { } throw e; }
    }

    private void beginScreen(File out) throws Exception {
        DisplayMetrics dm = new DisplayMetrics();
        ((WindowManager) getSystemService(WINDOW_SERVICE)).getDefaultDisplay().getRealMetrics(dm);
        Exception last = null;
        for (int maxW : new int[]{1080, 720}) {
            float k = Math.min(1f, (float) maxW / Math.min(dm.widthPixels, dm.heightPixels));
            int w = Math.round(dm.widthPixels * k) & ~1, h = Math.round(dm.heightPixels * k) & ~1;
            try {
                out.delete(); scr = makeRecorder(out, w, h);
                vd = proj.createVirtualDisplay("kinetik-klip", w, h, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, scr.getSurface(), null, null);
                scrOn = true; return;
            } catch (Exception e) { last = e; try { if (scr != null) scr.release(); } catch (Throwable ignored) { } scr = null; }
        }
        throw last;
    }

    /* kayıt tam şu an başlar: ekran kaydı ve ses aynı anda */
    static void mark() {
        PlayService p = self;
        try { if (p != null && p.scr != null && scrOn) p.scr.start(); } catch (Throwable e) { scrOn = false; }
        capArmed = true;
    }

    static void startCapture(Context c, int code, Intent data, File out, File video, boolean audio) {
        Intent i = new Intent(c, PlayService.class).setAction(A_CAPTURE).putExtra("code", code).putExtra("data", data).putExtra("out", out.getAbsolutePath()).putExtra("audio", audio);
        if (video != null) i.putExtra("video", video.getAbsolutePath());
        if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
    }

    private void beginCapture(Intent i) {
        boolean ok = false;
        try {
            capType = true; show();   // izin: hizmet "ekran yansıtma" türüyle ön planda olmalı
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            proj = mpm.getMediaProjection(i.getIntExtra("code", 0), (Intent) i.getParcelableExtra("data"));
            if (proj == null) throw new IllegalStateException("izin yok");
            proj.registerCallback(new MediaProjection.Callback() { @Override public void onStop() { capRun = false; } }, new Handler(getMainLooper()));
            scrOn = false; audOn = false; capArmed = false;
            String vp = i.getStringExtra("video");
            if (vp != null) { try { beginScreen(new File(vp)); } catch (Throwable e) { scrOn = false; } }
            if (!i.getBooleanExtra("audio", true)) { if (!scrOn) throw new IllegalStateException("kayıt açılamadı"); MainActivity m0 = MainActivity.inst; if (m0 != null) m0.captureReady(true); return; }
            try {
            if (Build.VERSION.SDK_INT < 29) throw new IllegalStateException("eski Android: ses yakalanamaz");
            AudioPlaybackCaptureConfiguration cfg = new AudioPlaybackCaptureConfiguration.Builder(proj)
                .addMatchingUsage(AudioAttributes.USAGE_MEDIA).addMatchingUsage(AudioAttributes.USAGE_UNKNOWN).addMatchingUsage(AudioAttributes.USAGE_GAME).build();
            AudioFormat fmt = new AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(CAP_RATE).setChannelMask(AudioFormat.CHANNEL_IN_STEREO).build();
            int min = AudioRecord.getMinBufferSize(CAP_RATE, AudioFormat.CHANNEL_IN_STEREO, AudioFormat.ENCODING_PCM_16BIT);
            arec = new AudioRecord.Builder().setAudioFormat(fmt).setBufferSizeInBytes(Math.max(min * 4, 65536)).setAudioPlaybackCaptureConfig(cfg).build();
            if (arec.getState() != AudioRecord.STATE_INITIALIZED) throw new IllegalStateException("ses açılamadı");
            final File out = new File(i.getStringExtra("out"));
            final AudioRecord r = arec;
            capArmed = false; capRun = true;
            r.startRecording();
            capThread = new Thread(new Runnable() {
                @Override public void run() {
                    OutputStream o = null; byte[] buf = new byte[8192];
                    try {
                        o = new BufferedOutputStream(new FileOutputStream(out), 65536);
                        while (capRun) { int n = r.read(buf, 0, buf.length); if (n < 0) break; if (n > 0 && capArmed) o.write(buf, 0, n); }
                    } catch (Throwable ignored) { }
                    finally { try { if (o != null) o.close(); } catch (Throwable ignored) { } }
                }
            });
            capThread.start();
            audOn = true;
            } catch (Throwable e) { audOn = false; if (!scrOn) throw e; }   // ses açılamazsa ekran kaydı sessiz sürer
            ok = true;
        } catch (Throwable e) { endCapture(); }
        MainActivity m = MainActivity.inst; if (m != null) m.captureReady(ok);
    }

    /* yakalamayı bitirir; ses dosyası kapanana dek bekler (çağıran arka plan iş parçacığıdır) */
    void endCapture() {
        capRun = false; capArmed = false;
        if (scr != null) scrDone = false;
        try { if (scr != null) { try { if (scrOn) { scr.stop(); scrDone = true; } } catch (Throwable ignored) { } scr.release(); } } catch (Throwable ignored) { }
        scr = null; scrOn = false; audOn = false;
        try { if (vd != null) vd.release(); } catch (Throwable ignored) { }
        vd = null;
        try { if (capThread != null && capThread != Thread.currentThread()) capThread.join(2500); } catch (Throwable ignored) { }
        capThread = null;
        try { if (arec != null) { try { arec.stop(); } catch (Throwable ignored) { } arec.release(); } } catch (Throwable ignored) { }
        arec = null;
        try { if (proj != null) proj.stop(); } catch (Throwable ignored) { }
        proj = null;
        if (capType) { capType = false; new Handler(getMainLooper()).post(new Runnable() { @Override public void run() { show(); } }); }
    }

    static void update(Context c, String t, String a, String th, boolean pl, long p, long d) {
        title = t == null ? "" : t; artist = a == null ? "" : a; thumb = th == null ? "" : th;
        playing = pl; pos = p; dur = d; at = SystemClock.elapsedRealtime();
        try {
            Intent i = new Intent(c, PlayService.class).setAction(A_UPDATE);
            if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i); else c.startService(i);
        } catch (Throwable ignored) { }   // arka plandan başlatma kısıtı: hizmet zaten çalışıyorsa sorun olmaz
    }

    static void stop(Context c) {
        playing = false;
        try { c.stopService(new Intent(c, PlayService.class)); } catch (Throwable ignored) { }
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public void onCreate() {
        super.onCreate();
        self = this;
        try {
            NotificationManager nm = getSystemService(NotificationManager.class);
            NotificationChannel ch = new NotificationChannel(CH, "Çalan şarkı", NotificationManager.IMPORTANCE_LOW);
            ch.setShowBadge(false); ch.setSound(null, null);
            nm.createNotificationChannel(ch);
        } catch (Throwable ignored) { }
        try {
            session = new MediaSession(this, "KinetikKlip");
            session.setCallback(new MediaSession.Callback() {
                @Override public void onPlay() { cmd("play", 0); }
                @Override public void onPause() { cmd("pause", 0); }
                @Override public void onSkipToNext() { cmd("next", 0); }
                @Override public void onSkipToPrevious() { cmd("prev", 0); }
                @Override public void onSeekTo(long p) { cmd("seek", p); }
                @Override public void onStop() { cmd("pause", 0); }
            });
            session.setActive(true);
        } catch (Throwable ignored) { session = null; }
        try {
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            wake = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "KinetikKlip:calma");
            wake.setReferenceCounted(false);
        } catch (Throwable ignored) { }
    }

    private static void cmd(String c, long a) { MainActivity m = MainActivity.inst; if (m != null) m.mediaCmd(c, a); }

    @Override
    public int onStartCommand(Intent i, int flags, int id) {
        String a = i == null ? null : i.getAction();
        if (A_TOGGLE.equals(a)) cmd("toggle", 0);
        else if (A_NEXT.equals(a)) cmd("next", 0);
        if (A_CAPTURE.equals(a)) beginCapture(i); else show();
        if (!thumb.equals(artFor)) loadArt(thumb);
        return START_NOT_STICKY;
    }

    private PendingIntent svc(String action, int rc) {
        return PendingIntent.getService(this, rc, new Intent(this, PlayService.class).setAction(action), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private void show() {
        try {
            if (session != null) {
                MediaMetadata.Builder md = new MediaMetadata.Builder()
                    .putString(MediaMetadata.METADATA_KEY_TITLE, title)
                    .putString(MediaMetadata.METADATA_KEY_ARTIST, artist)
                    .putLong(MediaMetadata.METADATA_KEY_DURATION, dur > 0 ? dur : -1);
                if (art != null && thumb.equals(artFor)) md.putBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART, art);
                session.setMetadata(md.build());
                session.setPlaybackState(new PlaybackState.Builder()
                    .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_PLAY_PAUSE
                        | PlaybackState.ACTION_SKIP_TO_NEXT | PlaybackState.ACTION_SKIP_TO_PREVIOUS | PlaybackState.ACTION_SEEK_TO)
                    .setState(playing ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, pos, playing ? 1f : 0f, at)
                    .build());
            }
            Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT);
            Notification.Builder b = new Notification.Builder(this, CH)
                .setSmallIcon(R.drawable.ic_stat)
                .setContentTitle(title).setContentText(artist)
                .setContentIntent(PendingIntent.getActivity(this, 1, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE))
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setOnlyAlertOnce(true).setShowWhen(false).setOngoing(playing)
                .addAction(new Notification.Action.Builder(Icon.createWithResource(this, playing ? android.R.drawable.ic_media_pause : android.R.drawable.ic_media_play),
                    playing ? "Duraklat" : "Oynat", svc(A_TOGGLE, 2)).build())
                .addAction(new Notification.Action.Builder(Icon.createWithResource(this, android.R.drawable.ic_media_next), "Sonraki", svc(A_NEXT, 3)).build());
            Notification.MediaStyle st = new Notification.MediaStyle().setShowActionsInCompactView(0, 1);
            if (session != null) st.setMediaSession(session.getSessionToken());
            b.setStyle(st);
            if (art != null && thumb.equals(artFor)) b.setLargeIcon(art);
            Notification n = b.build();
            if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK | (capType ? ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION : 0)); else startForeground(NID, n);
            fg = true;
        } catch (Throwable e) {
            // ön plana geçilemedi (ör. arka plandan başlatma kısıtı): hizmet kendini kapatır, çalma sayfada sürer
            if (!fg) stopSelf();
        }
        try { if (wake != null) { if (playing) { if (!wake.isHeld()) wake.acquire(4 * 60 * 60 * 1000L); } else if (wake.isHeld()) wake.release(); } } catch (Throwable ignored) { }
    }

    private void loadArt(final String url) {
        artFor = url; art = null;
        if (url.isEmpty()) return;
        new Thread(new Runnable() {
            @Override public void run() {
                HttpURLConnection c = null;
                try {
                    URL u = new URL(url);
                    if (!"https".equals(u.getProtocol()) || !MainActivity.imageHost(u.getHost())) return;
                    c = (HttpURLConnection) u.openConnection();
                    c.setConnectTimeout(8000); c.setReadTimeout(10000);
                    c.setRequestProperty("User-Agent", MainActivity.UA);
                    if (c.getResponseCode() != 200) return;
                    byte[] b = MainActivity.readAll(c.getInputStream());
                    final Bitmap bm = BitmapFactory.decodeByteArray(b, 0, b.length);
                    if (bm == null || !url.equals(artFor)) return;
                    new android.os.Handler(getMainLooper()).post(new Runnable() { @Override public void run() { if (url.equals(artFor)) { art = bm; show(); } } });
                } catch (Throwable ignored) { }
                finally { if (c != null) c.disconnect(); }
            }
        }).start();
    }

    @Override
    public void onTaskRemoved(Intent root) { stopSelf(); super.onTaskRemoved(root); }

    @Override
    public void onDestroy() {
        endCapture(); if (self == this) self = null;
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Throwable ignored) { }
        try { if (session != null) { session.setActive(false); session.release(); } } catch (Throwable ignored) { }
        try { stopForeground(true); } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
