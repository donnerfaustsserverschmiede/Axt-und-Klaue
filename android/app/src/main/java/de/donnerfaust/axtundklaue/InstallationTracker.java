package de.donnerfaust.axtundklaue;

import android.content.Context;
import android.content.SharedPreferences;
import android.os.SystemClock;
import org.json.JSONObject;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.io.OutputStream;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;

/** One anonymous event for an installation made since tracking began. */
final class InstallationTracker {
    private static final long TRACKING_START = 1797469825000L;
    private static final long RETRY_INTERVAL = 5 * 60 * 1000L;
    private static final String ENDPOINT = "https://axt-und-klaue.donnergardfollowers.workers.dev/api/installations";
    private static final AtomicBoolean busy = new AtomicBoolean(false);
    private static long lastAttempt = -RETRY_INTERVAL;

    static synchronized void register(Context context) {
        Context app = context.getApplicationContext();
        SharedPreferences prefs = app.getSharedPreferences("axt_installation", Context.MODE_PRIVATE);
        if (prefs.getBoolean("reported", false) || prefs.getBoolean("preexisting", false)) return;
        try {
            // Updating a pre-existing installation must not be a new installation.
            if (app.getPackageManager().getPackageInfo(app.getPackageName(), 0).firstInstallTime < TRACKING_START) {
                prefs.edit().putBoolean("preexisting", true).apply();
                return;
            }
        } catch (Exception e) { return; }
        long now = SystemClock.elapsedRealtime();
        if (now - lastAttempt < RETRY_INTERVAL || !busy.compareAndSet(false,true)) return;
        String id = prefs.getString("id", null);
        if (id == null) {
            id = UUID.randomUUID().toString();
            if (!prefs.edit().putString("id", id).commit()) { busy.set(false); return; }
        }
        lastAttempt = now;
        final String installationId = id;
        new Thread(() -> {
            HttpURLConnection conn = null;
            try {
                byte[] json = new JSONObject().put("installationId",installationId).toString().getBytes(StandardCharsets.UTF_8);
                conn = (HttpURLConnection)new URL(ENDPOINT).openConnection();
                conn.setInstanceFollowRedirects(false);
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setRequestMethod("POST");
                conn.setRequestProperty("Content-Type","application/json");
                conn.setDoOutput(true);
                conn.setFixedLengthStreamingMode(json.length);
                try (OutputStream out = conn.getOutputStream()) { out.write(json); }
                if (conn.getResponseCode() == 200) prefs.edit().putBoolean("reported",true).apply();
            } catch (Exception ignored) {
                // Retry the same ID after reconnecting; never generate a fresh ID for a failed request.
            } finally { if (conn != null) conn.disconnect(); busy.set(false); }
        }, "axt-installation-registration").start();
    }
}
