import { describe, expect, it } from "vitest";
import {
  calcularPosicao,
  calcularPosicoes,
  desvioPeso,
  desvioRelevante,
  lucroNaoRealizado,
  quantidadeNaData,
  validarLancamentos,
} from "@/lib/calculos/posicao";
import type { Lancamento } from "@/lib/calculos/tipos";

const c = (data: string, quantidade: number, preco: number, custos = 0, ticker = "ITSA4"): Lancamento => ({
  data, ticker, tipo: "compra", quantidade, preco, custos,
});
const v = (data: string, quantidade: number, preco: number, custos = 0, ticker = "ITSA4"): Lancamento => ({
  data, ticker, tipo: "venda", quantidade, preco, custos,
});

describe("preço médio", () => {
  it("CRITÉRIO DE ACEITE: 100 a R$ 10 + 100 a R$ 12 = preço médio R$ 11,00 (sem custos)", () => {
    const p = calcularPosicao("ITSA4", [c("2026-01-10", 100, 10), c("2026-02-10", 100, 12)]);
    expect(p.quantidade).toBe(200);
    expect(p.precoMedio).toBeCloseTo(11.0, 10);
    expect(p.valorInvestido).toBeCloseTo(2200, 10);
  });

  it("inclui custos no preço médio", () => {
    const p = calcularPosicao("ITSA4", [c("2026-01-10", 100, 10, 5), c("2026-02-10", 100, 12, 5)]);
    expect(p.precoMedio).toBeCloseTo(11.05, 10);
  });

  it("venda não altera o preço médio e o lucro realizado fica separado", () => {
    const p = calcularPosicao("ITSA4", [
      c("2026-01-10", 100, 10),
      c("2026-02-10", 100, 12),
      v("2026-03-10", 50, 15, 1),
    ]);
    expect(p.quantidade).toBe(150);
    expect(p.precoMedio).toBeCloseTo(11, 10);
    // 50 × 15 − 1 − 50 × 11 = 199
    expect(p.lucroRealizado).toBeCloseTo(199, 10);
    expect(p.valorInvestido).toBeCloseTo(1650, 10);
  });

  it("nova compra após venda recalcula apenas com o saldo remanescente", () => {
    const p = calcularPosicao("ITSA4", [c("2026-01-10", 100, 10), v("2026-02-10", 50, 20), c("2026-03-10", 50, 16)]);
    // saldo: 50 a 10 (500) + 50 a 16 (800) = 1300 / 100 = 13
    expect(p.precoMedio).toBeCloseTo(13, 10);
    expect(p.lucroRealizado).toBeCloseTo(500, 10);
  });

  it("zerar a posição zera o preço médio", () => {
    const p = calcularPosicao("ITSA4", [c("2026-01-10", 100, 10), v("2026-02-10", 100, 9)]);
    expect(p.quantidade).toBe(0);
    expect(p.precoMedio).toBe(0);
    expect(p.lucroRealizado).toBeCloseTo(-100, 10);
  });

  it("ordena por data, independentemente da ordem de entrada", () => {
    const p = calcularPosicao("ITSA4", [v("2026-03-10", 50, 15), c("2026-01-10", 100, 10)]);
    expect(p.quantidade).toBe(50);
    expect(p.lucroRealizado).toBeCloseTo(250, 10);
  });

  it("recusa venda maior que a posição", () => {
    expect(() => calcularPosicao("ITSA4", [c("2026-01-10", 10, 10), v("2026-01-11", 11, 10)])).toThrow();
    expect(validarLancamentos([c("2026-01-10", 10, 10), v("2026-01-11", 11, 10)])).toMatch(/negativa/);
    expect(validarLancamentos([c("2026-01-10", 10, 10), v("2026-01-11", 10, 10)])).toBeNull();
  });

  it("separa por ticker", () => {
    const ps = calcularPosicoes([c("2026-01-10", 10, 10), c("2026-01-10", 5, 30, 0, "BBSE3")]);
    expect(ps.map((p) => p.ticker)).toEqual(["BBSE3", "ITSA4"]);
  });
});

describe("lucro, quantidade na data e desvio de peso", () => {
  it("lucro/prejuízo = (cotação − preço médio) × quantidade", () => {
    expect(lucroNaoRealizado({ quantidade: 200, precoMedio: 11 }, 12.5)).toBeCloseTo(300, 10);
    expect(lucroNaoRealizado({ quantidade: 200, precoMedio: 11 }, 10)).toBeCloseTo(-200, 10);
  });

  it("quantidade na data inclui operações do próprio dia", () => {
    const ls = [c("2026-01-10", 100, 10), v("2026-02-10", 30, 10)];
    expect(quantidadeNaData("ITSA4", "2026-01-09", ls)).toBe(0);
    expect(quantidadeNaData("ITSA4", "2026-01-10", ls)).toBe(100);
    expect(quantidadeNaData("ITSA4", "2026-02-10", ls)).toBe(70);
  });

  it("desvio de peso em p.p. e destaque acima de 2 p.p.", () => {
    expect(desvioPeso(14.5, 12)).toBeCloseTo(2.5, 10);
    expect(desvioRelevante(2.5)).toBe(true);
    expect(desvioRelevante(-2.01)).toBe(true);
    expect(desvioRelevante(2)).toBe(false);
  });
});
