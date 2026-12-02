"use server";

import { headers } from "next/headers";
import { emailAutorizado } from "@/lib/acesso";
import { criarClienteServidor } from "@/lib/supabase/server";

export interface EstadoLogin {
  ok: boolean;
  mensagem: string;
}

export async function enviarLinkMagico(_: EstadoLogin, formData: FormData): Promise<EstadoLogin> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false, mensagem: "Informe um e-mail válido." };
  }

  const resposta: EstadoLogin = {
    ok: true,
    mensagem: "Se este e-mail estiver autorizado, você receberá um link de acesso em instantes. Verifique também o spam.",
  };
  // Não revela se o e-mail é ou não autorizado.
  if (!emailAutorizado(email)) return resposta;

  const h = await headers();
  const origem = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const supabase = await criarClienteServidor();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origem}/auth/callback`, shouldCreateUser: true },
  });
  if (error) {
    console.error("Falha ao enviar link mágico:", error.message);
    return { ok: false, mensagem: "Não foi possível enviar o link agora. Tente de novo em alguns minutos." };
  }
  return resposta;
}
