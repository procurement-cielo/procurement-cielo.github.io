package com.cielorotocr.app;

import android.app.Activity;
import android.appwidget.AppWidgetManager;
import android.content.Intent;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.Gravity;
import android.widget.Button;
import android.widget.CheckBox;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;

/** Widget settings (long-press the widget › Configurar): background opacity, for this widget or all of them. */
public class WidgetSettings extends Activity {
    int id, op;
    int dp(float v) { return Math.round(TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, getResources().getDisplayMetrics())); }

    @Override
    protected void onCreate(Bundle s) {
        super.onCreate(s);
        id = getIntent().getIntExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, AppWidgetManager.INVALID_APPWIDGET_ID);
        // adding the widget never fails because of this screen
        setResult(RESULT_OK, new Intent().putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, id));
        op = Store.opacity(this, id);

        LinearLayout root = new LinearLayout(this); root.setOrientation(LinearLayout.VERTICAL); root.setPadding(dp(22), dp(20), dp(22), dp(12));
        TextView t = new TextView(this); t.setText("Fondo del widget"); t.setTextColor(getColor(R.color.bone)); t.setTextSize(18); t.setTypeface(Typeface.DEFAULT_BOLD); root.addView(t);

        // preview: a checker pattern stands in for the wallpaper
        FrameLayout pv = new FrameLayout(this);
        GradientDrawable wall = new GradientDrawable(GradientDrawable.Orientation.TL_BR, new int[]{0xFF6E7F8C, 0xFFC9B9A3, 0xFF3B4A55}); wall.setCornerRadius(dp(18));
        pv.setBackground(wall); pv.setPadding(dp(14), dp(14), dp(14), dp(14));
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, dp(110)); lp.topMargin = dp(14); pv.setLayoutParams(lp);
        TextView card = new TextView(this); card.setText("Hoy · tareas y reuniones"); card.setTextColor(getColor(R.color.bone)); card.setTextSize(15); card.setGravity(Gravity.CENTER);
        GradientDrawable cb = new GradientDrawable(); cb.setColor(getColor(R.color.jungle)); cb.setCornerRadius(dp(16)); card.setBackground(cb);
        pv.addView(card, new FrameLayout.LayoutParams(-1, -1)); root.addView(pv);

        TextView lbl = new TextView(this); lbl.setTextColor(getColor(R.color.mist)); lbl.setTextSize(13);
        LinearLayout.LayoutParams l2 = new LinearLayout.LayoutParams(-1, -2); l2.topMargin = dp(14); lbl.setLayoutParams(l2); root.addView(lbl);
        SeekBar sb = new SeekBar(this); sb.setMax(100); sb.setProgress(op); root.addView(sb);
        Runnable paint = () -> { lbl.setText("Opacidad: " + op + " %" + (op == 0 ? " (transparente)" : op == 100 ? " (sólido)" : "")); cb.setAlpha(Math.round(op * 2.55f)); };
        paint.run();
        sb.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            public void onProgressChanged(SeekBar b, int p, boolean u) { op = p; paint.run(); }
            public void onStartTrackingTouch(SeekBar b) {}
            public void onStopTrackingTouch(SeekBar b) {}
        });
        CheckBox all = new CheckBox(this); all.setText("Usar en todos los widgets de Cieloroto"); all.setTextColor(getColor(R.color.bone));
        LinearLayout.LayoutParams l3 = new LinearLayout.LayoutParams(-1, -2); l3.topMargin = dp(8); all.setLayoutParams(l3); root.addView(all);

        LinearLayout bt = new LinearLayout(this); bt.setGravity(Gravity.END);
        Button cancel = new Button(this, null, android.R.attr.borderlessButtonStyle); cancel.setText("Cancelar"); cancel.setTextColor(getColor(R.color.mist)); cancel.setOnClickListener(v -> finish());
        Button save = new Button(this, null, android.R.attr.borderlessButtonStyle); save.setText("Guardar"); save.setTextColor(getColor(R.color.bone)); save.setTypeface(Typeface.DEFAULT_BOLD);
        save.setOnClickListener(v -> { Store.setOpacity(this, id, op, all.isChecked()); Panel.renderAll(this); finish(); });
        bt.addView(cancel); bt.addView(save); root.addView(bt);
        setContentView(root);
    }
}
