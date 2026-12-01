import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerServiceWorkerAndSync } from "./client/utils/sync";
import { requestPersistentStorage } from "./client/utils/persistentStorage";

// Register Service Worker + ask for persistent storage (offline queue/cache)
registerServiceWorkerAndSync();
void requestPersistentStorage();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
