import { describe, expect, it } from "vitest";
import {
  alertasRetencaoMensal,
  anosComPagamento,
  dy12m,
  precoTetoBazin,
  precoTetoProjetado,
  proventosDoUsuario,
  somarMeses,
  yieldOnCost,
} from "@/lib/calculos/proventos";
import type { Lancamento, Provento } from "@/lib/calculos/tipos";

const compra = (data: string, quantidade: number, ticker = "TAEE11", preco = 30): Lancamento => ({
  data, ticker, tipo: "compra", quantidade, preco, custos: 0,
});
const prov = (data_com: string, valor: number, extra: Partial<Provento> = {}): Provento => ({
  ticker: "TAEE11", tipo: "dividendo", valor_por_cota: valor, data_com, data_pagamento: null, ...extra,
});

describe("propriedade do provento", () => {
  it("CRITÉRIO DE ACEITE: provento com data-com anterior à compra não é meu", () => {
    const r = proventosDoUsuario([prov("2026-03-09", 1)], [compra("2026-03-10", 100)], "2026-12-01");
    expect(r).toHaveLength(0);
  });

  it("compra na própria data-com dá direito ao provento", () => {
    const r = proventosDoUsuario([prov("2026-03-10", 1)], [compra("2026-03-10", 100)], "2026-12-01");
    expect(r).toHaveLength(1);
    expect(r[0].valorBruto).toBe(100);
  });

  it("usa a quantidade da data-com (vendas posteriores não reduzem)", () => {
    const ls: Lancamento[] = [compra("2026-01-10", 100), { ...compra("2026-04-01", 60), tipo: "venda" }];
    const r = proventosDoUsuario([prov("2026-03-10", 0.5)], ls, "2026-12-01");
    expect(r[0].quantidade).toBe(100);
  });

  it("fica a receber até a data de pagamento", () => {
    const p = prov("2026-11-10", 1, { data_pagamento: "2026-12-05" });
    const ls = [compra("2026-01-01", 10)];
    expect(proventosDoUsuario([p], ls, "2026-12-04")[0].situacao).toBe("a_receber");
    expect(proventosDoUsuario([p], ls, "2026-12-05")[0].situacao).toBe("recebido");
    expect(proventosDoUsuario([prov("2026-11-10", 1)], ls, "2027-01-01")[0].situacao).toBe("a_receber");
  });

  it("JCP: bruto e líquido com alíquota configurável", () => {
    const p = prov("2026-03-10", 1, { tipo: "jcp" });
    const r = proventosDoUsuario([p], [compra("2026-01-01", 100)], "2026-12-01", 17.5);
    expect(r[0].valorBruto).toBe(100);
    expect(r[0].impostoRetido).toBeCloseTo(17.5, 10);
    expect(r[0].valorLiquido).toBeCloseTo(82.5, 10);
    const r15 = proventosDoUsuario([p], [compra("2026-01-01", 100)], "2026-12-01", 15);
    expect(r15[0].valorLiquido).toBeCloseTo(85, 10);
    const div = proventosDoUsuario([prov("2026-03-10", 1)], [compra("2026-01-01", 100)], "2026-12-01", 17.5);
    expect(div[0].valorLiquido).toBe(100);
  });
});

describe("DY e yield on cost", () => {
  const proventos = [
    prov("2025-11-30", 9), // fora (mais de 12 meses)
    prov("2025-12-02", 1), // fora: exatamente 12 meses antes é excluído
    prov("2025-12-03", 1),
    prov("2026-06-10", 1.5),
    prov("2026-12-10", 5), // futuro: fora
  ];

  it("DY 12 meses = proventos com data-com nos últimos 12 meses ÷ cotação", () => {
    expect(dy12m(proventos, "TAEE11", 25, "2026-12-02")).toBeCloseTo(10, 10);
    expect(dy12m(proventos, "TAEE11", 0, "2026-12-02")).toBeNull();
  });

  it("yield on cost = proventos 12 meses ÷ valor investido", () => {
    const ls = [compra("2025-01-01", 100, "TAEE11", 25)];
    const pu = proventosDoUsuario(proventos, ls, "2026-12-02");
    // (1 + 1,5) × 100 = 250 / 2500 = 10%
    expect(yieldOnCost(pu, 2500, "2026-12-02")).toBeCloseTo(10, 10);
  });

  it("somarMeses respeita fim de mês", () => {
    expect(somarMeses("2026-03-31", -1)).toBe("2026-02-28");
    expect(somarMeses("2026-12-02", -12)).toBe("2025-12-02");
  });
});

describe("Bazin e histórico de pagamentos", () => {
  const ps: Provento[] = [
    prov("2021-05-10", 2), prov("2022-05-10", 2), prov("2023-05-10", 3),
    prov("2024-05-10", 1.5), prov("2024-11-10", 1.5), prov("2025-05-10", 4),
    prov("2026-05-10", 100), // ano corrente não entra
  ];

  it("preço-teto = média do DPA de 5 anos ÷ taxa (7%)", () => {
    const r = precoTetoBazin(ps, "TAEE11", 2026, 7, 5)!;
    // (2 + 2 + 3 + 3 + 4) / 5 = 2,8 → 2,8 / 0,07 = 40
    expect(r.dpaMedio).toBeCloseTo(2.8, 10);
    expect(r.precoTeto).toBeCloseTo(40, 10);
  });

  it("anos sem pagamento contam como zero; sem histórico → null", () => {
    const r = precoTetoBazin([prov("2025-05-10", 3.5)], "TAEE11", 2026, 7, 5)!;
    expect(r.precoTeto).toBeCloseTo(10, 10);
    expect(precoTetoBazin([], "TAEE11", 2026)).toBeNull();
  });

  it("preço-teto com DPA projetado", () => {
    expect(precoTetoProjetado(3.5, 7)).toBeCloseTo(50, 10);
    expect(precoTetoProjetado(0, 7)).toBeNull();
  });

  it("conta anos com pagamento na janela", () => {
    expect(anosComPagamento(ps, "TAEE11", 2026, 6)).toBe(5);
  });
});

describe("retenção de 10% acima de R$ 50 mil/mês por empresa", () => {
  it("sinaliza só quando a mesma empresa passa do limite no mesmo mês", () => {
    const ls = [compra("2026-01-01", 100000)];
    const ps = [
      prov("2026-03-01", 0.3, { data_pagamento: "2026-04-10" }),
      prov("2026-03-02", 0.25, { data_pagamento: "2026-04-20" }),
      prov("2026-06-01", 0.4, { data_pagamento: "2026-07-10" }),
    ];
    const pu = proventosDoUsuario(ps, ls, "2026-12-01");
    const a = alertasRetencaoMensal(pu, 50000);
    expect(a).toEqual([{ ticker: "TAEE11", mes: "2026-04", total: 55000 }]);
  });
});
