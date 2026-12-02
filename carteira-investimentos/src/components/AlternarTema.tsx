"use client";

import { Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";

export function AlternarTema({ compacto = false }: { compacto?: boolean }) {
  const [escuro, setEscuro] = useState(false);
  useEffect(() => setEscuro(document.documentElement.classList.contains("dark")), []);

  function alternar() {
    const novo = !escuro;
    setEscuro(novo);
    document.documentElement.classList.toggle("dark", novo);
    try {
      localStorage.setItem("tema", novo ? "escuro" : "claro");
    } catch {}
  }

  return (
    <button onClick={alternar} className="btn-secundario w-full text-xs" aria-label={escuro ? "Usar modo claro" : "Usar modo escuro"}>
      {escuro ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
      {!compacto && (escuro ? "Modo claro" : "Modo escuro")}
    </button>
  );
}
