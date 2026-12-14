package com.cielorotocr.app;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** Draws the rows of one panel: headers, normal rows, big buttons (Captura rápida) and progress bars. */
public class WidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) { return new F(getApplicationContext(), intent.getStringExtra("key")); }

    static final class F implements RemoteViewsFactory {
        final Context c; final String key; List<JSONObject> L = new ArrayList<>(); boolean big;
        F(Context c, String key) { this.c = c; this.key = key == null ? "hoy" : key; }
        public void onCreate() {}
        public void onDataSetChanged() {
            List<JSONObject> out = new ArrayList<>();
            JSONObject p = Panel.panel(c, key);
            if (p == null && "hoy".equals(key)) { JSONObject o = Store.data(c); if (o != null) p = Rows.legacyHoy(o); }
            big = p != null && p.optInt("big") == 1;
            JSONArray a = p == null ? null : p.optJSONArray("rows");
            long now = System.currentTimeMillis();
            for (int i = 0; a != null && i < a.length(); i++) {
                JSONObject r = a.optJSONObject(i); if (r == null) continue;
                if (r.optLong("end") > 0 && r.optLong("end") < now) continue;
                out.add(r);
            }
            // drop headers left with nothing under them
            List<JSONObject> clean = new ArrayList<>();
            for (int i = 0; i < out.size(); i++) {
                boolean h = out.get(i).has("h");
                if (h && (i + 1 >= out.size() || out.get(i + 1).has("h"))) continue;
                clean.add(out.get(i));
            }
            L = clean;
        }
        public void onDestroy() {}
        public int getCount() { return L.size(); }
        public RemoteViews getLoadingView() { return null; }
        public int getViewTypeCount() { return 3; }
        public long getItemId(int i) { return i; }
        public boolean hasStableIds() { return false; }
        int color(String rc) { return c.getColor("over".equals(rc) ? R.color.terra : "hi".equals(rc) ? R.color.bone : R.color.mist); }

        public RemoteViews getViewAt(int i) {
            if (i >= L.size()) return null;
            JSONObject r = L.get(i);
            if (r.has("h")) { RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.row_head); v.setTextViewText(R.id.h, r.optString("h")); return v; }
            RemoteViews v;
            if (big) {
                v = new RemoteViews(c.getPackageName(), R.layout.row_big);
                v.setTextViewText(R.id.t, r.optString("t"));
                setOpt(v, R.id.m, r.optString("m"));
            } else {
                v = new RemoteViews(c.getPackageName(), R.layout.row);
                v.setTextViewText(R.id.t, r.optString("t"));
                setOpt(v, R.id.m, r.optString("m"));
                v.setTextViewText(R.id.r, r.optString("r"));
                v.setTextColor(R.id.r, color(r.optString("rc")));
                String time = r.optString("time"), dot = r.optString("dot");
                if (!time.isEmpty()) { v.setViewVisibility(R.id.time, View.VISIBLE); v.setTextViewText(R.id.time, time); } else v.setViewVisibility(R.id.time, View.GONE);
                if (!dot.isEmpty() && time.isEmpty()) { v.setViewVisibility(R.id.dot, View.VISIBLE); v.setImageViewResource(R.id.dot, "over".equals(dot) ? R.drawable.dot_over : R.drawable.dot); }
                else v.setViewVisibility(R.id.dot, View.GONE);
                if (r.has("bar")) { v.setViewVisibility(R.id.bar, View.VISIBLE); v.setProgressBar(R.id.bar, 100, Math.max(0, Math.min(100, r.optInt("bar"))), false); }
                else v.setViewVisibility(R.id.bar, View.GONE);
            }
            Intent t = Panel.tap(c, r); Intent fill = new Intent(); if (t.getExtras() != null) fill.putExtras(t.getExtras());
            v.setOnClickFillInIntent(R.id.row, fill);
            return v;
        }
        static void setOpt(RemoteViews v, int id, String s) {
            if (s != null && !s.isEmpty()) { v.setViewVisibility(id, View.VISIBLE); v.setTextViewText(id, s); } else v.setViewVisibility(id, View.GONE);
        }
    }
}
