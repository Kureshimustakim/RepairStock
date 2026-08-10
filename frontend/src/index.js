import React from "react";
import ReactDOM from "react-dom/client";
import "@/index.css";
import App from "@/App";
import { initTheme } from "@/utils/theme";

initTheme();

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// Skip inside the Capacitor native shell: the app is already bundled locally,
// and a persisted WebView cache can serve a stale UI after an app update.
if ("serviceWorker" in navigator && !window.Capacitor) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/service-worker.js")
      .catch((error) => console.error("Service worker registration failed:", error));
  });
}

// Handle the Android hardware back button ourselves: the WebView's default
// back-stack doesn't reliably track React Router's client-side navigation,
// so the default Capacitor behavior can drop straight to the home screen
// instead of going back a screen within the app.
if (window.Capacitor) {
  import("@capacitor/app").then(({ App: CapacitorApp }) => {
    CapacitorApp.addListener("backButton", () => {
      const idx = window.history.state?.idx;
      if (typeof idx === "number" && idx > 0) {
        window.history.back();
      } else {
        CapacitorApp.exitApp();
      }
    });
  });
}
