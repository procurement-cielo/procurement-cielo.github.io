package com.cielorotocr.app;

import android.app.Activity;
import android.app.DatePickerDialog;
import android.app.TimePickerDialog;
import android.content.Context;
import android.graphics.Typeface;
import android.os.Bundle;
import android.text.InputType;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.EditText;
import android.widget.HorizontalScrollView;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.json.JSONArray;
import org.json.JSONObject;

/** The widget "+": a small floating window over the home screen to add a Gotero task or a calendar event, without opening the app. */
public class QuickAdd extends Activity {
    String kind = "task", day = "", time = "", to = "";
    EditText title, notes;
    TextView bTask, bEvent, bTime, bNoDate;
    final List<TextView> dayChips = new ArrayList<>(), whoChips = new ArrayList<>();
    LinearLayout whoRow; View whoWrap;
    Button save;

    int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }
    int col(int id) { return getColor(id); }

    TextView chip(String s, View.OnClickListener l) {
        TextView t = new TextView(this); t.setText(s); t.setTextSize(14); t.setTextColor(col(R.color.bone));
        t.setPadding(dp(14), dp(7), dp(14), dp(7)); t.setBackgroundResource(R.drawable.chip); t.setOnClickListener(l);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, -2); lp.setMarginEnd(dp(8)); t.setLayoutParams(lp);
        return t;
    }
    void on(TextView t, boolean on) { t.setBackgroundResource(on ? R.drawable.chip_on : R.drawable.chip); t.setTextColor(col(on ? R.color.jungle : R.color.bone)); }
    LinearLayout row() { LinearLayout r = new LinearLayout(this); r.setOrientation(LinearLayout.HORIZONTAL); r.setGravity(Gravity.CENTER_VERTICAL); return r; }
    View scroll(LinearLayout r) { HorizontalScrollView h = new HorizontalScrollView(this); h.setHorizontalScrollBarEnabled(false); h.addView(r); return h; }
    EditText field(String hint, int lines) {
        EditText e = new EditText(this); e.setHint(hint); e.setHintTextColor(col(R.color.mist)); e.setTextColor(col(R.color.bone)); e.setTextSize(16);
        e.setBackgroundResource(R.drawable.field); e.setPadding(dp(12), dp(10), dp(12), dp(10)); e.setMinLines(1); e.setMaxLines(lines);
        e.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES | (lines > 1 ? InputType.TYPE_TEXT_FLAG_MULTI_LINE : 0));
        return e;
    }
    static String dayLabel(LocalDate d) { return d.getDayOfWeek().getDisplayName(TextStyle.SHORT, Rows.ES).replace(".", "") + " " + d.getDayOfMonth() + " " + d.getMonth().getDisplayName(TextStyle.SHORT, Rows.ES).replace(".", ""); }

    @Override
    protected void onCreate(Bundle s) {
        super.onCreate(s);
        if ("event".equals(getIntent().getStringExtra("k"))) kind = "event";
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_VISIBLE | WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE);
        LocalDate td = LocalDate.now();
        day = td.toString();

        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setPadding(dp(20), dp(18), dp(20), dp(14));
        LinearLayout top = row();
        bTask = chip("💧 Tarea", v -> setKind("task")); bEvent = chip("📅 Evento", v -> setKind("event"));
        top.addView(bTask); top.addView(bEvent); root.addView(top);

        title = field("¿Qué hay que hacer?", 3);
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2); lp.topMargin = dp(14); title.setLayoutParams(lp); root.addView(title);

        LinearLayout days = row();
        String[][] D = {{"Hoy", td.toString()}, {"Mañana", td.plusDays(1).toString()}};
        for (String[] d : D) { TextView t = chip(d[0], v -> pickDay(d[1], (TextView) v)); t.setTag(d[1]); dayChips.add(t); days.addView(t); }
        TextView other = chip("📆 Otra fecha", v -> {
            LocalDate cur = day.isEmpty() ? td : LocalDate.parse(day);
            new DatePickerDialog(this, (dp, y, m, dd) -> { LocalDate x = LocalDate.of(y, m + 1, dd); ((TextView) v).setText("📆 " + dayLabel(x)); pickDay(x.toString(), (TextView) v); },
                cur.getYear(), cur.getMonthValue() - 1, cur.getDayOfMonth()).show();
        });
        dayChips.add(other); days.addView(other);
        bNoDate = chip("Sin fecha", v -> pickDay("", (TextView) v)); dayChips.add(bNoDate); days.addView(bNoDate);
        View ds = scroll(days); LinearLayout.LayoutParams l2 = new LinearLayout.LayoutParams(-1, -2); l2.topMargin = dp(12); ds.setLayoutParams(l2); root.addView(ds);

        LinearLayout tr = row();
        bTime = chip("🕒 Sin hora", v -> {
            int h = 9, m = 0; if (!time.isEmpty()) { h = Integer.parseInt(time.substring(0, 2)); m = Integer.parseInt(time.substring(3)); }
            new TimePickerDialog(this, (tp, hh, mm) -> { time = String.format("%02d:%02d", hh, mm); bTime.setText("🕒 " + time + "   ✕"); on(bTime, true); }, h, m, false).show();
        });
        bTime.setOnLongClickListener(v -> { clearTime(); return true; });
        tr.addView(bTime);
        TextView clr = chip("Quitar hora", v -> clearTime()); tr.addView(clr);
        LinearLayout.LayoutParams l3 = new LinearLayout.LayoutParams(-1, -2); l3.topMargin = dp(10); tr.setLayoutParams(l3); root.addView(tr);

        whoRow = row();
        JSONObject o = Store.data(this);
        TextView me = chip("Yo", v -> pickWho("", (TextView) v)); whoChips.add(me); whoRow.addView(me);
        JSONArray ppl = o == null ? null : o.optJSONArray("ppl");
        for (int i = 0; ppl != null && i < ppl.length(); i++) {
            JSONObject x = ppl.optJSONObject(i); if (x == null) continue; String id = x.optString("id");
            TextView t = chip(x.optString("n", id), v -> pickWho(id, (TextView) v)); whoChips.add(t); whoRow.addView(t);
        }
        LinearLayout wl = new LinearLayout(this); wl.setOrientation(LinearLayout.VERTICAL);
        TextView wt = new TextView(this); wt.setText("Para"); wt.setTextColor(col(R.color.moss)); wt.setTextSize(12); wl.addView(wt);
        View ws = scroll(whoRow); LinearLayout.LayoutParams l5 = new LinearLayout.LayoutParams(-1, -2); l5.topMargin = dp(4); ws.setLayoutParams(l5); wl.addView(ws);
        whoWrap = wl; LinearLayout.LayoutParams l4 = new LinearLayout.LayoutParams(-1, -2); l4.topMargin = dp(12); wl.setLayoutParams(l4); root.addView(wl);

        notes = field("Notas (opcional)", 4);
        LinearLayout.LayoutParams l6 = new LinearLayout.LayoutParams(-1, -2); l6.topMargin = dp(12); notes.setLayoutParams(l6); root.addView(notes);

        LinearLayout bt = row(); bt.setGravity(Gravity.END | Gravity.CENTER_VERTICAL);
        Button cancel = new Button(this, null, android.R.attr.borderlessButtonStyle); cancel.setText("Cancelar"); cancel.setTextColor(col(R.color.mist)); cancel.setOnClickListener(v -> finish());
        save = new Button(this, null, android.R.attr.borderlessButtonStyle); save.setText("Guardar"); save.setTextColor(col(R.color.bone)); save.setTypeface(Typeface.DEFAULT_BOLD); save.setOnClickListener(v -> doSave());
        bt.addView(cancel); bt.addView(save);
        LinearLayout.LayoutParams l7 = new LinearLayout.LayoutParams(-1, -2); l7.topMargin = dp(8); bt.setLayoutParams(l7); root.addView(bt);

        setContentView(root);
        pickDay(td.toString(), dayChips.get(0)); pickWho("", me); setKind(kind);
        title.requestFocus();
    }

    void clearTime() { time = ""; bTime.setText("🕒 Sin hora"); on(bTime, false); }
    void pickDay(String d, TextView t) { day = d; for (TextView x : dayChips) on(x, x == t); }
    void pickWho(String id, TextView t) { to = id; for (TextView x : whoChips) on(x, x == t); }
    void setKind(String k) {
        kind = k; on(bTask, "task".equals(k)); on(bEvent, "event".equals(k));
        title.setHint("task".equals(k) ? "¿Qué hay que hacer?" : "¿Qué se agenda? (visita, reunión, entrega…)");
        whoWrap.setVisibility("task".equals(k) && whoChips.size() > 1 ? View.VISIBLE : View.GONE);
        bNoDate.setVisibility("task".equals(k) ? View.VISIBLE : View.GONE);
        if ("event".equals(k) && day.isEmpty()) pickDay(LocalDate.now().toString(), dayChips.get(0));
    }

    void doSave() {
        String t = title.getText().toString().trim();
        if (t.isEmpty()) { title.setError("Escribe qué es"); return; }
        JSONObject it = new JSONObject();
        try { it.put("k", kind); it.put("title", t); it.put("day", day); it.put("time", time); it.put("to", to); it.put("notes", notes.getText().toString().trim()); it.put("cid", UUID.randomUUID().toString()); }
        catch (Exception e) { return; }
        save.setEnabled(false); save.setText("Guardando…");
        final Context c = getApplicationContext(); final String what = "task".equals(kind) ? "💧 Tarea guardada en Gotero" : "📅 Evento agendado";
        new Thread(() -> {
            int r = send(c, it);
            runOnUiThread(() -> {
                if (r > 0) { Toast.makeText(c, what, Toast.LENGTH_SHORT).show(); Fetch.soon(c); finish(); }
                else if (r == 0) { save.setEnabled(true); save.setText("Guardar"); Toast.makeText(c, lastErr, Toast.LENGTH_LONG).show(); }
                else { Store.outboxAdd(c, it); Fetch.now(c); Toast.makeText(c, "Sin señal: se guarda solo cuando vuelva", Toast.LENGTH_LONG).show(); finish(); }
            });
        }).start();
    }

    static volatile String lastErr = "";
    /** 1 saved, 0 refused (message in lastErr), -1 no network. */
    static int send(Context c, JSONObject it) {
        HttpURLConnection h = null;
        try {
            JSONObject body = new JSONObject(); body.put("t", Store.token(c)); body.put("it", it);
            h = (HttpURLConnection) new URL(c.getString(R.string.svc_url) + "wg/add").openConnection();
            h.setConnectTimeout(15000); h.setReadTimeout(20000); h.setDoOutput(true); h.setRequestMethod("POST");
            h.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = h.getOutputStream()) { o.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            int code = h.getResponseCode();
            if (code == 200) return 1;
            String msg = "";
            try { java.io.InputStream es = h.getErrorStream(); if (es != null) { byte[] b = es.readAllBytes(); msg = new JSONObject(new String(b, StandardCharsets.UTF_8)).optString("error"); } } catch (Exception e) {}
            lastErr = msg.isEmpty() ? "No se pudo guardar (" + code + ")" : msg;
            return code >= 500 ? -1 : 0;
        } catch (Exception e) { return -1; }
        finally { if (h != null) h.disconnect(); }
    }
}
