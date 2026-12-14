package com.cielorotocr.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.security.SecureRandom;
import org.json.JSONObject;

/** Widget token (random, made on first run) and the last snapshot read from the service. */
final class Store {
    private Store() {}
    private static SharedPreferences p(Context c) { return c.getSharedPreferences("wg", Context.MODE_PRIVATE); }

    static synchronized String token(Context c) {
        String t = p(c).getString("tok", null);
        if (t == null) {
            String a = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
            SecureRandom r = new SecureRandom(); StringBuilder b = new StringBuilder();
            for (int i = 0; i < 40; i++) b.append(a.charAt(r.nextInt(a.length())));
            t = b.toString(); p(c).edit().putString("tok", t).apply();
        }
        return t;
    }
    static void save(Context c, String json) { p(c).edit().putString("d", json).putLong("got", System.currentTimeMillis()).apply(); }
    static long got(Context c) { return p(c).getLong("got", 0); }
    static JSONObject data(Context c) {
        try { String s = p(c).getString("d", null); if (s == null) return null; JSONObject o = new JSONObject(s); return o.has("v") ? o : null; }
        catch (Exception e) { return null; }
    }
}
