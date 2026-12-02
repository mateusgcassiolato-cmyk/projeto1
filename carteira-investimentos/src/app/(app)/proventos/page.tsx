import { Titulo } from "@/components/Valor";

export const metadata = { title: "Proventos" };

export default function Pagina() {
  return (
    <>
      <Titulo>Proventos</Titulo>
      <div className="cartao py-12 text-center">
        <p className="font-medium">Chega na Fase 2.</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Calendário de recebidos e a receber, projeção em 3 cenários, yield on cost e renda passiva por ano.</p>
      </div>
    </>
  );
}
