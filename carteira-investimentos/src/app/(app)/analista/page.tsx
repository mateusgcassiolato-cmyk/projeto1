import { Titulo } from "@/components/Valor";

export const metadata = { title: "Analista" };

export default function Pagina() {
  return (
    <>
      <Titulo>Analista</Titulo>
      <div className="cartao py-12 text-center">
        <p className="font-medium">Chega na Fase 4.</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Relatórios do analista de IA e o botão para copiar o contexto da carteira.</p>
      </div>
    </>
  );
}
