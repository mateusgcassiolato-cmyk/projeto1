"use client";

import { useStore } from "./store";

let ctx: AudioContext | null = null;

/** Som curto e suave (sem arquivos de áudio). */
export function chime(kind: "done" | "big" = "done") {
  if (!useStore.getState().settings.sounds) return;
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    ctx ??= new AC();
    const notes = kind === "big" ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 987.77];
    notes.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const t = ctx!.currentTime + i * 0.09;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      o.connect(g).connect(ctx!.destination);
      o.start(t);
      o.stop(t + 0.4);
    });
  } catch {}
}

export function buzz(pattern: number | number[] = 30) {
  try {
    // o navegador só permite vibrar depois de um toque do usuário
    const ua = (navigator as unknown as { userActivation?: { hasBeenActive: boolean } }).userActivation;
    if (ua && !ua.hasBeenActive) return;
    navigator.vibrate?.(pattern);
  } catch {}
}

/** Pequena recompensa ao concluir algo. */
export function reward() {
  buzz(25);
  chime("done");
}
