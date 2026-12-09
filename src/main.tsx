import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource-variable/plus-jakarta-sans/wght-italic.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/dm-sans/wght-italic.css";
import "@fontsource-variable/jetbrains-mono";
import App from "./App.tsx";
import "./index.css";
import { registerServiceWorkerAndSync } from "./client/utils/sync";
import { requestPersistentStorage } from "./client/utils/persistentStorage";
import { ensureStarted as startConnectivity } from "./client/connectivity";

// Register Service Worker + ask for persistent storage (offline queue/cache)
registerServiceWorkerAndSync();
void requestPersistentStorage();
startConnectivity();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
