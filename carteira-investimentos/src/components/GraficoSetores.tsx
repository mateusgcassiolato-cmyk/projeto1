"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { formatarMoeda, formatarPct } from "@/lib/formato";

const CORES = ["#059669", "#6366f1", "#f59e0b", "#0ea5e9", "#ec4899", "#84cc16", "#8b5cf6", "#ef4444", "#14b8a6", "#a16207"];

export function GraficoSetores({ setores, limite }: { setores: { setor: string; valor: number; pct: number }[]; limite: number }) {
  return (
    <div className="cartao">
      <h2 className="font-semibold">Divisão por setor</h2>
      <p className="mb-2 text-xs text-slate-500 dark:text-slate-400">Limite por setor: {formatarPct(limite, 0)}</p>
      {setores.length === 0 ? (
        <p className="py-10 text-center text-sm text-slate-500">Sem posições.</p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={setores} dataKey="valor" nameKey="setor" innerRadius="55%" outerRadius="90%" paddingAngle={1} stroke="none">
                  {setores.map((s, i) => (
                    <Cell key={s.setor} fill={CORES[i % CORES.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v, n) => [formatarMoeda(Number(v)), String(n)]} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <ul className="space-y-1.5 self-center text-sm">
            {setores.map((s, i) => (
              <li key={s.setor} className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: CORES[i % CORES.length] }} aria-hidden />
                <span className="flex-1 truncate">{s.setor}</span>
                <span className={`tabular-nums ${s.pct > limite ? "font-semibold text-perda dark:text-perda-dark" : ""}`}>
                  {formatarPct(s.pct)}
                  {s.pct > limite && " ▲ acima do limite"}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
