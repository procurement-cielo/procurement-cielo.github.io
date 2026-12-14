package com.cielorotocr.app;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

/** Widget taps land here: meeting links open in their own app, everything else opens Cieloroto. */
public class Router extends Activity {
    @Override
    protected void onCreate(Bundle s) {
        super.onCreate(s);
        Intent in = getIntent();
        String url = in.getStringExtra("url");
        try {
            if (url != null && url.startsWith("https://")) {
                startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else {
                Intent l = new Intent(this, Launcher.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                if (in.getStringExtra("k") != null) { l.putExtra("k", in.getStringExtra("k")); l.putExtra("v", in.getStringExtra("v")); }
                startActivity(l);
            }
        } catch (Exception e) { /* nothing to open it with */ }
        finish();
    }
}
