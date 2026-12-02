"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Bot, Briefcase, Coins, LayoutDashboard, ListPlus, Settings } from "lucide-react";
import { AlternarTema } from "./AlternarTema";

export const ITENS_MENU = [
  { href: "/", rotulo: "Visão geral", curto: "Início", Icone: LayoutDashboard },
  { href: "/carteira", rotulo: "Carteira", curto: "Carteira", Icone: Briefcase },
  { href: "/proventos", rotulo: "Proventos", curto: "Proventos", Icone: Coins },
  { href: "/analista", rotulo: "Analista", curto: "Analista", Icone: Bot },
  { href: "/avisos", rotulo: "Avisos", curto: "Avisos", Icone: Bell },
  { href: "/lancamentos", rotulo: "Lançamentos", curto: "Lançar", Icone: ListPlus },
  { href: "/configuracoes", rotulo: "Configurações", curto: "Config.", Icone: Settings },
];

function ativo(caminho: string, href: string) {
  return href === "/" ? caminho === "/" : caminho === href || caminho.startsWith(`${href}/`);
}

export function MenuLateral({ email, avisosNaoLidos }: { email: string | null; avisosNaoLidos: number }) {
  const caminho = usePathname();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:flex">
      <div className="flex items-center gap-2 px-5 py-5">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="h-8 w-8" />
        <span className="font-semibold leading-tight">
          Carteira de
          <br />
          Investimentos
        </span>
      </div>
      <nav className="flex-1 space-y-1 px-3" aria-label="Menu principal">
        {ITENS_MENU.map(({ href, rotulo, Icone }) => {
          const sel = ativo(caminho, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={sel ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                sel
                  ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                  : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <Icone className="h-4 w-4" aria-hidden />
              <span className="flex-1">{rotulo}</span>
              {href === "/avisos" && avisosNaoLidos > 0 && (
                <span className="rounded-full bg-amber-500 px-2 text-xs font-semibold text-white" aria-label={`${avisosNaoLidos} avisos não lidos`}>
                  {avisosNaoLidos}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <div className="space-y-2 border-t border-slate-200 p-4 dark:border-slate-800">
        <AlternarTema />
        {email && <p className="truncate text-xs text-slate-500 dark:text-slate-400" title={email}>{email}</p>}
        <form action="/auth/sair" method="post">
          <button className="text-xs font-medium text-slate-600 underline-offset-2 hover:underline dark:text-slate-300">Sair</button>
        </form>
      </div>
    </aside>
  );
}

export function MenuInferior({ avisosNaoLidos }: { avisosNaoLidos: number }) {
  const caminho = usePathname();
  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-7 border-t border-slate-200 bg-white pb-[env(safe-area-inset-bottom)] dark:border-slate-800 dark:bg-slate-900 lg:hidden"
      aria-label="Menu principal"
    >
      {ITENS_MENU.map(({ href, curto, Icone }) => {
        const sel = ativo(caminho, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={sel ? "page" : undefined}
            className={`relative flex flex-col items-center gap-0.5 py-2 text-[10px] font-medium ${
              sel ? "text-emerald-700 dark:text-emerald-400" : "text-slate-500 dark:text-slate-400"
            }`}
          >
            <Icone className="h-5 w-5" aria-hidden />
            {curto}
            {href === "/avisos" && avisosNaoLidos > 0 && (
              <span className="absolute right-2 top-1 h-2 w-2 rounded-full bg-amber-500" aria-label={`${avisosNaoLidos} avisos não lidos`} />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
