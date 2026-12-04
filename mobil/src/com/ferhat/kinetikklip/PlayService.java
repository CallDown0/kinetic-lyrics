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
import android.media.MediaMetadata;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import android.os.SystemClock;

import java.net.HttpURLConnection;
import java.net.URL;

/* Müzik çalarken uygulamayı ayakta tutan ön plan hizmeti: bildirim, kilit ekranı ve kulaklık düğmeleri.
   Sesin kendisi sayfadaki çalardan gelir; burası yalnız durumu gösterir ve düğmeleri sayfaya iletir. */
public class PlayService extends Service {
    private static final String CH = "calma", A_TOGGLE = "kk.toggle", A_NEXT = "kk.next", A_UPDATE = "kk.update";
    private static final int NID = 7;

    // son bilinen durum (hizmet yeniden başlasa da buradan kurulur)
    static String title = "", artist = "", thumb = "";
    static boolean playing; static long pos, dur, at;
    static Bitmap art; static String artFor = "";

    private MediaSession session;
    private PowerManager.WakeLock wake;
    private boolean fg;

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
        show();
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
            if (Build.VERSION.SDK_INT >= 29) startForeground(NID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK); else startForeground(NID, n);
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
        try { if (wake != null && wake.isHeld()) wake.release(); } catch (Throwable ignored) { }
        try { if (session != null) { session.setActive(false); session.release(); } } catch (Throwable ignored) { }
        try { stopForeground(true); } catch (Throwable ignored) { }
        super.onDestroy();
    }
}
