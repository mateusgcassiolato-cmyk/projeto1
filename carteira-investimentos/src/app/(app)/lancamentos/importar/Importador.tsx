"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { chaveLancamento, importarCsv, type ResultadoImportacao } from "@/lib/csv";
import { formatarData, formatarMoeda, formatarQuantidade } from "@/lib/formato";
import { importarLancamentos } from "../actions";

const NOMES_FORMATO: Record<ResultadoImportacao["formato"], string> = {
  b3_negociacao: "Extrato de Negociação (B3)",
  b3_movimentacao: "Extrato de Movimentação (B3)",
  generico: "Planilha genérica",
  desconhecido: "Formato não reconhecido",
};

export function Importador({ chavesExistentes }: { chavesExistentes: string[] }) {
  const existentes = useMemo(() => new Set(chavesExistentes), [chavesExistentes]);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const [marcadas, setMarcadas] = useState<Set<number>>(new Set());
  const [mensagem, setMensagem] = useState<{ ok: boolean; texto: string } | null>(null);
  const [pendente, iniciar] = useTransition();
  const router = useRouter();

  async function aoEscolher(e: React.ChangeEvent<HTMLInputElement>) {
    setMensagem(null);
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;
    const buffer = await arquivo.arrayBuffer();
    // Extratos antigos podem vir em Latin-1; tenta UTF-8 primeiro.
    let texto = new TextDecoder("utf-8").decode(buffer);
    if (texto.includes("�")) texto = new TextDecoder("iso-8859-1").decode(buffer);
    const r = importarCsv(texto);
    setResultado(r);
    setMarcadas(new Set(r.linhas.map((l, i) => (existentes.has(chaveLancamento(l)) ? -1 : i)).filter((i) => i >= 0)));
  }

  function alternar(i: number) {
    const n = new Set(marcadas);
    if (n.has(i)) n.delete(i);
    else n.add(i);
    setMarcadas(n);
  }

  function salvar() {
    if (!resultado) return;
    const linhas = resultado.linhas.filter((_, i) => marcadas.has(i)).map(({ linha, ...l }) => l);
    iniciar(async () => {
      const r = await importarLancamentos(linhas);
      setMensagem({ ok: r.ok, texto: r.mensagem });
      if (r.ok) {
        setResultado(null);
        router.push("/lancamentos");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="cartao">
        <label className="block text-sm font-medium" htmlFor="arquivo">Arquivo CSV</label>
        <input id="arquivo" type="file" accept=".csv,text/csv,text/plain" onChange={aoEscolher} className="mt-2 block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-700 file:px-3 file:py-2 file:text-white" />
        <details className="mt-3 text-sm text-slate-600 dark:text-slate-300">
          <summary className="cursor-pointer font-medium">Formatos aceitos</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li><strong>B3 – Negociação</strong>: Área do Investidor → Extratos → Negociação → exportar (salve a planilha como CSV).</li>
            <li><strong>B3 – Movimentação</strong>: só as linhas “Transferência - Liquidação” viram compra (Crédito) ou venda (Débito). Proventos são ignorados.</li>
            <li><strong>Genérico</strong>: cabeçalho <code>data;ticker;tipo;quantidade;preco;custos</code> (tipo = compra/venda; datas DD/MM/AAAA ou AAAA-MM-DD).</li>
          </ul>
        </details>
      </div>

      {resultado && (
        <div className="cartao overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <h2 className="font-semibold">Conferência — {NOMES_FORMATO[resultado.formato]}</h2>
              <p className="text-sm text-slate-500">
                {resultado.linhas.length} operação(ões) lida(s), {marcadas.size} selecionada(s), {resultado.ignoradas.length} linha(s) ignorada(s). Possíveis duplicadas vêm desmarcadas.
              </p>
            </div>
            <div className="flex gap-2">
              <button className="btn-secundario" onClick={() => { setResultado(null); setMensagem(null); }}>Cancelar</button>
              <button className="btn-primario" onClick={salvar} disabled={pendente || marcadas.size === 0}>
                {pendente ? "Salvando…" : `Salvar ${marcadas.size} lançamento(s)`}
              </button>
            </div>
          </div>
          {resultado.linhas.length > 0 && (
            <div className="max-h-[28rem] overflow-auto">
              <table className="tabela">
                <thead>
                  <tr>
                    <th><span className="sr-only">Selecionar</span></th><th>Linha</th><th>Data</th><th>Ativo</th><th>Operação</th>
                    <th className="num">Qtd.</th><th className="num">Preço</th><th className="num">Custos</th><th>Situação</th>
                  </tr>
                </thead>
                <tbody>
                  {resultado.linhas.map((l, i) => {
                    const dup = existentes.has(chaveLancamento(l));
                    return (
                      <tr key={i} className={marcadas.has(i) ? "" : "opacity-60"}>
                        <td><input type="checkbox" checked={marcadas.has(i)} onChange={() => alternar(i)} aria-label={`Importar linha ${l.linha}`} /></td>
                        <td className="text-slate-500">{l.linha}</td>
                        <td>{formatarData(l.data)}</td>
                        <td className="font-semibold">{l.ticker}</td>
                        <td>{l.tipo === "compra" ? "▲ Compra" : "▼ Venda"}</td>
                        <td className="num">{formatarQuantidade(l.quantidade)}</td>
                        <td className="num">{formatarMoeda(l.preco)}</td>
                        <td className="num">{formatarMoeda(l.custos)}</td>
                        <td className="text-xs">{dup ? <span className="text-amber-700 dark:text-amber-400">possível duplicada</span> : "nova"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {resultado.ignoradas.length > 0 && (
            <details className="border-t border-slate-200 p-4 text-sm dark:border-slate-800">
              <summary className="cursor-pointer font-medium">Linhas ignoradas ({resultado.ignoradas.length})</summary>
              <ul className="mt-2 space-y-1">
                {resultado.ignoradas.map((ig) => (
                  <li key={ig.linha} className="text-slate-600 dark:text-slate-300">
                    Linha {ig.linha}: {ig.motivo}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {mensagem && <p role="status" className={`text-sm ${mensagem.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>{mensagem.texto}</p>}
    </div>
  );
}
