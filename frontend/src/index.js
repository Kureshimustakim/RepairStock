import React from "react";
import ReactDOM from "react-dom/client";
import "@fontsource-variable/inter";
import "@/index.css";
import App from "@/app/App";
import { setupKeyboard } from "@/shared/native/keyboard";
import { setupTheme } from "@/shared/lib/theme";

setupTheme();
setupKeyboard();

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);

// The app no longer uses a service worker. Remove one left by an older
// version, so the browser never serves an old cached copy.
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.getRegistrations().then((list) => list.forEach((r) => r.unregister())).catch(() => {});
}
// The Android back button is handled in shared/native/backNav.js.
