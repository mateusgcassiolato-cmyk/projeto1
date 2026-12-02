import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

/** Cliente Supabase do usuário logado (respeita o RLS). */
export async function criarClienteServidor() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(lista) {
        try {
          lista.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Chamado de um Server Component: o middleware renova a sessão.
        }
      },
    },
  });
}

export type ClienteSupabase = Awaited<ReturnType<typeof criarClienteServidor>>;

/** Usuário autenticado (validado no servidor do Supabase) ou null. */
export async function usuarioAtual(supabase: ClienteSupabase) {
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
}
