import { describe, expect, it } from "vitest";
import { dataBR, importarCsv, normalizarTicker, numeroBR } from "@/lib/csv";
import { formatarMoeda, formatarMoedaSinal, formatarPct, formatarPctSinal, MENOS } from "@/lib/formato";

describe("CSV", () => {
  it("números e datas no formato brasileiro", () => {
    expect(numeroBR("R$ 1.234,56")).toBeCloseTo(1234.56, 10);
    expect(numeroBR("12.5")).toBe(12.5);
    expect(numeroBR("-")).toBeNaN();
    expect(dataBR("31/12/2025")).toBe("2025-12-31");
    expect(dataBR("2025-02-30")).toBeNull();
    expect(normalizarTicker("PETR4F")).toBe("PETR4");
    expect(normalizarTicker("TAEE11 - TAESA")).toBe("TAEE11");
    expect(normalizarTicker("XPTO")).toBeNull();
  });

  it("extrato de Negociação da B3", () => {
    const csv = [
      "Data do Negócio;Tipo de Movimentação;Mercado;Prazo/Vencimento;Instituição;Código de Negociação;Quantidade;Preço;Valor",
      "15/03/2026;Compra;Mercado à Vista;-;CORRETORA X;ITSA4;100;10,50;1.050,00",
      "10/01/2026;Venda;Mercado Fracionário;-;CORRETORA X;BBSE3F;7;35,10;245,70",
      "xx/01/2026;Venda;Mercado à Vista;-;CORRETORA X;BBSE3;7;35,10;245,70",
    ].join("\n");
    const r = importarCsv(csv);
    expect(r.formato).toBe("b3_negociacao");
    expect(r.linhas).toHaveLength(2);
    expect(r.linhas[0]).toMatchObject({ data: "2026-01-10", ticker: "BBSE3", tipo: "venda", quantidade: 7, preco: 35.1 });
    expect(r.linhas[1]).toMatchObject({ data: "2026-03-15", ticker: "ITSA4", tipo: "compra", quantidade: 100, preco: 10.5 });
    expect(r.ignoradas).toHaveLength(1);
  });

  it("extrato de Movimentação da B3 ignora proventos e outras linhas", () => {
    const csv = [
      "Entrada/Saída;Data;Movimentação;Produto;Instituição;Quantidade;Preço unitário;Valor da Operação",
      "Credito;02/02/2026;Transferência - Liquidação;TAEE11 - TAESA;CORRETORA;50;36,20;1.810,00",
      "Credito;15/02/2026;Dividendo;TAEE11 - TAESA;CORRETORA;50;0,80;40,00",
      "Debito;20/03/2026;Transferência - Liquidação;TAEE11 - TAESA;CORRETORA;10;37,00;370,00",
    ].join("\n");
    const r = importarCsv(csv);
    expect(r.formato).toBe("b3_movimentacao");
    expect(r.linhas.map((l) => l.tipo)).toEqual(["compra", "venda"]);
    expect(r.ignoradas[0].motivo).toMatch(/Dividendo/);
  });

  it("formato genérico com vírgula e custos", () => {
    const csv = 'data,ticker,tipo,quantidade,preco,custos\n2026-05-02,vale3,compra,10,"58,40",2.5';
    const r = importarCsv(csv);
    expect(r.formato).toBe("generico");
    expect(r.linhas[0]).toMatchObject({ ticker: "VALE3", preco: 58.4, custos: 2.5 });
  });

  it("cabeçalho desconhecido", () => {
    expect(importarCsv("a;b;c\n1;2;3").formato).toBe("desconhecido");
  });
});

describe("formatação brasileira", () => {
  it("moeda e percentuais com sinal explícito", () => {
    expect(formatarMoeda(1234.56)).toBe("R$ 1.234,56");
    expect(formatarMoedaSinal(10)).toBe("+R$ 10,00");
    expect(formatarMoedaSinal(-1234.5)).toBe(`${MENOS}R$ 1.234,50`);
    expect(formatarPct(12.34)).toBe("12,3%");
    expect(formatarPctSinal(-4.56)).toBe(`${MENOS}4,6%`);
    expect(formatarPctSinal(0.01)).toBe("0,0%");
  });
});
