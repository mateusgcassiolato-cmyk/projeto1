"use client";

import { useActionState } from "react";
import { enviarLinkMagico, type EstadoLogin } from "./actions";

export function FormLogin() {
  const [estado, acao, pendente] = useActionState<EstadoLogin, FormData>(enviarLinkMagico, { ok: false, mensagem: "" });
  return (
    <form action={acao} className="space-y-4">
      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium">
          E-mail
        </label>
        <input id="email" name="email" type="email" required autoComplete="email" className="campo" placeholder="voce@exemplo.com" />
      </div>
      <button type="submit" className="btn-primario w-full" disabled={pendente}>
        {pendente ? "Enviando…" : "Receber link de acesso"}
      </button>
      {estado.mensagem && (
        <p role="status" className={`text-sm ${estado.ok ? "text-emerald-700 dark:text-emerald-400" : "text-red-700 dark:text-red-400"}`}>
          {estado.mensagem}
        </p>
      )}
    </form>
  );
}
