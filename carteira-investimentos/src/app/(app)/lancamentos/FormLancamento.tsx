"use client";

import { useActionState, useEffect, useRef } from "react";
import { criarLancamento, editarLancamento, type EstadoLancamento } from "./actions";

export interface ValoresLancamento {
  id?: string;
  data: string;
  ticker: string;
  tipo: "compra" | "venda";
  quantidade: number;
  preco: number;
  custos: number;
  observacao: string | null;
}

const br = (n: number | undefined) => (n == null ? "" : String(n).replace(".", ","));

export function FormLancamento({ inicial, hoje, tickers }: { inicial?: ValoresLancamento; hoje: string; tickers: string[] }) {
  const editando = Boolean(inicial?.id);
  const [estado, acao, pendente] = useActionState<EstadoLancamento, FormData>(editando ? editarLancamento : criarLancamento, { ok: false, mensagem: "" });
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (estado.ok && !editando) ref.current?.reset();
  }, [estado, editando]);

  return (
    <form ref={ref} action={acao} className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-8">
      {inicial?.id && <input type="hidden" name="id" value={inicial.id} />}
      <label className="col-span-1 text-sm xl:col-span-1">
        Data
        <input type="date" name="data" max={hoje} defaultValue={inicial?.data ?? hoje} required className="campo mt-1" />
      </label>
      <label className="text-sm">
        Ticker
        <input name="ticker" list="lista-tickers" defaultValue={inicial?.ticker} required placeholder="ITSA4" className="campo mt-1 uppercase" autoCapitalize="characters" />
        <datalist id="lista-tickers">{tickers.map((t) => <option key={t} value={t} />)}</datalist>
      </label>
      <label className="text-sm">
        Operação
        <select name="tipo" defaultValue={inicial?.tipo ?? "compra"} className="campo mt-1">
          <option value="compra">Compra</option>
          <option value="venda">Venda</option>
        </select>
      </label>
      <label className="text-sm">
        Quantidade
        <input name="quantidade" inputMode="decimal" defaultValue={br(inicial?.quantidade)} required className="campo mt-1" />
      </label>
      <label className="text-sm">
        Preço (R$)
        <input name="preco" inputMode="decimal" defaultValue={br(inicial?.preco)} required placeholder="10,50" className="campo mt-1" />
      </label>
      <label className="text-sm">
        Custos (R$)
        <input name="custos" inputMode="decimal" defaultValue={br(inicial?.custos)} placeholder="0,00" className="campo mt-1" />
      </label>
      {!editando && (
        <label className="text-sm">
          Tipo (se novo)
          <select name="tipo_ativo" defaultValue="acao" className="campo mt-1">
            <option value="acao">Ação</option>
            <option value="fii">FII</option>
          </select>
        </label>
      )}
      <label className={`text-sm ${editando ? "col-span-2" : ""}`}>
        Observação
        <input name="observacao" defaultValue={inicial?.observacao ?? ""} className="campo mt-1" />
      </label>
      <div className="col-span-2 flex items-center gap-3 md:col-span-4 xl:col-span-8">
        <button className="btn-primario" disabled={pendente}>{pendente ? "Salvando…" : editando ? "Salvar alterações" : "Adicionar lançamento"}</button>
        {estado.mensagem && (
          <span role="status" className={`text-sm ${estado.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{estado.mensagem}</span>
        )}
      </div>
    </form>
  );
}
