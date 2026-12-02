import { describe, expect, it } from "vitest";
import {
  cdiAcumulado,
  cdiLiquido,
  precoNaData,
  rebasear,
  rentabilidadeSimples,
  serieCarteira,
  twrAcumulado,
  twrPeriodo,
  variacaoDesdeInicio,
  type TabelaPrecos,
} from "@/lib/calculos/rentabilidade";
import type { Lancamento } from "@/lib/calculos/tipos";

const precos: TabelaPrecos = new Map([
  ["AAAA3", [["2026-01-01", 10], ["2026-01-02", 11], ["2026-01-03", 11], ["2026-01-04", 12.1]]],
]);
const datas = ["2026-01-01", "2026-01-02", "2026-01-03", "2026-01-04"];

describe("série e TWR", () => {
  it("preço na data usa o último fechamento conhecido", () => {
    const s = precos.get("AAAA3")!;
    expect(precoNaData(s, "2025-12-31")).toBeNull();
    expect(precoNaData(s, "2026-01-02")).toBe(11);
    expect(precoNaData(s, "2026-02-01")).toBe(12.1);
  });

  it("TWR não é distorcido por aportes", () => {
    const ls: Lancamento[] = [
      { data: "2026-01-01", ticker: "AAAA3", tipo: "compra", quantidade: 100, preco: 10, custos: 0 },
      // aporte grande no dia 3 ao preço do dia
      { data: "2026-01-03", ticker: "AAAA3", tipo: "compra", quantidade: 1000, preco: 11, custos: 0 },
    ];
    const serie = serieCarteira(datas, ls, precos);
    expect(serie.map((p) => p.patrimonio)).toEqual([1000, 1100, 12100, 13310]);
    const twr = twrAcumulado(serie);
    // ativo subiu 10% e depois mais 10% → 21%
    expect(twr[twr.length - 1].acumulado).toBeCloseTo(21, 8);
    expect(twrPeriodo(twr, "2026-01-03")).toBeCloseTo(10, 8);
  });

  it("TWR com e sem proventos", () => {
    const ls: Lancamento[] = [{ data: "2026-01-01", ticker: "AAAA3", tipo: "compra", quantidade: 100, preco: 10, custos: 0 }];
    const serie = serieCarteira(datas, ls, precos, [{ data_pagamento: "2026-01-02", valorLiquido: 50 }]);
    const com = twrAcumulado(serie, true);
    const sem = twrAcumulado(serie, false);
    // dia 2: (1100 + 50) / 1000 = +15%; depois +0% e +10% → 1,15 × 1,1 = 26,5%
    expect(com[3].acumulado).toBeCloseTo(26.5, 8);
    expect(sem[3].acumulado).toBeCloseTo(21, 8);
  });

  it("rentabilidade simples considera vendas e proventos", () => {
    const ls: Lancamento[] = [
      { data: "2026-01-01", ticker: "AAAA3", tipo: "compra", quantidade: 100, preco: 10, custos: 0 },
      { data: "2026-01-02", ticker: "AAAA3", tipo: "venda", quantidade: 50, preco: 11, custos: 0 },
    ];
    // patrimônio 50 × 12,1 = 605; vendas 550; compras 1000 → 15,5%; com 20 de proventos → 17,5%
    expect(rentabilidadeSimples(ls, 605)).toBeCloseTo(15.5, 8);
    expect(rentabilidadeSimples(ls, 605, 20)).toBeCloseTo(17.5, 8);
    expect(rentabilidadeSimples([], 0)).toBeNull();
  });
});

describe("benchmarks", () => {
  it("CDI acumulado compõe as taxas diárias", () => {
    const r = cdiAcumulado([{ data: "a", taxa: 1 }, { data: "b", taxa: 1 }]);
    expect(r[1].acumulado).toBeCloseTo(2.01, 10);
  });

  it("variação e rebase", () => {
    const v = variacaoDesdeInicio([{ data: "a", valor: 100 }, { data: "b", valor: 110 }, { data: "c", valor: 121 }]);
    expect(v[2].acumulado).toBeCloseTo(21, 10);
    const r = rebasear(v.slice(1));
    expect(r[0].acumulado).toBeCloseTo(0, 10);
    expect(r[1].acumulado).toBeCloseTo(10, 10);
  });

  it("CDI líquido de IR", () => {
    expect(cdiLiquido(14, 15)).toBeCloseTo(11.9, 10);
  });
});
