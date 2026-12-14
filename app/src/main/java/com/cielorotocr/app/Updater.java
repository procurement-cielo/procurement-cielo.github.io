package com.cielorotocr.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.net.Uri;
import androidx.core.content.FileProvider;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.ByteArrayOutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONObject;

/** Self-update: every few hours look at version.json; if there is a newer APK, download it quietly, then the app asks once to install it. */
final class Updater {
    private Updater() {}
    static final String INFO = "https://raw.githubusercontent.com/procurement-cielo/procurement-cielo.github.io/android-release/version.json";
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("upd", Context.MODE_PRIVATE); }
    private static File file(Context c) { File d = new File(c.getFilesDir(), "upd"); d.mkdirs(); return new File(d, "cieloroto.apk"); }

    static long current(Context c) {
        try { PackageInfo i = c.getPackageManager().getPackageInfo(c.getPackageName(), 0); return i.getLongVersionCode(); } catch (Exception e) { return 0; }
    }
    static boolean ready(Context c) { return p(c).getLong("vc", 0) > current(c) && file(c).isFile(); }
    static boolean shouldAsk(Context c) { return ready(c) && System.currentTimeMillis() > p(c).getLong("snooze", 0); }
    static void snooze(Context c, long ms) { p(c).edit().putLong("snooze", System.currentTimeMillis() + ms).apply(); }
    static String readyName(Context c) { return p(c).getString("vn", ""); }
    static String readyNotes(Context c) { return p(c).getString("notes", ""); }

    static void install(Context c) {
        try {
            Uri u = FileProvider.getUriForFile(c, "com.cielorotocr.app.fileprovider", file(c));
            c.startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(u, "application/vnd.android.package-archive")
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) { /* no installer */ }
    }

    /** Runs on a background worker. */
    static void check(Context c) {
        SharedPreferences sp = p(c);
        if (System.currentTimeMillis() - sp.getLong("checked", 0) < 6 * 3600_000L) return;
        sp.edit().putLong("checked", System.currentTimeMillis()).apply();
        try {
            JSONObject j = new JSONObject(get(INFO));
            long vc = j.optLong("vc"); long cur = current(c);
            if (vc <= cur) { file(c).delete(); sp.edit().remove("vc").apply(); return; }
            if (vc == sp.getLong("vc", 0) && file(c).isFile()) return;
            File tmp = new File(file(c).getPath() + ".part");
            HttpURLConnection h = (HttpURLConnection) new URL(j.getString("apk")).openConnection();
            h.setConnectTimeout(20000); h.setReadTimeout(60000);
            try (InputStream in = h.getInputStream(); FileOutputStream out = new FileOutputStream(tmp)) {
                byte[] b = new byte[16384]; int n; while ((n = in.read(b)) > 0) out.write(b, 0, n);
            } finally { h.disconnect(); }
            PackageInfo pi = c.getPackageManager().getPackageArchiveInfo(tmp.getPath(), 0);
            if (pi == null || !c.getPackageName().equals(pi.packageName) || pi.getLongVersionCode() != vc) { tmp.delete(); return; }
            if (!tmp.renameTo(file(c))) { tmp.delete(); return; }
            sp.edit().putLong("vc", vc).putString("vn", j.optString("vn")).putString("notes", j.optString("notas")).putLong("snooze", 0).apply();
        } catch (Exception e) { /* try again later */ }
    }

    static String get(String url) throws Exception {
        HttpURLConnection h = (HttpURLConnection) new URL(url).openConnection();
        h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setUseCaches(false);
        try (InputStream in = h.getInputStream()) {
            ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n);
            return o.toString("UTF-8");
        } finally { h.disconnect(); }
    }
}
