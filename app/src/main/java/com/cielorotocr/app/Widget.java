package com.cielorotocr.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import java.text.SimpleDateFormat;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.Date;
import org.json.JSONObject;

/** Home-screen widget "Cieloroto · Hoy": my Gotero tasks and today's meetings. */
public class Widget extends AppWidgetProvider {
    static final String REFRESH = "com.cielorotocr.app.REFRESH";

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
        int[] ids = m.getAppWidgetIds(new ComponentName(c, Widget.class));
        if (ids == null || ids.length == 0) return;
        for (int id : ids) m.updateAppWidget(id, views(c, id));
        m.notifyAppWidgetViewDataChanged(ids, R.id.list);
    }

    static android.widget.RemoteViews views(Context c, int id) {
        android.widget.RemoteViews v = new android.widget.RemoteViews(c.getPackageName(), R.layout.widget);
        Intent svc = new Intent(c, WidgetService.class).putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id);
        svc.setData(Uri.parse(svc.toUri(Intent.URI_INTENT_SCHEME)));
        v.setRemoteAdapter(R.id.list, svc);
        v.setEmptyView(R.id.list, R.id.empty);

        int mut = PendingIntent.FLAG_UPDATE_CURRENT | (android.os.Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        int imm = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 10, new Intent(c, Router.class), mut));
        PendingIntent open = PendingIntent.getActivity(c, 11, new Intent(c, Launcher.class), imm);
        v.setOnClickPendingIntent(R.id.head, open);
        v.setOnClickPendingIntent(R.id.empty, open);
        v.setOnClickPendingIntent(R.id.add, PendingIntent.getActivity(c, 12, new Intent(c, Launcher.class).putExtra("k", "wgadd").putExtra("v", "1"), imm));
        v.setOnClickPendingIntent(R.id.refresh, PendingIntent.getBroadcast(c, 13, new Intent(c, Widget.class).setAction(REFRESH), imm));

        LocalDate td = LocalDate.now();
        String dow = td.getDayOfWeek().getDisplayName(TextStyle.FULL, Rows.ES);
        v.setTextViewText(R.id.title, "Hoy · " + dow + " " + td.getDayOfMonth());
        JSONObject o = Store.data(c);
        if (o == null) {
            v.setTextViewText(R.id.sub, "Cieloroto");
            v.setTextViewText(R.id.empty, c.getString(R.string.empty));
        } else {
            Rows.Sum s = new Rows.Sum(); Rows.build(o, s);
            StringBuilder b = new StringBuilder();
            if (s.over > 0) b.append(s.over).append(s.over == 1 ? " vencida · " : " vencidas · ");
            b.append(s.today).append(" para hoy");
            if (s.meet > 0) b.append(" · ").append(s.meet).append(s.meet == 1 ? " reunión" : " reuniones");
            long at = o.optLong("at", 0);
            if (at > 0) b.append(" · ").append(new SimpleDateFormat("h:mm a", Rows.ES).format(new Date(at)));
            v.setTextViewText(R.id.sub, b.toString());
            v.setTextViewText(R.id.empty, c.getString(R.string.nothing));
        }
        return v;
    }
}
