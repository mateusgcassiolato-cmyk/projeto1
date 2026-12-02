import Link from "next/link";
import { Pencil, Upload } from "lucide-react";
import { Titulo } from "@/components/Valor";
import { exigirUsuario, selecionarTodos } from "@/lib/dados";
import { formatarData, formatarMoeda, formatarQuantidade, hojeBrasilia } from "@/lib/formato";
import { BotaoExcluir } from "./BotaoExcluir";
import { FormLancamento } from "./FormLancamento";

export const metadata = { title: "Lançamentos" };

export default async function PaginaLancamentos({ searchParams }: { searchParams: Promise<{ ticker?: string; ok?: string }> }) {
  const { ticker, ok } = await searchParams;
  const { supabase } = await exigirUsuario();
  const [lancs, ativos] = await Promise.all([
    selecionarTodos<any>((de, ate) => {
      let q = supabase.from("lancamentos").select("*").order("data", { ascending: false }).order("criado_em", { ascending: false });
      if (ticker) q = q.eq("ticker", ticker.toUpperCase());
      return q.range(de, ate);
    }),
    supabase.from("ativos").select("ticker").order("ticker"),
  ]);
  const tickers = (ativos.data ?? []).map((a: any) => a.ticker);

  return (
    <>
      <Titulo acoes={<Link href="/lancamentos/importar" className="btn-secundario"><Upload className="h-4 w-4" aria-hidden /> Importar CSV</Link>}>
        Lançamentos
      </Titulo>
      {ok === "editado" && <p className="mb-3 text-sm text-emerald-700 dark:text-emerald-400">Lançamento atualizado.</p>}

      <section className="cartao mb-4">
        <h2 className="mb-3 font-semibold">Novo lançamento</h2>
        <FormLancamento hoje={hojeBrasilia()} tickers={tickers} />
      </section>

      <section className="cartao overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 p-4 pb-2">
          <h2 className="font-semibold">Histórico ({lancs.length})</h2>
          <form className="flex items-center gap-2" method="get">
            <label htmlFor="filtro" className="sr-only">Filtrar por ticker</label>
            <select id="filtro" name="ticker" defaultValue={ticker?.toUpperCase() ?? ""} className="campo w-36 py-1.5">
              <option value="">Todos</option>
              {tickers.map((t: string) => <option key={t} value={t}>{t}</option>)}
            </select>
            <button className="btn-secundario py-1.5">Filtrar</button>
          </form>
        </div>
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Data</th><th>Ativo</th><th>Operação</th><th className="num">Qtd.</th><th className="num">Preço</th>
                <th className="num">Custos</th><th className="num">Total</th><th>Obs.</th><th><span className="sr-only">Ações</span></th>
              </tr>
            </thead>
            <tbody>
              {lancs.map((l: any) => {
                const total = Number(l.quantidade) * Number(l.preco) + (l.tipo === "compra" ? 1 : -1) * Number(l.custos);
                const desc = `${l.tipo} ${l.ticker} de ${formatarData(l.data)}`;
                return (
                  <tr key={l.id}>
                    <td>{formatarData(l.data)}</td>
                    <td className="font-semibold">
                      <Link href={`/carteira/${l.ticker}`} className="hover:underline">{l.ticker}</Link>
                      {l.exemplo && <span className="ml-1 rounded bg-amber-100 px-1 text-[10px] font-medium text-amber-800 dark:bg-amber-900 dark:text-amber-200">exemplo</span>}
                    </td>
                    <td>
                      <span className={l.tipo === "compra" ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}>
                        {l.tipo === "compra" ? "▲ Compra" : "▼ Venda"}
                      </span>
                    </td>
                    <td className="num">{formatarQuantidade(Number(l.quantidade))}</td>
                    <td className="num">{formatarMoeda(Number(l.preco))}</td>
                    <td className="num">{formatarMoeda(Number(l.custos))}</td>
                    <td className="num">{formatarMoeda(total)}</td>
                    <td className="max-w-[12rem] truncate text-xs text-slate-500">{l.observacao}</td>
                    <td className="flex items-center gap-1">
                      <Link href={`/lancamentos/${l.id}`} className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label={`Editar ${desc}`} title="Editar">
                        <Pencil className="h-4 w-4" aria-hidden />
                      </Link>
                      <BotaoExcluir id={l.id} descricao={desc} />
                    </td>
                  </tr>
                );
              })}
              {lancs.length === 0 && <tr><td colSpan={9} className="py-10 text-center text-slate-500">Nenhum lançamento.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
