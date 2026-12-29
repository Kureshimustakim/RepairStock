package com.repairstock.app;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

// The light or dark look (chosen in the app's Settings) for the parts of the
// screen the page does not draw itself: the phone's top and bottom bars, and
// the empty window until the page has loaded. Used by shared/lib/theme.js.
@CapacitorPlugin(name = "AppTheme")
public class AppThemePlugin extends Plugin {

    private static final String PREFS = "repairstock";
    private static final String BACKGROUND = "bars_background";
    private static final String DARK = "bars_dark";

    // Start with last time's colours, so a dark app does not open white
    @Override
    public void load() {
        SharedPreferences saved = getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        String background = saved.getString(BACKGROUND, null);
        if (background != null) paint(Color.parseColor(background), saved.getBoolean(DARK, false));
    }

    @PluginMethod
    public void setBars(PluginCall call) {
        String background = call.getString("background", "");
        boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        if (!background.matches("#[0-9A-Fa-f]{6}")) {
            call.reject("Not a colour: " + background);
            return;
        }
        getContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit()
            .putString(BACKGROUND, background).putBoolean(DARK, dark).apply();
        getActivity().runOnUiThread(() -> {
            paint(Color.parseColor(background), dark);
            call.resolve();
        });
    }

    // Is the phone itself in its dark mode? (Settings: Auto)
    @PluginMethod
    public void isNight(PluginCall call) {
        int mode = getContext().getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK;
        JSObject ret = new JSObject();
        ret.put("night", mode == Configuration.UI_MODE_NIGHT_YES);
        call.resolve(ret);
    }

    @SuppressWarnings("deprecation") // the two bar colours still count before Android 15
    private void paint(int background, boolean dark) {
        Window window = getActivity().getWindow();
        window.getDecorView().setBackgroundColor(background); // Android 15+: shows behind both bars
        window.setStatusBarColor(background);
        // Before Android 8 the bottom bar can't have dark buttons, so it stays black there
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) window.setNavigationBarColor(background);
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(window, window.getDecorView());
        bars.setAppearanceLightStatusBars(!dark);
        bars.setAppearanceLightNavigationBars(!dark);
        getBridge().getWebView().setBackgroundColor(background);
    }
}
