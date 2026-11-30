"use client";

import { useRouter } from "next/navigation";
import { ChevronLeft, X } from "lucide-react";

/** Estrutura de ritual guiado: passo atual, barra de progresso e navegação. */
export function Stepper({
  kicker,
  step,
  total,
  title,
  onBack,
  children,
  footer,
}: {
  kicker: string;
  step: number;
  total: number;
  title: string;
  onBack?: () => void;
  children: React.ReactNode;
  footer: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col">
      <div className="mb-4 flex items-center justify-between">
        {onBack && step > 1 ? (
          <button onClick={onBack} className="rounded-full bg-ink-700 p-2" aria-label="Voltar">
            <ChevronLeft size={18} />
          </button>
        ) : (
          <span className="pill">{kicker}</span>
        )}
        <button onClick={() => router.push("/rituais/")} className="rounded-full bg-ink-700 p-2" aria-label="Sair">
          <X size={18} />
        </button>
      </div>
      <div className="mb-5 flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${i < step ? "bg-brand" : "bg-ink-600"}`} />
        ))}
      </div>
      <p className="step">Passo {step} de {total}</p>
      <h1 className="h1 mb-5 mt-2">{title}</h1>
      <div key={step} className="flex-1 animate-fade-in">
        {children}
      </div>
      <div className="sticky bottom-20 mt-6 bg-gradient-to-t from-black via-black pt-3">{footer}</div>
    </div>
  );
}
