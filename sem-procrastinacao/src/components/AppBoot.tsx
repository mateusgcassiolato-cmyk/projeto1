"use client";

import { useEffect } from "react";

/** Registra o service worker (app offline/instalável) e pede armazenamento persistente. */
export function AppBoot() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // Evita que o Android apague os dados locais quando faltar espaço
    navigator.storage?.persist?.().catch(() => {});
  }, []);
  return null;
}
