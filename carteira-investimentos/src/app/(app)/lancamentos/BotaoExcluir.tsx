"use client";

import { Trash2 } from "lucide-react";
import { useTransition } from "react";
import { excluirLancamento } from "./actions";

export function BotaoExcluir({ id, descricao }: { id: string; descricao: string }) {
  const [pendente, iniciar] = useTransition();
  return (
    <button
      className="rounded p-1 text-slate-500 hover:bg-red-50 hover:text-red-700 disabled:opacity-50 dark:hover:bg-red-950"
      disabled={pendente}
      aria-label={`Excluir ${descricao}`}
      title="Excluir"
      onClick={() => {
        if (!window.confirm(`Excluir o lançamento ${descricao}?`)) return;
        iniciar(async () => {
          const r = await excluirLancamento(id);
          if (!r.ok) window.alert(r.mensagem);
        });
      }}
    >
      <Trash2 className="h-4 w-4" aria-hidden />
    </button>
  );
}
