import { Titulo } from "@/components/Valor";

export const metadata = { title: "Configurações" };

export default function Pagina() {
  return (
    <>
      <Titulo>Configurações</Titulo>
      <div className="cartao py-12 text-center">
        <p className="font-medium">Chega na Fase 3.</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Pesos-alvo, critérios da estratégia, taxa do Bazin, alertas e DY dos cenários.</p>
      </div>
    </>
  );
}
