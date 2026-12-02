import Link from "next/link";
import { Titulo } from "@/components/Valor";
import { chaveLancamento } from "@/lib/csv";
import { exigirUsuario, selecionarTodos } from "@/lib/dados";
import { Importador } from "./Importador";

export const metadata = { title: "Importar CSV" };

export default async function PaginaImportar() {
  const { supabase } = await exigirUsuario();
  const lancs = await selecionarTodos<any>((de, ate) => supabase.from("lancamentos").select("data, ticker, tipo, quantidade, preco").range(de, ate));
  const chaves = lancs.map((l) => chaveLancamento({ ...l, quantidade: Number(l.quantidade), preco: Number(l.preco) }));
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/lancamentos" className="text-emerald-700 hover:underline dark:text-emerald-400">← Lançamentos</Link></p>
      <Titulo>Importar CSV</Titulo>
      <p className="mb-4 text-sm text-slate-600 dark:text-slate-300">O arquivo é lido no seu navegador. Nada é salvo antes de você conferir e confirmar.</p>
      <Importador chavesExistentes={chaves} />
    </>
  );
}
