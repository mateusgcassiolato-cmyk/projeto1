import { classeSinal, formatarMoedaSinal, formatarPctSinal, formatarPp } from "@/lib/formato";

/** Valor com sinal explícito (+/−) e cor — nunca só cor. */
export function ValorSinal({ valor, tipo = "moeda", casas = 1, className = "" }: { valor: number | null | undefined; tipo?: "moeda" | "pct" | "pp"; casas?: number; className?: string }) {
  const texto = tipo === "moeda" ? formatarMoedaSinal(valor) : tipo === "pct" ? formatarPctSinal(valor, casas) : formatarPp(valor);
  return <span className={`${classeSinal(valor)} ${className}`}>{texto}</span>;
}

export function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: React.ReactNode; detalhe?: React.ReactNode }) {
  return (
    <div className="cartao">
      <p className="rotulo">{rotulo}</p>
      <p className="mt-1 text-2xl font-semibold tracking-tight">{valor}</p>
      {detalhe && <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">{detalhe}</div>}
    </div>
  );
}

export function Titulo({ children, acoes }: { children: React.ReactNode; acoes?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-2xl font-semibold tracking-tight">{children}</h1>
      {acoes}
    </div>
  );
}
