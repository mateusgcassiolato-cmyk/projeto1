"use client";

import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatarData, formatarDataCurta, formatarMoeda } from "@/lib/formato";

export function GraficoPreco({
  pontos,
  precoMedio,
  precoTeto,
}: {
  pontos: { data: string; preco: number }[];
  precoMedio: number | null;
  precoTeto: number | null;
}) {
  if (pontos.length < 2) return <p className="py-16 text-center text-sm text-slate-500">Sem histórico de preços.</p>;
  return (
    <div className="h-64">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={pontos} margin={{ top: 5, right: 8, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.12} />
          <XAxis dataKey="data" tickFormatter={formatarDataCurta} tick={{ fontSize: 11, fill: "currentColor" }} minTickGap={32} stroke="currentColor" strokeOpacity={0.3} />
          <YAxis domain={["auto", "auto"]} tickFormatter={(v) => formatarMoeda(v).replace("R$ ", "")} tick={{ fontSize: 11, fill: "currentColor" }} width={56} stroke="currentColor" strokeOpacity={0.3} />
          <Tooltip formatter={(v) => [formatarMoeda(Number(v)), "Fechamento"]} labelFormatter={(l) => formatarData(String(l))} contentStyle={{ fontSize: 12, borderRadius: 8 }} />
          {precoMedio ? <ReferenceLine y={precoMedio} stroke="#6366f1" strokeDasharray="4 3" label={{ value: "Preço médio", fontSize: 11, fill: "#6366f1", position: "insideTopLeft" }} /> : null}
          {precoTeto ? <ReferenceLine y={precoTeto} stroke="#f59e0b" strokeDasharray="4 3" label={{ value: "Preço-teto", fontSize: 11, fill: "#f59e0b", position: "insideBottomLeft" }} /> : null}
          <Line type="monotone" dataKey="preco" stroke="#059669" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
