package com.repairstock.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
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
    permissions = { @Permission(strings = { android.Manifest.permission.WRITE_EXTERNAL_STORAGE }, alias = "storage") }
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

        JSObject ret = new JSObject();
        ret.put("path", "Downloads/" + fileName);
        call.resolve(ret);
    }

    private void saveViaLegacyFile(PluginCall call, String fileName, String data) throws Exception {
        File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
        if (!downloadsDir.exists()) {
            downloadsDir.mkdirs();
        }
        File target = new File(downloadsDir, fileName);
        try (FileOutputStream out = new FileOutputStream(target)) {
            out.write(data.getBytes(StandardCharsets.UTF_8));
        }

        JSObject ret = new JSObject();
        ret.put("path", "Downloads/" + fileName);
        call.resolve(ret);
    }
}
