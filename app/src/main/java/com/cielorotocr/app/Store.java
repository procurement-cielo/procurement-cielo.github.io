package com.cielorotocr.app;

import android.content.Context;
import android.content.SharedPreferences;
import java.security.SecureRandom;
import org.json.JSONArray;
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
    /** Quick-adds made without signal: sent by Fetch when there is network again. */
    static synchronized void outboxAdd(Context c, JSONObject it) {
        try { JSONArray a = new JSONArray(p(c).getString("out", "[]")); a.put(it); p(c).edit().putString("out", a.toString()).apply(); } catch (Exception e) {}
    }
    static synchronized JSONArray outboxTake(Context c) {
        try { JSONArray a = new JSONArray(p(c).getString("out", "[]")); p(c).edit().remove("out").apply(); return a; } catch (Exception e) { return new JSONArray(); }
    }
    /** Background opacity of one widget, 0–100 (default 95, as before). */
    static int opacity(Context c, int id) { SharedPreferences sp = p(c); return sp.getInt("op_" + id, sp.getInt("op_all", 95)); }
    static void setOpacity(Context c, int id, int op, boolean all) {
        SharedPreferences.Editor e = p(c).edit();
        if (all) { for (String k : p(c).getAll().keySet()) if (k.startsWith("op_")) e.remove(k); e.putInt("op_all", op); }
        else e.putInt("op_" + id, op);
        e.apply();
    }
    static JSONObject data(Context c) {
        try { String s = p(c).getString("d", null); if (s == null) return null; JSONObject o = new JSONObject(s); return o.has("v") ? o : null; }
        catch (Exception e) { return null; }
    }
}
