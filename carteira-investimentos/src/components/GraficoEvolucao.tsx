"use client";

import { useMemo, useState } from "react";
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatarData, formatarDataCurta, formatarPctSinal } from "@/lib/formato";

export interface PontoEvolucao {
  data: string;
  carteira: number | null;
  cdi: number | null;
  ibov: number | null;
}

const PERIODOS = [
  { id: "1m", rotulo: "1 mês", meses: 1 },
  { id: "6m", rotulo: "6 meses", meses: 6 },
  { id: "1a", rotulo: "1 ano", meses: 12 },
  { id: "tudo", rotulo: "Tudo", meses: 0 },
] as const;

function inicioPeriodo(ultima: string, meses: number): string {
  const d = new Date(`${ultima}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - meses);
  return d.toISOString().slice(0, 10);
}

function rebase(pontos: PontoEvolucao[], chave: "carteira" | "cdi" | "ibov") {
  const primeiro = pontos.find((p) => p[chave] != null)?.[chave];
  if (primeiro == null) return pontos.map(() => null);
  const base = 1 + primeiro / 100;
  return pontos.map((p) => (p[chave] == null ? null : ((1 + (p[chave] as number) / 100) / base - 1) * 100));
}

export function GraficoEvolucao({ pontos }: { pontos: PontoEvolucao[] }) {
  const [periodo, setPeriodo] = useState<(typeof PERIODOS)[number]["id"]>("1a");

  const dados = useMemo(() => {
    if (pontos.length === 0) return [];
    const p = PERIODOS.find((x) => x.id === periodo)!;
    const inicio = p.meses ? inicioPeriodo(pontos[pontos.length - 1].data, p.meses) : pontos[0].data;
    const janela = pontos.filter((x) => x.data >= inicio);
    const c = rebase(janela, "carteira");
    const d = rebase(janela, "cdi");
    const i = rebase(janela, "ibov");
    return janela.map((x, k) => ({ data: x.data, carteira: c[k], cdi: d[k], ibov: i[k] }));
  }, [pontos, periodo]);

  const ultimo = dados[dados.length - 1];

  return (
    <div className="cartao">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold">Evolução da rentabilidade</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Carteira (TWR, com proventos) × CDI × Ibovespa</p>
        </div>
        <div className="flex rounded-lg border border-slate-200 p-0.5 dark:border-slate-700" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button
              key={p.id}
              onClick={() => setPeriodo(p.id)}
              aria-pressed={periodo === p.id}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                periodo === p.id ? "bg-emerald-700 text-white dark:bg-emerald-600" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              {p.rotulo}
            </button>
          ))}
        </div>
      </div>
      {dados.length < 2 ? (
        <p className="py-16 text-center text-sm text-slate-500">Ainda não há histórico suficiente para o gráfico.</p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span>Carteira: <strong>{formatarPctSinal(ultimo?.carteira)}</strong></span>
            <span>CDI: <strong>{formatarPctSinal(ultimo?.cdi)}</strong></span>
            <span>Ibovespa: <strong>{formatarPctSinal(ultimo?.ibov)}</strong></span>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dados} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} />
                <XAxis dataKey="data" tickFormatter={formatarDataCurta} tick={{ fontSize: 11, fill: "currentColor" }} minTickGap={32} stroke="currentColor" strokeOpacity={0.3} />
                <YAxis tickFormatter={(v) => formatarPctSinal(v, 0)} tick={{ fontSize: 11, fill: "currentColor" }} width={56} stroke="currentColor" strokeOpacity={0.3} />
                <Tooltip
                  formatter={(v, nome) => [formatarPctSinal(Number(v), 2), String(nome)]}
                  labelFormatter={(l) => formatarData(String(l))}
                  contentStyle={{ fontSize: 12, borderRadius: 8 }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line type="monotone" dataKey="carteira" name="Carteira" stroke="#059669" strokeWidth={2.2} dot={false} connectNulls />
                <Line type="monotone" dataKey="cdi" name="CDI" stroke="#6366f1" strokeWidth={1.6} strokeDasharray="5 3" dot={false} connectNulls />
                <Line type="monotone" dataKey="ibov" name="Ibovespa" stroke="#f59e0b" strokeWidth={1.6} dot={false} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </div>
  );
}
