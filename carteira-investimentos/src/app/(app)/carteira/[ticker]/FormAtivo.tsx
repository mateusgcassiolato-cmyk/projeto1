"use client";

import { useActionState } from "react";
import { salvarAtivo, type EstadoForm } from "../actions";

export function FormAtivo({
  ativo,
}: {
  ativo: { ticker: string; nome: string | null; setor: string; tipo: string; peso_alvo: number; preco_teto_manual: number | null };
}) {
  const [estado, acao, pendente] = useActionState<EstadoForm, FormData>(salvarAtivo, { ok: false, mensagem: "" });
  const br = (n: number | null) => (n == null ? "" : String(n).replace(".", ","));
  return (
    <form action={acao} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="ticker" value={ativo.ticker} />
      <label className="text-sm">
        Nome
        <input name="nome" defaultValue={ativo.nome ?? ""} className="campo mt-1" />
      </label>
      <label className="text-sm">
        Setor
        <input name="setor" defaultValue={ativo.setor} className="campo mt-1" required />
      </label>
      <label className="text-sm">
        Tipo
        <select name="tipo" defaultValue={ativo.tipo} className="campo mt-1">
          <option value="acao">Ação</option>
          <option value="fii">FII</option>
        </select>
      </label>
      <label className="text-sm">
        Peso-alvo (%)
        <input name="peso_alvo" inputMode="decimal" defaultValue={br(ativo.peso_alvo)} className="campo mt-1" required />
      </label>
      <label className="text-sm sm:col-span-2">
        Preço-teto manual (R$) — deixe vazio para usar Bazin
        <input name="preco_teto_manual" inputMode="decimal" defaultValue={br(ativo.preco_teto_manual)} className="campo mt-1" />
      </label>
      <div className="flex items-center gap-3 sm:col-span-2">
        <button className="btn-primario" disabled={pendente}>{pendente ? "Salvando…" : "Salvar"}</button>
        {estado.mensagem && <span className={`text-sm ${estado.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{estado.mensagem}</span>}
      </div>
    </form>
  );
}
