"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarRange, Inbox, Repeat, Zap } from "lucide-react";
import { useStore } from "@/lib/store";

const ITEMS = [
  { href: "/", label: "Agora", icon: Zap },
  { href: "/semana/", label: "Semana", icon: CalendarRange },
  { href: "/caixa/", label: "Caixa", icon: Inbox },
  { href: "/rituais/", label: "Rituais", icon: Repeat },
  { href: "/painel/", label: "Painel", icon: BarChart3 },
];

export function BottomNav() {
  const path = usePathname() || "/";
  const inbox = useStore((s) => s.tasks.filter((t) => t.status === "caixa").length);
  const hydrated = useStore((s) => s.hydrated);

  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href.replace(/\/$/, "")));

  return (
    <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-ink-600 bg-black/95 backdrop-blur">
      <ul className="mx-auto flex max-w-xl">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const on = active(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] font-bold ${on ? "text-sun" : "text-neutral-500"}`}
              >
                <Icon size={21} strokeWidth={on ? 2.6 : 2} />
                {label}
                {href === "/caixa/" && hydrated && inbox > 0 && (
                  <span className="absolute right-[calc(50%-20px)] top-1.5 min-w-[18px] rounded-full bg-sun px-1 text-center text-[10px] font-extrabold leading-[18px] text-black">
                    {inbox}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
