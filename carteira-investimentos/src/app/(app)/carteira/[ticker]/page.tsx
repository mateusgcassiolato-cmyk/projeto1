import Link from "next/link";
import { notFound } from "next/navigation";
import { GraficoPreco } from "@/components/GraficoPreco";
import { StatusCotacoes } from "@/components/StatusCotacoes";
import { Indicador, Titulo, ValorSinal } from "@/components/Valor";
import { anosComPagamento, precoTetoBazin, somarDias, yieldOnCost } from "@/lib/calculos/proventos";
import { carregarCarteira, carregarHistorico } from "@/lib/dados";
import { formatarData, formatarMoeda, formatarNumero, formatarPct, formatarQuantidade } from "@/lib/formato";
import { FormAtivo } from "./FormAtivo";

export async function generateMetadata({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  return { title: ticker.toUpperCase() };
}

export default async function DetalheAtivo({ params }: { params: Promise<{ ticker: string }> }) {
  const ticker = (await params).ticker.toUpperCase();
  const d = await carregarCarteira();
  const ativo = d.ativos.find((a) => a.ticker === ticker);
  const linha = d.linhas.find((l) => l.ticker === ticker);
  const lancs = d.lancamentos.filter((l) => l.ticker === ticker);
  if (!ativo && lancs.length === 0) notFound();

  const hist = await carregarHistorico(d.supabase, [ticker], somarDias(d.hoje, -400));
  const pontos = (hist.get(ticker) ?? []).map(([data, preco]) => ({ data, preco }));
  if (linha?.cotacao != null && pontos.length && pontos[pontos.length - 1].data < d.hoje) pontos.push({ data: d.hoje, preco: linha.cotacao });

  const ano = Number(d.hoje.slice(0, 4));
  const meusProventos = d.proventosUsuario.filter((p) => p.ticker === ticker);
  const meusIds = new Set(meusProventos.map((p) => p.id));
  const proventosAtivo = d.proventos.filter((p) => p.ticker === ticker).sort((a, b) => (a.data_com < b.data_com ? 1 : -1));
  const bazin = precoTetoBazin(d.proventos, ticker, ano, Number(d.config.taxa_bazin), 5);
  const yoc = linha ? yieldOnCost(meusProventos, linha.valorInvestido, d.hoje) : null;
  const anosPag = anosComPagamento(d.proventos, ticker, ano, Number(d.config.anos_janela_pagamento ?? 6));
  const totalRecebido = meusProventos.filter((p) => p.situacao === "recebido").reduce((s, p) => s + p.valorLiquido, 0);

  return (
    <>
      <p className="mb-2 text-sm"><Link href="/carteira" className="text-emerald-700 hover:underline dark:text-emerald-400">← Carteira</Link></p>
      <Titulo>
        {ticker} <span className="text-base font-normal text-slate-500">{ativo?.nome ?? ""} · {ativo?.setor ?? ""}</span>
      </Titulo>
      <div className="mb-4"><StatusCotacoes {...d.cotacoes} semCotacao={d.cotacoes.semCotacao.filter((t) => t === ticker)} /></div>

      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Indicador rotulo="Cotação" valor={formatarMoeda(linha?.cotacao)} detalhe={<ValorSinal valor={linha?.variacaoDiaPct} tipo="pct" casas={2} />} />
        <Indicador
          rotulo="Posição"
          valor={formatarMoeda(linha?.valorAtual ?? 0)}
          detalhe={linha ? <>{formatarQuantidade(linha.quantidade)} × PM {formatarMoeda(linha.precoMedio)}</> : "Sem posição"}
        />
        <Indicador rotulo="Lucro/prejuízo" valor={<ValorSinal valor={linha?.lucro} />} detalhe={<>Realizado <ValorSinal valor={linha?.lucroRealizado ?? 0} /></>} />
        <Indicador rotulo="Proventos recebidos" valor={formatarMoeda(totalRecebido)} detalhe="líquidos, desde a 1ª compra" />
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="cartao lg:col-span-2">
          <h2 className="mb-2 font-semibold">Preço (12 meses)</h2>
          <GraficoPreco pontos={pontos} precoMedio={linha?.precoMedio ?? null} precoTeto={linha?.precoTeto ?? bazin?.precoTeto ?? null} />
        </div>
        <div className="cartao">
          <h2 className="mb-3 font-semibold">Indicadores</h2>
          <dl className="space-y-2 text-sm">
            {[
              ["DY 12 meses", formatarPct(linha?.dy12m)],
              ["Yield on cost (12m)", formatarPct(yoc)],
              ["DPA 12 meses", formatarMoeda(linha?.dpa12m)],
              ["DPA médio 5 anos", formatarMoeda(bazin?.dpaMedio)],
              [`Preço-teto Bazin (${formatarNumero(Number(d.config.taxa_bazin), 1)}%)`, formatarMoeda(bazin?.precoTeto)],
              ["Preço-teto c/ DPA projetado", formatarMoeda(linha?.precoTetoProjetado)],
              ["Preço-teto manual", formatarMoeda(ativo?.preco_teto_manual)],
              [`Anos com proventos (últimos ${d.config.anos_janela_pagamento ?? 6})`, String(anosPag)],
              ["Peso atual / alvo", linha ? `${formatarPct(linha.pesoAtual)} / ${formatarPct(linha.pesoAlvo)}` : "—"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2">
                <dt className="text-slate-500 dark:text-slate-400">{k}</dt>
                <dd className="font-medium tabular-nums">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-xs text-slate-500">ROE, payout e dívida/Ebitda entram com o status dos critérios (Fase 3).</p>
        </div>
      </section>

      <section className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="cartao overflow-hidden p-0">
          <h2 className="p-4 pb-2 font-semibold">Proventos</h2>
          <div className="max-h-96 overflow-auto">
            <table className="tabela">
              <thead>
                <tr><th>Data-com</th><th>Pagamento</th><th>Tipo</th><th className="num">Por cota</th><th className="num">Meu (líq.)</th></tr>
              </thead>
              <tbody>
                {proventosAtivo.map((p) => {
                  const meu = meusProventos.find((m) => m.id === p.id);
                  return (
                    <tr key={p.id} className={meusIds.has(p.id) ? "" : "text-slate-400 dark:text-slate-500"}>
                      <td>{formatarData(p.data_com)}</td>
                      <td>{formatarData(p.data_pagamento)}</td>
                      <td>{p.tipo === "jcp" ? "JCP" : p.tipo}</td>
                      <td className="num">{formatarNumero(p.valor_por_cota, 4)}</td>
                      <td className="num">
                        {meu ? (
                          <>
                            {formatarMoeda(meu.valorLiquido)}
                            {meu.situacao === "a_receber" && <span className="ml-1 text-xs text-amber-700 dark:text-amber-400">a receber</span>}
                          </>
                        ) : (
                          <span className="text-xs">não tinha na data-com</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {proventosAtivo.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">Sem proventos registrados.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        <div className="cartao overflow-hidden p-0">
          <h2 className="p-4 pb-2 font-semibold">Lançamentos</h2>
          <div className="max-h-96 overflow-auto">
            <table className="tabela">
              <thead><tr><th>Data</th><th>Tipo</th><th className="num">Qtd.</th><th className="num">Preço</th><th className="num">Custos</th></tr></thead>
              <tbody>
                {[...lancs].reverse().map((l) => (
                  <tr key={l.id}>
                    <td><Link href={`/lancamentos/${l.id}`} className="hover:underline">{formatarData(l.data)}</Link></td>
                    <td className="capitalize">{l.tipo}</td>
                    <td className="num">{formatarQuantidade(l.quantidade)}</td>
                    <td className="num">{formatarMoeda(l.preco)}</td>
                    <td className="num">{formatarMoeda(l.custos)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {ativo && (
        <section className="cartao mt-4">
          <h2 className="mb-3 font-semibold">Dados do ativo</h2>
          <FormAtivo ativo={ativo} />
        </section>
      )}
    </>
  );
}
