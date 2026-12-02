import Link from "next/link";
import { StatusCotacoes } from "@/components/StatusCotacoes";
import { Titulo, ValorSinal } from "@/components/Valor";
import { carregarCarteira } from "@/lib/dados";
import { formatarMoeda, formatarNumero, formatarPct, formatarQuantidade } from "@/lib/formato";

export const metadata = { title: "Carteira" };

export default async function PaginaCarteira() {
  const d = await carregarCarteira();
  const t = d.totais;
  const limiteAtivo = Number(d.config.concentracao_max_ativo);

  return (
    <>
      <Titulo acoes={<Link href="/lancamentos" className="btn-primario">Novo lançamento</Link>}>Carteira</Titulo>
      <div className="mb-4">
        <StatusCotacoes {...d.cotacoes} />
      </div>

      <div className="cartao overflow-hidden p-0">
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead>
              <tr>
                <th>Ativo</th>
                <th className="num">Qtd.</th>
                <th className="num">Preço médio</th>
                <th className="num">Cotação</th>
                <th className="num">Dia</th>
                <th className="num">Lucro/prejuízo</th>
                <th className="num">Peso atual / alvo</th>
                <th className="num">DY 12m</th>
                <th className="num">Preço-teto</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {d.linhas.map((l) => (
                <tr key={l.ticker}>
                  <td>
                    <Link href={`/carteira/${l.ticker}`} className="font-semibold text-emerald-800 hover:underline dark:text-emerald-400">
                      {l.ticker}
                    </Link>
                    <div className="max-w-[11rem] truncate text-xs text-slate-500 dark:text-slate-400">{l.nome ?? l.setor}</div>
                  </td>
                  <td className="num">{formatarQuantidade(l.quantidade)}</td>
                  <td className="num">{formatarMoeda(l.precoMedio)}</td>
                  <td className="num">
                    {formatarMoeda(l.cotacao)}
                    {l.origemCotacao && l.origemCotacao !== "brapi" && (
                      <span className="ml-1 text-xs text-amber-700 dark:text-amber-400" title="Último preço salvo">*</span>
                    )}
                  </td>
                  <td className="num"><ValorSinal valor={l.variacaoDiaPct} tipo="pct" casas={2} /></td>
                  <td className="num">
                    <ValorSinal valor={l.lucro} />
                    <div className="text-xs"><ValorSinal valor={l.lucroPct} tipo="pct" /></div>
                  </td>
                  <td className="num">
                    <span className={l.pesoAtual > limiteAtivo ? "font-semibold text-perda dark:text-perda-dark" : ""}>{formatarPct(l.pesoAtual)}</span>
                    <span className="text-slate-400"> / {formatarPct(l.pesoAlvo)}</span>
                    <div className={`text-xs ${l.desvioRelevante ? "font-semibold" : "text-slate-500"}`}>
                      {l.desvioRelevante && <span aria-hidden>⚠ </span>}
                      <ValorSinal valor={l.desvio} tipo="pp" />
                      {l.desvioRelevante && <span className="sr-only"> desvio acima do limite</span>}
                    </div>
                  </td>
                  <td className="num">{formatarPct(l.dy12m)}</td>
                  <td className="num">
                    {formatarMoeda(l.precoTeto)}
                    {l.precoTeto != null && l.cotacao != null && (
                      <div className="text-xs">
                        {l.cotacao <= l.precoTeto ? (
                          <span className="text-ganho dark:text-ganho-dark">✓ abaixo do teto</span>
                        ) : (
                          <span className="text-perda dark:text-perda-dark">✕ acima do teto</span>
                        )}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-500 dark:bg-slate-800 dark:text-slate-400" title="Avaliação dos critérios chega na Fase 3">
                      em breve
                    </span>
                  </td>
                </tr>
              ))}
              {d.linhas.length === 0 && (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    Nenhuma posição. <Link href="/lancamentos" className="text-emerald-700 underline">Registre uma compra</Link>.
                  </td>
                </tr>
              )}
            </tbody>
            {d.linhas.length > 0 && (
              <tfoot className="font-semibold">
                <tr>
                  <td>Total</td>
                  <td />
                  <td className="num">{formatarMoeda(t.investido)}</td>
                  <td className="num">{formatarMoeda(t.patrimonio)}</td>
                  <td className="num"><ValorSinal valor={t.variacaoDiaPct} tipo="pct" casas={2} /></td>
                  <td className="num">
                    <ValorSinal valor={t.lucro} />
                    <div className="text-xs"><ValorSinal valor={t.lucroPct} tipo="pct" /></div>
                  </td>
                  <td className="num">{formatarPct(100)}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      <div className="mt-3 space-y-1 text-xs text-slate-500 dark:text-slate-400">
        <p>Lucro realizado em vendas: <ValorSinal valor={t.lucroRealizado} /> (fora do lucro/prejuízo acima).</p>
        <p>
          Preço-teto: método Bazin (média do DPA de 5 anos ÷ {formatarPct(Number(d.config.taxa_bazin), 1)}) ou valor manual. Desvio de peso destacado acima de{" "}
          {formatarNumero(Number(d.config.desvio_peso_alerta), 1)} p.p. Peso por ativo acima de {formatarPct(limiteAtivo, 0)} em vermelho.
        </p>
      </div>
    </>
  );
}
