import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { emailAutorizado } from "@/lib/acesso";
import { criarClienteServidor } from "@/lib/supabase/server";

// Recebe o link mágico (fluxo PKCE com ?code= ou token_hash) e cria a sessão.
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") as EmailOtpType | null;
  const supabase = await criarClienteServidor();

  let ok = false;
  if (code) {
    ok = !(await supabase.auth.exchangeCodeForSession(code)).error;
  } else if (tokenHash && type) {
    ok = !(await supabase.auth.verifyOtp({ token_hash: tokenHash, type })).error;
  }

  const destino = url.clone();
  destino.search = "";
  if (!ok) {
    destino.pathname = "/login";
    destino.searchParams.set("erro", "link_invalido");
    return NextResponse.redirect(destino);
  }

  const { data } = await supabase.auth.getUser();
  if (!emailAutorizado(data.user?.email)) {
    await supabase.auth.signOut();
    destino.pathname = "/login";
    destino.searchParams.set("erro", "nao_autorizado");
    return NextResponse.redirect(destino);
  }

  destino.pathname = "/";
  return NextResponse.redirect(destino);
}
