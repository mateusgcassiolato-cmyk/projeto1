"use server";

import { revalidatePath } from "next/cache";
import { criarClienteServidor } from "@/lib/supabase/server";

export async function comecarMinhaCarteira(): Promise<{ ok: boolean; mensagem: string }> {
  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, mensagem: "Sessão expirada. Entre novamente." };
  const { error } = await supabase.rpc("apagar_dados_exemplo");
  if (error) return { ok: false, mensagem: "Não foi possível apagar os dados de exemplo." };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Dados de exemplo removidos." };
}
