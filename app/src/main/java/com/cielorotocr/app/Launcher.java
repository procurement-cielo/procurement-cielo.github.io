package com.cielorotocr.app;

import android.app.AlertDialog;
import android.net.Uri;
import com.google.androidbrowserhelper.trusted.LauncherActivity;

/** Opens app.cielorotocr.com full screen (Trusted Web Activity), hands it the widget token, and offers a downloaded app update first. */
public class Launcher extends LauncherActivity {
    @Override
    protected boolean shouldLaunchImmediately() {
        if (!Updater.shouldAsk(this)) return true;
        String vn = Updater.readyName(this), notes = Updater.readyNotes(this);
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
            .setTitle("Nueva versión de Cieloroto" + (vn.isEmpty() ? "" : " (" + vn + ")"))
            .setMessage((notes.isEmpty() ? "" : notes + "\n\n") + "Se instala encima, sin perder nada. Si Android lo pide, permite instalar apps de Cieloroto.")
            .setPositiveButton("Actualizar", (d, w) -> { Updater.snooze(this, 3600_000L); Updater.install(this); finish(); })
            .setNegativeButton("Después", (d, w) -> { Updater.snooze(this, 20 * 3600_000L); launchTwa(); })
            .setOnCancelListener(d -> { Updater.snooze(this, 20 * 3600_000L); launchTwa(); })
            .show();
        return false;
    }

    @Override
    protected Uri getLaunchingUrl() {
        Uri.Builder b = super.getLaunchingUrl().buildUpon().appendQueryParameter("wg", Store.token(this));
        Fetch.soon(this);
        return b.build();
    }
}
