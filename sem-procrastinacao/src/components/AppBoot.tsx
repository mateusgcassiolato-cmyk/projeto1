"use client";

import { useEffect } from "react";
import { snapshot, useStore } from "@/lib/store";
import { ACHIEVEMENTS, levelInfo, totalXp } from "@/lib/progress";

/**
 * Registra o service worker, pede armazenamento persistente e observa
 * o progresso para celebrar conquistas e subidas de nível.
 */
export function AppBoot() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    const check = () => {
      const s = useStore.getState();
      if (!s.hydrated) return;
      const d = snapshot();
      const have = new Set(s.achievements.map((a) => a.id));
      const fresh = ACHIEVEMENTS.filter((a) => !have.has(a.id) && a.check(d));
      const lvl = levelInfo(totalXp(d)).level;

      // primeira execução com dados antigos: registra sem festa
      const silent = s.achievements.length === 0 && s.lastLevel === 1 && fresh.length > 3;
      if (fresh.length) s.unlockAchievements(fresh.map((a) => a.id));
      if (lvl !== s.lastLevel) s.setLastLevel(lvl);
      if (silent) return;

      if (lvl > s.lastLevel) {
        s.celebrate({ emoji: "⭐", title: `Nível ${lvl}!`, sub: levelInfo(totalXp(d)).name });
      } else if (fresh.length) {
        const a = fresh[0];
        s.celebrate({ emoji: a.emoji, title: `Conquista: ${a.title}`, sub: a.text });
      }
    };
    const unsub = useStore.subscribe(() => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(check, 600);
    });
    check();
    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, []);

  return null;
}
