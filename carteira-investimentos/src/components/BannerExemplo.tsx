"use client";

import { useState, useTransition } from "react";
import { comecarMinhaCarteira } from "@/app/(app)/acoes";

export function BannerExemplo() {
  const [pendente, iniciar] = useTransition();
  const [erro, setErro] = useState<string | null>(null);

  function confirmar() {
    const ok = window.confirm(
      "Apagar todos os dados de exemplo?\n\nSerão removidos apenas os ativos, lançamentos, proventos, histórico e avisos marcados como exemplo. Seus dados reais (se houver) não serão tocados.",
    );
    if (!ok) return;
    setErro(null);
    iniciar(async () => {
      const r = await comecarMinhaCarteira();
      if (!r.ok) setErro(r.mensagem);
    });
  }

  return (
    <div className="sticky top-0 z-20 border-b border-amber-300 bg-amber-50 px-4 py-2 text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          <span aria-hidden>⚠️ </span>Você está vendo dados de exemplo
        </p>
        <div className="flex items-center gap-3">
          {erro && <span className="text-xs text-red-700 dark:text-red-400">{erro}</span>}
          <button onClick={confirmar} disabled={pendente} className="btn bg-amber-600 px-3 py-1.5 text-white hover:bg-amber-700">
            {pendente ? "Apagando…" : "Começar minha carteira"}
          </button>
        </div>
      </div>
    </div>
  );
}
