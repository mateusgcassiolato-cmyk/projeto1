import { Titulo } from "@/components/Valor";

export const metadata = { title: "Avisos" };

export default function Pagina() {
  return (
    <>
      <Titulo>Avisos</Titulo>
      <div className="cartao py-12 text-center">
        <p className="font-medium">Chega na Fase 3.</p>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Avisos de proventos, data-com próxima, preço-teto, quedas e critérios, com filtros.</p>
      </div>
    </>
  );
}
