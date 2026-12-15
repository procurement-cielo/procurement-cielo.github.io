package com.cielorotocr.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import org.json.JSONObject;

/** One home-screen widget = one panel of the snapshot the web app sends (snapshot.w[key]). The web decides titles and rows. */
public abstract class Panel extends AppWidgetProvider {
    static final String REFRESH = "com.cielorotocr.app.REFRESH";
    static final Class<?>[] ALL = {Widget.class, WRev.class, WSem.class, WMail.class, WCap.class, WTeam.class, WPj.class};

    abstract String key();
    String fallbackTitle() { return "Cieloroto"; }

    @Override public void onEnabled(Context c) { Fetch.periodic(c); Fetch.now(c); }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, views(c, id));
        m.notifyAppWidgetViewDataChanged(ids, R.id.list);
        Fetch.periodic(c);
    }

    @Override
    public void onReceive(Context c, Intent in) {
        super.onReceive(c, in);
        if (REFRESH.equals(in.getAction())) { Fetch.now(c); renderAll(c); }
    }

    static void renderAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        for (Class<?> k : ALL) {
            int[] ids = m.getAppWidgetIds(new ComponentName(c, k));
            if (ids == null || ids.length == 0) continue;
            try {
                Panel p = (Panel) k.getDeclaredConstructor().newInstance();
                for (int id : ids) m.updateAppWidget(id, p.views(c, id));
                m.notifyAppWidgetViewDataChanged(ids, R.id.list);
            } catch (Exception e) { /* skip */ }
        }
    }

    static JSONObject panel(Context c, String key) {
        JSONObject o = Store.data(c); if (o == null) return null;
        JSONObject w = o.optJSONObject("w"); return w == null ? null : w.optJSONObject(key);
    }

    /** Where a tap goes: a web link opens its app; "go" opens Cieloroto there; "dlg" opens the floating quick-add. */
    static Intent tap(Context c, JSONObject a) {
        Intent i = new Intent(c, Router.class);
        if (a == null) return i;
        if (a.optString("url").startsWith("https://")) i.putExtra("url", a.optString("url"));
        else if (!a.optString("dlg").isEmpty()) i.putExtra("dlg", a.optString("dlg"));
        else if (!a.optString("go").isEmpty()) i.putExtra("go", a.optString("go"));
        return i;
    }

    RemoteViews views(Context c, int id) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        Intent svc = new Intent(c, WidgetService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id).putExtra("key", key());
        svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
        v.setRemoteAdapter(R.id.list, svc);
        v.setEmptyView(R.id.list, R.id.empty);
        v.setInt(R.id.bgimg, "setImageAlpha", Math.round(Store.opacity(c, id) * 2.55f));
        int mut = PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        int imm = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        int base = 1000 + Math.abs(key().hashCode() % 1000) * 10;
        v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, base, new Intent(c, Router.class), mut));
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, base + 3, new Intent(c, getClass()).setAction(REFRESH), imm));

        JSONObject o = Store.data(c), p = panel(c, key());
        if (p == null && "hoy".equals(key()) && o != null) p = Rows.legacyHoy(o);
        JSONObject open = new JSONObject();
        try { open.put("go", p != null ? p.optString("open", "") : ""); } catch (Exception e) {}
        PendingIntent po = PendingIntent.getActivity(c, base + 1, tap(c, open), imm);
        v.setOnClickPendingIntent(R.id.head, po);
        v.setOnClickPendingIntent(R.id.empty, po);
        JSONObject add = p != null ? p.optJSONObject("add") : null;
        if (add != null) {
            v.setViewVisibility(R.id.add, View.VISIBLE);
            v.setOnClickPendingIntent(R.id.add, PendingIntent.getActivity(c, base + 2, tap(c, add), imm));
        } else v.setViewVisibility(R.id.add, View.GONE);

        if (p == null) {
            v.setTextViewText(R.id.title, fallbackTitle());
            v.setTextViewText(R.id.sub, "Cieloroto");
            v.setTextViewText(R.id.empty, o == null ? c.getString(R.string.empty) : c.getString(R.string.soon));
            return v;
        }
        v.setTextViewText(R.id.title, p.optString("t", fallbackTitle()));
        String s = p.optString("s", "");
        long at = o.optLong("at", 0);
        if (at > 0) s = (s.isEmpty() ? "" : s + " · ") + new SimpleDateFormat("h:mm a", Rows.ES).format(new Date(at));
        v.setTextViewText(R.id.sub, s);
        v.setTextViewText(R.id.empty, p.optString("empty", c.getString(R.string.nothing)));
        return v;
    }
}
