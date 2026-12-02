"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";

export interface EstadoForm {
  ok: boolean;
  mensagem: string;
}

function numeroOpcional(v: FormDataEntryValue | null): number | null {
  const s = String(v ?? "").trim().replace(/\./g, "").replace(",", ".");
  if (s === "") return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}

export async function salvarAtivo(_: EstadoForm, fd: FormData): Promise<EstadoForm> {
  const supabase = await criarClienteServidor();
  const ticker = String(fd.get("ticker") ?? "").toUpperCase();
  const nome = String(fd.get("nome") ?? "").trim() || null;
  const setor = String(fd.get("setor") ?? "").trim() || "Não classificado";
  const tipo = fd.get("tipo") === "fii" ? "fii" : "acao";
  const peso = numeroOpcional(fd.get("peso_alvo"));
  const teto = numeroOpcional(fd.get("preco_teto_manual"));
  if (peso == null || Number.isNaN(peso) || peso < 0 || peso > 100) return { ok: false, mensagem: "Peso-alvo deve estar entre 0 e 100." };
  if (teto != null && (Number.isNaN(teto) || teto <= 0)) return { ok: false, mensagem: "Preço-teto manual inválido." };

  const { error } = await supabase.from("ativos").update({ nome, setor, tipo, peso_alvo: peso, preco_teto_manual: teto }).eq("ticker", ticker);
  if (error) return { ok: false, mensagem: "Não foi possível salvar." };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Salvo." };
}
