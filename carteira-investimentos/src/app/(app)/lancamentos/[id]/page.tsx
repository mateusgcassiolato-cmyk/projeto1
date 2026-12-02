import Link from "next/link";
import { notFound } from "next/navigation";
import { Titulo } from "@/components/Valor";
import { exigirUsuario } from "@/lib/dados";
import { hojeBrasilia } from "@/lib/formato";
import { FormLancamento } from "../FormLancamento";

export const metadata = { title: "Editar lançamento" };

export default async function EditarLancamento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { supabase } = await exigirUsuario();
  const [{ data: l }, { data: ativos }] = await Promise.all([
    supabase.from("lancamentos").select("*").eq("id", id).maybeSingle(),
    supabase.from("ativos").select("ticker").order("ticker"),
  ]);
  if (!l) notFound();
  return (
    <>
      <p className="mb-2 text-sm"><Link href="/lancamentos" className="text-emerald-700 hover:underline dark:text-emerald-400">← Lançamentos</Link></p>
      <Titulo>Editar lançamento</Titulo>
      <div className="cartao">
        <FormLancamento
          hoje={hojeBrasilia()}
          tickers={(ativos ?? []).map((a: any) => a.ticker)}
          inicial={{ id: l.id, data: l.data, ticker: l.ticker, tipo: l.tipo, quantidade: Number(l.quantidade), preco: Number(l.preco), custos: Number(l.custos), observacao: l.observacao }}
        />
      </div>
    </>
  );
}
