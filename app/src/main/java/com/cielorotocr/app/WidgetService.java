package com.cielorotocr.app;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;

public class WidgetService extends RemoteViewsService {
    @Override
    public RemoteViewsFactory onGetViewFactory(Intent intent) { return new F(getApplicationContext()); }

    static final class F implements RemoteViewsFactory {
        final Context c; List<Rows.Row> L = new ArrayList<>();
        F(Context c) { this.c = c; }
        public void onCreate() {}
        public void onDataSetChanged() { L = Rows.build(Store.data(c), null); }
        public void onDestroy() {}
        public int getCount() { return L.size(); }
        public RemoteViews getLoadingView() { return null; }
        public int getViewTypeCount() { return 2; }
        public long getItemId(int i) { return i; }
        public boolean hasStableIds() { return false; }
        public RemoteViews getViewAt(int i) {
            if (i >= L.size()) return null;
            Rows.Row r = L.get(i);
            if (r.head) { RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.row_head); v.setTextViewText(R.id.h, r.t); return v; }
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.row);
            v.setTextViewText(R.id.t, r.t);
            v.setTextViewText(R.id.r, r.right);
            v.setTextColor(R.id.r, c.getColor(r.over ? R.color.terra : (r.url != null ? R.color.bone : R.color.mist)));
            if (r.ev) { v.setViewVisibility(R.id.dot, View.GONE); v.setViewVisibility(R.id.time, View.VISIBLE); v.setTextViewText(R.id.time, r.time); }
            else { v.setViewVisibility(R.id.dot, View.VISIBLE); v.setViewVisibility(R.id.time, View.GONE); v.setImageViewResource(R.id.dot, r.over ? R.drawable.dot_over : R.drawable.dot); }
            if (r.m != null && !r.m.isEmpty()) { v.setViewVisibility(R.id.m, View.VISIBLE); v.setTextViewText(R.id.m, r.m); } else v.setViewVisibility(R.id.m, View.GONE);
            Intent fill = new Intent();
            if (r.url != null) fill.putExtra("url", r.url);
            else if (r.k != null) { fill.putExtra("k", r.k); fill.putExtra("v", r.v); }
            v.setOnClickFillInIntent(R.id.row, fill);
            return v;
        }
    }
}
