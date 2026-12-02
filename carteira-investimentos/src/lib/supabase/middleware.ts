import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { emailAutorizado } from "@/lib/acesso";

const ROTAS_PUBLICAS = ["/login", "/auth/"];

/**
 * Renova a sessão do Supabase e bloqueia qualquer página sem login.
 * As rotas /api/cron/* não passam por aqui (protegidas por CRON_SECRET).
 */
export async function atualizarSessao(request: NextRequest) {
  let resposta = NextResponse.next({ request });

  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(lista) {
        lista.forEach(({ name, value }) => request.cookies.set(name, value));
        resposta = NextResponse.next({ request });
        lista.forEach(({ name, value, options }) => resposta.cookies.set(name, value, options));
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const caminho = request.nextUrl.pathname;
  const publica = ROTAS_PUBLICAS.some((r) => caminho === r || caminho.startsWith(r));

  if (!publica && (!user || !emailAutorizado(user.email))) {
    if (user) await supabase.auth.signOut();
    if (caminho.startsWith("/api/")) {
      return NextResponse.json({ erro: "não autenticado" }, { status: 401 });
    }
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = user ? "?erro=nao_autorizado" : "";
    const redir = NextResponse.redirect(url);
    resposta.cookies.getAll().forEach((c) => redir.cookies.set(c));
    return redir;
  }

  if (caminho === "/login" && user && emailAutorizado(user.email)) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return resposta;
}
