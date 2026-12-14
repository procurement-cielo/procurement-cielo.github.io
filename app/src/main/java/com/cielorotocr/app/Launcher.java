package com.cielorotocr.app;

import android.net.Uri;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Opens app.cielorotocr.com full screen (Trusted Web Activity) and hands it the widget token. */
public class Launcher extends LauncherActivity {
    @Override
    protected Uri getLaunchingUrl() {
        Uri.Builder b = super.getLaunchingUrl().buildUpon().appendQueryParameter("wg", Store.token(this));
        String k = getIntent() != null ? getIntent().getStringExtra("k") : null;
        String v = getIntent() != null ? getIntent().getStringExtra("v") : null;
        if (k != null && !k.isEmpty()) b.appendQueryParameter(k, v == null ? "1" : v);
        Fetch.soon(this);
        return b.build();
    }
}
