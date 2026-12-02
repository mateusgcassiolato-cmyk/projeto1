import type { Metadata } from "next";
import { FormLogin } from "./FormLogin";

export const metadata: Metadata = { title: "Entrar" };

const ERROS: Record<string, string> = {
  nao_autorizado: "Este e-mail não tem acesso a este sistema.",
  link_invalido: "O link de acesso expirou ou já foi usado. Peça um novo.",
};

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="cartao w-full max-w-sm p-6">
        <div className="mb-6 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon.svg" alt="" className="h-9 w-9" />
          <div>
            <h1 className="text-lg font-semibold">Carteira de Investimentos</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">Acesso por link mágico no e-mail</p>
          </div>
        </div>
        {erro && ERROS[erro] && (
          <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/50 dark:text-red-300">{ERROS[erro]}</p>
        )}
        <FormLogin />
      </div>
    </main>
  );
}
