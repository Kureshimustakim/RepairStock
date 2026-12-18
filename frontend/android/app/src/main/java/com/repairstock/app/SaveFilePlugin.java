package com.repairstock.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.app.NotificationCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

// Saves a text file directly into the device's public Downloads folder.
// Android 10+ (API 29+) uses MediaStore, which needs no runtime permission
// for an app writing its own file. Older versions (down to this app's
// minSdk 23) predate scoped storage and can write the public directory
// directly, gated behind the classic WRITE_EXTERNAL_STORAGE permission.
@CapacitorPlugin(
    name = "SaveFile",
    permissions = {
        @Permission(strings = { android.Manifest.permission.WRITE_EXTERNAL_STORAGE }, alias = "storage"),
        // Android 13+: needed to show "Downloaded ..." in the phone's notification bar.
        @Permission(strings = { "android.permission.POST_NOTIFICATIONS" }, alias = "notifications")
    }
)
public class SaveFilePlugin extends Plugin {

    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String fileName = call.getString("fileName");
        String data = call.getString("data");
        String mimeType = call.getString("mimeType", "text/csv");

        if (fileName == null || data == null) {
            call.reject("fileName and data are required");
            return;
        }

        // Android 13+: ask once to show notifications, then save either way.
        if (Build.VERSION.SDK_INT >= 33 && !getActivity().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(ASKED, false)
                && getPermissionState("notifications") != com.getcapacitor.PermissionState.GRANTED) {
            getActivity().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(ASKED, true).apply();
            requestPermissionForAlias("notifications", call, "afterNotificationPermission");
            return;
        }
        saveNow(call, fileName, data, mimeType);
    }

    private static final String PREFS = "repairstock";
    private static final String ASKED = "asked_notifications";

    @com.getcapacitor.annotation.PermissionCallback
    private void afterNotificationPermission(PluginCall call) {
        saveNow(call, call.getString("fileName"), call.getString("data"), call.getString("mimeType", "text/csv"));
    }

    private void saveNow(PluginCall call, String fileName, String data, String mimeType) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                saveViaMediaStore(call, fileName, data, mimeType);
            } else {
                if (getPermissionState("storage") != com.getcapacitor.PermissionState.GRANTED) {
                    requestPermissionForAlias("storage", call, "handlePermissionResult");
                    return;
                }
                saveViaLegacyFile(call, fileName, data);
            }
        } catch (Exception ex) {
            call.reject("Failed to save file: " + ex.getMessage(), ex);
        }
    }

    // Opens a binary file (e.g. a generated PDF receipt) with whatever app the
    // device has for that file type -- WPS Office, Adobe Reader, Google Drive,
    // a built-in PDF viewer, etc. -- via Android's standard ACTION_VIEW, the
    // same mechanism used when tapping a PDF attachment in Gmail or WhatsApp.
    // Unlike SaveFile/Share, this never touches the WebView's window.open, so
    // it can't get hijacked into a separate browser app with no way back.
    @PluginMethod
    public void openFile(PluginCall call) {
        String fileName = call.getString("fileName");
        String data = call.getString("data");
        String mimeType = call.getString("mimeType", "application/pdf");

        if (fileName == null || data == null) {
            call.reject("fileName and data are required");
            return;
        }

        try {
            Context context = getContext();
            File cacheDir = new File(context.getCacheDir(), "receipts");
            if (!cacheDir.exists()) {
                cacheDir.mkdirs();
            }
            File file = new File(cacheDir, fileName);
            byte[] bytes = Base64.decode(data, Base64.DEFAULT);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(bytes);
            }

            Uri contentUri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);

            Intent viewIntent = new Intent(Intent.ACTION_VIEW);
            viewIntent.setDataAndType(contentUri, mimeType);
            viewIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

            Intent chooser = Intent.createChooser(viewIntent, "Open Receipt");
            getActivity().startActivity(chooser);

            call.resolve();
        } catch (Exception ex) {
            call.reject("Failed to open file: " + ex.getMessage(), ex);
        }
    }

    // Which WhatsApp apps are installed: { whatsapp: bool, business: bool }.
    @PluginMethod
    public void whatsappApps(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("whatsapp", isInstalled(WHATSAPP));
        ret.put("business", isInstalled(WHATSAPP_BUSINESS));
        call.resolve(ret);
    }

    // Opens a chat with the number in the chosen WhatsApp app, with the
    // message typed in. The owner taps Send.
    @PluginMethod
    public void whatsappText(PluginCall call) {
        String pkg = whatsappPackage(call);
        String phone = call.getString("phone", "");
        String text = call.getString("text", "");
        try {
            String url = "https://api.whatsapp.com/send?phone=" + Uri.encode(phone) + "&text=" + Uri.encode(text);
            Intent intent = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
            intent.setPackage(pkg);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException ex) {
            call.reject("WhatsApp is not installed", "NOT_INSTALLED");
        }
    }

    // Opens the customer's chat in the chosen WhatsApp app with a file (PDF)
    // attached. Uses WhatsApp's "jid" extra; without a number WhatsApp asks
    // which chat to send to.
    @PluginMethod
    public void whatsappFile(PluginCall call) {
        String pkg = whatsappPackage(call);
        String phone = call.getString("phone", "");
        String fileName = call.getString("fileName");
        String data = call.getString("data");
        String mimeType = call.getString("mimeType", "application/pdf");
        String text = call.getString("text", "");
        if (fileName == null || data == null) {
            call.reject("fileName and data are required");
            return;
        }
        try {
            Context context = getContext();
            File dir = new File(context.getCacheDir(), "receipts");
            if (!dir.exists()) {
                dir.mkdirs();
            }
            File file = new File(dir, fileName);
            try (FileOutputStream out = new FileOutputStream(file)) {
                out.write(Base64.decode(data, Base64.DEFAULT));
            }
            Uri uri = FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", file);

            Intent intent = new Intent(Intent.ACTION_SEND);
            intent.setType(mimeType);
            intent.putExtra(Intent.EXTRA_STREAM, uri);
            if (!text.isEmpty()) {
                intent.putExtra(Intent.EXTRA_TEXT, text);
            }
            if (!phone.isEmpty()) {
                intent.putExtra("jid", phone + "@s.whatsapp.net");
            }
            intent.setPackage(pkg);
            intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException ex) {
            call.reject("WhatsApp is not installed", "NOT_INSTALLED");
        } catch (Exception ex) {
            call.reject("Could not open WhatsApp: " + ex.getMessage(), ex);
        }
    }

    private static final String WHATSAPP = "com.whatsapp";
    private static final String WHATSAPP_BUSINESS = "com.whatsapp.w4b";

    private String whatsappPackage(PluginCall call) {
        return "business".equals(call.getString("app")) ? WHATSAPP_BUSINESS : WHATSAPP;
    }

    private boolean isInstalled(String pkg) {
        try {
            getContext().getPackageManager().getPackageInfo(pkg, 0);
            return true;
        } catch (PackageManager.NameNotFoundException ex) {
            return false;
        }
    }

    @com.getcapacitor.annotation.PermissionCallback
    private void handlePermissionResult(PluginCall call) {
        if (getPermissionState("storage") != com.getcapacitor.PermissionState.GRANTED) {
            call.reject("Storage permission denied");
            return;
        }
        try {
            saveViaLegacyFile(call, call.getString("fileName"), call.getString("data"));
        } catch (Exception ex) {
            call.reject("Failed to save file: " + ex.getMessage(), ex);
        }
    }

    private void saveViaMediaStore(PluginCall call, String fileName, String data, String mimeType) throws Exception {
        Context context = getContext();
        ContentResolver resolver = context.getContentResolver();

        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);

        Uri collection = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        Uri itemUri = resolver.insert(collection, values);
        if (itemUri == null) {
            call.reject("Could not create file in Downloads");
            return;
        }

        try (OutputStream out = resolver.openOutputStream(itemUri)) {
            if (out == null) throw new Exception("Could not open output stream");
            out.write(data.getBytes(StandardCharsets.UTF_8));
        }
        notifyDownloaded(fileName, itemUri, mimeType);

        JSObject ret = new JSObject();
        ret.put("path", "Downloads/" + fileName);
        call.resolve(ret);
    }

    // "Downloaded <file> · Tap to open" in the phone's notification bar, like a
    // browser download. Silent if notifications are off; the file is saved anyway.
    private void notifyDownloaded(String fileName, Uri uri, String mimeType) {
        try {
            Context context = getContext();
            NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                nm.createNotificationChannel(new NotificationChannel(CHANNEL, "Downloads", NotificationManager.IMPORTANCE_DEFAULT));
            }
            Intent open = new Intent(Intent.ACTION_VIEW);
            open.setDataAndType(uri, mimeType);
            open.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            int id = (int) (System.currentTimeMillis() & 0x7fffffff);
            PendingIntent tap = PendingIntent.getActivity(context, id, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification n = new NotificationCompat.Builder(context, CHANNEL)
                    .setSmallIcon(android.R.drawable.stat_sys_download_done)
                    .setContentTitle(fileName)
                    .setContentText("Download complete · Saved in Downloads")
                    .setContentIntent(tap)
                    .setAutoCancel(true)
                    .build();
            nm.notify(id, n);
        } catch (Exception ignored) {
            // notifications blocked or no app can open the file: nothing to do
        }
    }

    private static final String CHANNEL = "downloads";

    private void saveViaLegacyFile(PluginCall call, String fileName, String data) throws Exception {
        File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (!downloadsDir.exists()) {
            downloadsDir.mkdirs();
        }
        File target = new File(downloadsDir, fileName);
        try (FileOutputStream out = new FileOutputStream(target)) {
            out.write(data.getBytes(StandardCharsets.UTF_8));
        }
        Context context = getContext();
        notifyDownloaded(fileName, FileProvider.getUriForFile(context, context.getPackageName() + ".fileprovider", target), "text/csv");

        JSObject ret = new JSObject();
        ret.put("path", "Downloads/" + fileName);
        call.resolve(ret);
    }
}
