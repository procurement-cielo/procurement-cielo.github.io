package com.cielorotocr.app;

import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/** Turns the snapshot into widget rows: today's meetings, tomorrow's meetings, then my Gotero tasks. */
final class Rows {
    static final Locale ES = new Locale("es", "CR");

    static final class Row {
        boolean head; String t = "", m = "", time = "", right = ""; boolean over, ev;
        String k, v, url;
    }
    static final class Sum { int tasks, over, today, meet; }

    static String dayLabel(String due, LocalDate td) {
        if (due == null || due.isEmpty()) return "";
        try {
            LocalDate d = LocalDate.parse(due);
            if (d.isBefore(td)) return "Vencida";
            if (d.equals(td)) return "Hoy";
            if (d.equals(td.plusDays(1))) return "Mañana";
            return d.getDayOfWeek().getDisplayName(TextStyle.SHORT, ES).replace(".", "") + " " + d.getDayOfMonth();
        } catch (Exception e) { return due; }
    }

    /** Snapshot from app 7.23 (no panels yet): turn its tasks and meetings into the "hoy" panel. */
    static JSONObject legacyHoy(JSONObject o) {
        try {
            Sum sum = new Sum(); List<Row> L = build(o, sum); JSONArray rows = new JSONArray();
            for (Row r : L) {
                JSONObject x = new JSONObject();
                if (r.head) x.put("h", r.t);
                else {
                    x.put("t", r.t); x.put("m", r.m); x.put("r", r.right); if (r.ev) x.put("time", r.time); else x.put("dot", r.over ? "over" : "ok");
                    if (r.over) x.put("rc", "over"); if (r.url != null) { x.put("url", r.url); x.put("rc", "hi"); } else if (r.k != null) x.put("go", "?" + r.k + "=" + r.v);
                }
                rows.put(x);
            }
            LocalDate td = LocalDate.now();
            StringBuilder b = new StringBuilder();
            if (sum.over > 0) b.append(sum.over).append(sum.over == 1 ? " vencida · " : " vencidas · ");
            b.append(sum.today).append(" para hoy");
            if (sum.meet > 0) b.append(" · ").append(sum.meet).append(sum.meet == 1 ? " reunión" : " reuniones");
            JSONObject p = new JSONObject();
            p.put("t", "Hoy · " + td.getDayOfWeek().getDisplayName(TextStyle.FULL, ES) + " " + td.getDayOfMonth());
            p.put("s", b.toString()); p.put("open", "#tareas"); p.put("rows", rows); p.put("empty", "Nada pendiente para hoy.");
            p.put("add", new JSONObject().put("dlg", "task"));
            return p;
        } catch (Exception e) { return null; }
    }

    static List<Row> build(JSONObject o, Sum sum) {
        List<Row> out = new ArrayList<>();
        if (o == null) return out;
        LocalDate td = LocalDate.now(); String tds = td.toString(), tms = td.plusDays(1).toString();
        long now = System.currentTimeMillis();
        JSONArray ev = o.optJSONArray("ev"), tk = o.optJSONArray("tasks");
        for (int pass = 0; pass < 2; pass++) {
            String day = pass == 0 ? tds : tms; List<Row> L = new ArrayList<>();
            for (int i = 0; ev != null && i < ev.length(); i++) {
                JSONObject e = ev.optJSONObject(i); if (e == null || !day.equals(e.optString("day"))) continue;
                if (pass == 0 && !e.optBoolean("all") && e.optLong("end") > 0 && e.optLong("end") < now) continue;
                Row r = new Row(); r.ev = true; r.t = e.optString("t"); r.time = e.optBoolean("all") ? "Todo el día" : e.optString("time");
                String j = e.optString("join"); if (j.startsWith("https://")) { r.url = j; r.right = "Unirse"; }
                L.add(r); if (pass == 1 && L.size() >= 4) break;
            }
            if (!L.isEmpty()) {
                Row h = new Row(); h.head = true; h.t = pass == 0 ? "Reuniones de hoy" : "Mañana"; out.add(h); out.addAll(L);
                if (pass == 0 && sum != null) sum.meet = L.size();
            }
        }
        List<Row> T = new ArrayList<>();
        for (int i = 0; tk != null && i < tk.length(); i++) {
            JSONObject t = tk.optJSONObject(i); if (t == null) continue;
            Row r = new Row(); r.t = t.optString("t"); String due = t.optString("due");
            r.right = dayLabel(due, td);
            String tm = t.optString("time"); if (!tm.isEmpty() && "Hoy".equals(r.right)) r.right = tm;
            r.over = !due.isEmpty() && due.compareTo(tds) < 0;
            r.m = t.optString("pj"); r.k = "wgt"; r.v = t.optString("id");
            T.add(r);
            if (sum != null) { sum.tasks++; if (r.over) sum.over++; if (!due.isEmpty() && due.compareTo(tds) <= 0) sum.today++; }
        }
        if (!T.isEmpty()) { Row h = new Row(); h.head = true; h.t = "Gotero · mis tareas"; out.add(h); out.addAll(T); }
        return out;
    }
}
