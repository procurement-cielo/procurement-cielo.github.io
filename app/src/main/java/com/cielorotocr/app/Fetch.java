package com.cielorotocr.app;

import android.content.Context;
import androidx.annotation.NonNull;
import androidx.work.Constraints;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.TimeUnit;

/** Reads the snapshot the web app left on the service and redraws the widget. */
public class Fetch extends Worker {
    public Fetch(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    private static Constraints net() { return new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build(); }

    static void periodic(Context c) {
        WorkManager.getInstance(c).enqueueUniquePeriodicWork("wg-periodic", ExistingPeriodicWorkPolicy.KEEP,
            new PeriodicWorkRequest.Builder(Fetch.class, 15, TimeUnit.MINUTES).setConstraints(net()).build());
    }
    static void now(Context c) {
        WorkManager.getInstance(c).enqueueUniqueWork("wg-now", ExistingWorkPolicy.REPLACE,
            new OneTimeWorkRequest.Builder(Fetch.class).setConstraints(net()).build());
    }
    /** After the app is opened: the web app sends its snapshot when you leave it, so look again a few times. */
    static void soon(Context c) {
        long[] at = {40, 180, 600};
        for (int i = 0; i < at.length; i++)
            WorkManager.getInstance(c).enqueueUniqueWork("wg-soon" + i, ExistingWorkPolicy.REPLACE,
                new OneTimeWorkRequest.Builder(Fetch.class).setConstraints(net()).setInitialDelay(at[i], TimeUnit.SECONDS).build());
        periodic(c);
    }

    @NonNull @Override
    public Result doWork() {
        Context c = getApplicationContext();
        org.json.JSONArray out = Store.outboxTake(c);
        for (int i = 0; i < out.length(); i++) { org.json.JSONObject it = out.optJSONObject(i); if (it != null && QuickAdd.send(c, it) < 0) Store.outboxAdd(c, it); }
        HttpURLConnection h = null;
        try {
            URL u = new URL(c.getString(R.string.svc_url) + "wg/get?t=" + Store.token(c));
            h = (HttpURLConnection) u.openConnection();
            h.setConnectTimeout(15000); h.setReadTimeout(15000); h.setUseCaches(false);
            if (h.getResponseCode() == 200) {
                InputStream in = h.getInputStream(); ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] b = new byte[8192]; int n; while ((n = in.read(b)) > 0) o.write(b, 0, n);
                String s = o.toString("UTF-8");
                if (s.startsWith("{\"")) Store.save(c, s);
            }
        } catch (Exception e) {
            // offline: keep what we had
        } finally { if (h != null) h.disconnect(); }
        Panel.renderAll(c);
        Updater.check(c);
        return Result.success();
    }
}
