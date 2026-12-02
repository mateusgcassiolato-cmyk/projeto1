import Link from "next/link";
import { GraficoEvolucao } from "@/components/GraficoEvolucao";
import { GraficoSetores } from "@/components/GraficoSetores";
import { StatusCotacoes } from "@/components/StatusCotacoes";
import { Indicador, Titulo, ValorSinal } from "@/components/Valor";
import { somarDias } from "@/lib/calculos/proventos";
import { rentabilidadeSimples } from "@/lib/calculos/rentabilidade";
import { carregarCarteira } from "@/lib/dados";
import { montarEvolucao } from "@/lib/evolucao";
import { formatarData, formatarMoeda, formatarPctSinal } from "@/lib/formato";

export const metadata = { title: "Visão geral" };

export default async function VisaoGeral() {
  const d = await carregarCarteira({ historico: true });
  const evolucao = await montarEvolucao(d.supabase, d);
  const ano = d.hoje.slice(0, 4);

  const recebidosAno = d.proventosUsuario.filter((p) => p.situacao === "recebido" && p.data_pagamento?.startsWith(ano));
  const proventosAno = recebidosAno.reduce((s, p) => s + p.valorLiquido, 0);
  const aReceber = d.proventosUsuario.filter((p) => p.situacao === "a_receber").reduce((s, p) => s + p.valorLiquido, 0);
  const proventosTotal = d.proventosUsuario.filter((p) => p.situacao === "recebido").reduce((s, p) => s + p.valorLiquido, 0);
  const simples = rentabilidadeSimples(d.lancamentos, d.totais.patrimonio, proventosTotal);

  // Setores
  const porSetor = new Map<string, number>();
  d.linhas.forEach((l) => porSetor.set(l.setor, (porSetor.get(l.setor) ?? 0) + l.valorAtual));
  const setores = Array.from(porSetor.entries())
    .map(([setor, valor]) => ({ setor, valor, pct: d.totais.patrimonio > 0 ? (valor / d.totais.patrimonio) * 100 : 0 }))
    .sort((a, b) => b.valor - a.valor);

  // Próximos eventos (60 dias)
  const limite = somarDias(d.hoje, 60);
  const eventos = [
    ...d.proventosUsuario
      .filter((p) => p.data_com >= d.hoje && p.data_com <= limite)
      .map((p) => ({ data: p.data_com, rotulo: "Data-com", p })),
    ...d.proventosUsuario
      .filter((p) => p.situacao === "a_receber" && p.data_pagamento && p.data_pagamento >= d.hoje && p.data_pagamento <= limite)
      .map((p) => ({ data: p.data_pagamento as string, rotulo: "Pagamento", p })),
  ]
    .sort((a, b) => (a.data < b.data ? -1 : 1))
    .slice(0, 8);

  const { data: avisos } = await d.supabase
    .from("avisos")
    .select("id, tipo, ticker, mensagem, criado_em")
    .eq("lido", false)
    .order("criado_em", { ascending: false })
    .limit(5);

  return (
    <>
      <Titulo>Visão geral</Titulo>
      <div className="mb-4">
        <StatusCotacoes {...d.cotacoes} />
      </div>

      {d.linhas.length === 0 ? (
        <div className="cartao py-12 text-center">
          <p className="mb-4 text-slate-600 dark:text-slate-300">Sua carteira ainda está vazia.</p>
          <Link href="/lancamentos" className="btn-primario">Registrar a primeira compra</Link>
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label="Resumo">
            <Indicador
              rotulo="Patrimônio"
              valor={formatarMoeda(d.totais.patrimonio)}
              detalhe={
                <>
                  Investido {formatarMoeda(d.totais.investido)} · <ValorSinal valor={d.totais.lucroPct} tipo="pct" />
                </>
              }
            />
            <Indicador
              rotulo="Variação do dia"
              valor={<ValorSinal valor={d.totais.variacaoDia} />}
              detalhe={<ValorSinal valor={d.totais.variacaoDiaPct} tipo="pct" casas={2} />}
            />
            <Indicador
              rotulo={`Rentabilidade em ${ano}`}
              valor={<ValorSinal valor={evolucao.rentabilidadeAno} tipo="pct" casas={2} />}
              detalhe={
                <>
                  Sem proventos {formatarPctSinal(evolucao.rentabilidadeAnoSemProventos, 2)} · Simples (total){" "}
                  {formatarPctSinal(simples, 2)}
                </>
              }
            />
            <Indicador
              rotulo={`Proventos em ${ano}`}
              valor={formatarMoeda(proventosAno)}
              detalhe={<>A receber {formatarMoeda(aReceber)} (líquido)</>}
            />
          </section>

          <section className="mt-4 grid gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <GraficoEvolucao pontos={evolucao.pontos} />
              {evolucao.cdiIndisponivel && <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">CDI indisponível no momento (API do Banco Central).</p>}
            </div>
            <GraficoSetores setores={setores} limite={Number(d.config.concentracao_max_setor)} />
          </section>

          <section className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="cartao">
              <h2 className="mb-3 font-semibold">Próximos eventos</h2>
              {eventos.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum evento nos próximos 60 dias.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {eventos.map((e, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 py-2">
                      <span>
                        <span className="font-medium">{formatarData(e.data)}</span> · {e.rotulo} ·{" "}
                        <Link href={`/carteira/${e.p.ticker}`} className="font-semibold hover:underline">{e.p.ticker}</Link>{" "}
                        <span className="text-slate-500">({e.p.tipo === "jcp" ? "JCP" : e.p.tipo})</span>
                      </span>
                      <span className="tabular-nums">{formatarMoeda(e.p.valorLiquido)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="cartao">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="font-semibold">Avisos não lidos</h2>
                <Link href="/avisos" className="text-sm text-emerald-700 hover:underline dark:text-emerald-400">Ver todos</Link>
              </div>
              {!avisos || avisos.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum aviso pendente.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {avisos.map((a) => (
                    <li key={a.id} className="rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/50">
                      {a.ticker && <span className="mr-1 font-semibold">{a.ticker}:</span>}
                      {a.mensagem}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </>
  );
}
