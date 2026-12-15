package com.repairstock.app;

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

// In-app update: downloads the new APK into the app's own storage (with
// "progress" events), then opens Android's normal Install screen over this
// app. The first time, Android asks the owner to allow installs from
// RepairStock; install() then opens that setting and says so, and the owner
// taps Install again when back. Only links on github.com are accepted (the
// server already checks they come from this app's releases).
@CapacitorPlugin(name = "AppUpdate")
public class AppUpdatePlugin extends Plugin {

    private static final String APK_NAME = "RepairStock-update.apk";

    @PluginMethod
    public void download(PluginCall call) {
        String url = call.getString("url", "");
        if (!url.startsWith("https://github.com/")) {
            call.reject("Not an update link");
            return;
        }
        new Thread(() -> {
            File part = new File(updatesDir(), APK_NAME + ".part");
            HttpURLConnection conn = null;
            try {
                conn = (HttpURLConnection) new URL(url).openConnection();
                conn.setInstanceFollowRedirects(true);
                conn.setConnectTimeout(20000);
                conn.setReadTimeout(30000);
                int code = conn.getResponseCode();
                if (code != 200) throw new Exception("Download failed (" + code + ")");
                long total = conn.getContentLength();
                long done = 0;
                int lastPercent = -1;
                try (InputStream in = conn.getInputStream(); OutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[64 * 1024];
                    int n;
                    while ((n = in.read(buf)) != -1) {
                        out.write(buf, 0, n);
                        done += n;
                        if (total > 0) {
                            int percent = (int) (done * 100 / total);
                            if (percent != lastPercent) {
                                lastPercent = percent;
                                JSObject p = new JSObject();
                                p.put("percent", percent);
                                notifyListeners("progress", p);
                            }
                        }
                    }
                }
                if (total > 0 && done != total) throw new Exception("Download was cut off");
                File apk = new File(updatesDir(), APK_NAME);
                if (apk.exists()) apk.delete();
                if (!part.renameTo(apk)) throw new Exception("Could not save the download");
                JSObject ret = new JSObject();
                ret.put("size", done);
                call.resolve(ret);
            } catch (Exception ex) {
                part.delete();
                call.reject(ex.getMessage() == null ? "Download failed" : ex.getMessage(), ex);
            } finally {
                if (conn != null) conn.disconnect();
            }
        }).start();
    }

    @PluginMethod
    public void install(PluginCall call) {
        Context context = getContext();
        File apk = new File(updatesDir(), APK_NAME);
        if (!apk.exists()) {
            call.reject("Download the update first", "NOT_DOWNLOADED");
            return;
        }
        JSObject ret = new JSObject();
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                    && !context.getPackageManager().canRequestPackageInstalls()) {
                Intent allow = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                        Uri.parse("package:" + context.getPackageName()));
                allow.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().startActivity(allow);
                ret.put("needsPermission", true);
                call.resolve(ret);
                return;
            }
            Uri uri = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N
                    ? FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", apk)
                    : Uri.fromFile(apk);
            Intent intent = new Intent(Intent.ACTION_VIEW);
            intent.setDataAndType(uri, "application/vnd.android.package-archive");
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
            ret.put("started", true);
            call.resolve(ret);
        } catch (Exception ex) {
            call.reject("Could not open the installer: " + ex.getMessage(), ex);
        }
    }

    // Android 7+ shares the file through the app's FileProvider (cache path);
    // Android 6 installs from a plain file, so it must sit in shared storage.
    private File updatesDir() {
        Context context = getContext();
        File base = Build.VERSION.SDK_INT >= Build.VERSION_CODES.N ? context.getCacheDir() : context.getExternalCacheDir();
        if (base == null) base = context.getCacheDir();
        File dir = new File(base, "updates");
        if (!dir.exists()) dir.mkdirs();
        return dir;
    }
}
