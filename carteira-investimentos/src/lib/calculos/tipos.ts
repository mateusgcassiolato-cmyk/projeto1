// Tipos de domínio usados pelas regras de cálculo (puros, sem I/O).

export type TipoLancamento = "compra" | "venda";
export type TipoProvento = "dividendo" | "jcp" | "rendimento";

export interface Lancamento {
  id?: string;
  data: string; // AAAA-MM-DD
  ticker: string;
  tipo: TipoLancamento;
  quantidade: number;
  preco: number;
  custos: number;
  criado_em?: string;
}

export interface Provento {
  id?: string;
  ticker: string;
  tipo: TipoProvento;
  valor_por_cota: number; // bruto
  data_com: string;
  data_pagamento: string | null;
  status?: "anunciado" | "recebido";
}

export interface Posicao {
  ticker: string;
  quantidade: number;
  precoMedio: number;
  /** quantidade × preço médio (custo da posição atual, com custos) */
  valorInvestido: number;
  /** lucro/prejuízo já realizado em vendas */
  lucroRealizado: number;
  /** soma de tudo o que foi comprado (com custos) */
  totalComprado: number;
}
