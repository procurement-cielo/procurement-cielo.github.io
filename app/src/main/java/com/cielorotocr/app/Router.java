package com.cielorotocr.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** Widget taps land here: meeting links open in their own app, "dlg" opens the floating quick-add, everything else opens Cieloroto at "go". */
public class Router extends Activity {
    @Override
    protected void onCreate(Bundle s) {
        super.onCreate(s);
        Intent in = getIntent();
        String url = in.getStringExtra("url"), dlg = in.getStringExtra("dlg"), go = in.getStringExtra("go");
        try {
            if (url != null && url.startsWith("https://")) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (dlg != null) {
                startActivity(new Intent(this, QuickAdd.class).putExtra("k", dlg).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
            } else {
                // a URL as intent data: the launcher opens it even when the app is already running
                String base = getString(R.string.app_url);
                Intent l = new Intent(this, Launcher.class).setAction(Intent.ACTION_VIEW).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (go != null && !go.isEmpty()) l.setData(Uri.parse(base + (go.startsWith("/") ? go.substring(1) : go)));
                else l.setData(Uri.parse(base));
                startActivity(l);
            }
        } catch (Exception e) { /* nothing to open it with */ }
        finish();
    }
}
