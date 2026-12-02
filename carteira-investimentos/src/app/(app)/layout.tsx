import { BannerExemplo } from "@/components/BannerExemplo";
import { MenuInferior, MenuLateral } from "@/components/Navegacao";
import { AlternarTema } from "@/components/AlternarTema";
import { existeDadoExemplo, exigirUsuario } from "@/lib/dados";

export const dynamic = "force-dynamic";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const { supabase, user } = await exigirUsuario();
  const [temExemplo, avisos] = await Promise.all([
    existeDadoExemplo(supabase),
    supabase.from("avisos").select("id", { count: "exact", head: true }).eq("lido", false),
  ]);
  const naoLidos = avisos.count ?? 0;

  return (
    <div className="min-h-screen">
      <MenuLateral email={user.email ?? null} avisosNaoLidos={naoLidos} />
      <div className="flex min-h-screen flex-col lg:pl-60">
        {temExemplo && <BannerExemplo />}
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900 lg:hidden">
          <span className="font-semibold">Carteira de Investimentos</span>
          <div className="flex items-center gap-2">
            <div className="w-10"><AlternarTema compacto /></div>
            <form action="/auth/sair" method="post">
              <button className="btn-secundario text-xs">Sair</button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8">{children}</main>
        <footer className="mx-auto w-full max-w-7xl px-4 pb-24 pt-4 text-center text-xs text-slate-500 dark:text-slate-400 lg:px-8 lg:pb-6">
          Ferramenta pessoal de acompanhamento. Não constitui recomendação de investimento. Cotações com atraso.
        </footer>
      </div>
      <MenuInferior avisosNaoLidos={naoLidos} />
    </div>
  );
}
