"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { Mic, MicOff, Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { buzz } from "@/lib/feedback";
import { Sheet, Toast } from "./ui";

type Recognition = any;

/** Botão “+” flutuante: captura rápida para a caixa de entrada, por texto ou voz. */
export function QuickCapture() {
  const path = usePathname() || "/";
  const hydrated = useStore((s) => s.hydrated);
  const hasFocusBanner = useStore((s) => !!s.activeFocus && !s.focusVisible);
  const focusOpen = useStore((s) => s.focusVisible);
  const addTask = useStore((s) => s.addTask);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [canVoice, setCanVoice] = useState(false);
  const rec = useRef<Recognition>(null);

  useEffect(() => {
    const w = window as any;
    setCanVoice(!!(w.SpeechRecognition || w.webkitSpeechRecognition));
  }, []);

  if (!hydrated || focusOpen || path.startsWith("/rituais/")) return null;

  const save = () => {
    const t = text.trim();
    if (!t) return;
    addTask(t);
    setText("");
    setOpen(false);
    buzz(20);
    setToast("Guardado na caixa de entrada ✓");
  };

  const toggleVoice = () => {
    if (listening) {
      rec.current?.stop();
      return;
    }
    const w = window as any;
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) return;
    const r = new SR();
    r.lang = "pt-BR";
    r.interimResults = true;
    r.continuous = false;
    const base = text ? text.trim() + " " : "";
    r.onresult = (e: any) => {
      const said = Array.from(e.results as ArrayLike<any>).map((x: any) => x[0].transcript).join("");
      setText(base + said);
    };
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    rec.current = r;
    setListening(true);
    buzz(15);
    r.start();
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label="Captura rápida"
        className={`fixed right-4 z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-black shadow-lg shadow-brand/25 transition active:scale-95 ${hasFocusBanner ? "bottom-[140px]" : "bottom-[88px]"}`}
      >
        <Plus size={26} strokeWidth={2.6} />
      </button>

      <Sheet
        open={open}
        onClose={() => {
          rec.current?.stop();
          setOpen(false);
        }}
        title="Captura rápida"
      >
        <p className="muted mb-3">Tire da cabeça. Vai para a caixa de entrada e você decide depois.</p>
        <div className="flex gap-2">
          <input
            className="input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && save()}
            placeholder={listening ? "Ouvindo…" : "Ideia, tarefa, lembrete…"}
            autoFocus
          />
          {canVoice && (
            <button onClick={toggleVoice} className={`btn shrink-0 px-4 ${listening ? "animate-pulse bg-red-500 text-white" : "bg-ink-600 text-white"}`} aria-label="Ditar por voz">
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          )}
        </div>
        <button onClick={save} disabled={!text.trim()} className="btn-primary mt-3 w-full">
          Guardar na caixa
        </button>
      </Sheet>
      <Toast msg={toast} onDone={() => setToast(null)} />
    </>
  );
}
