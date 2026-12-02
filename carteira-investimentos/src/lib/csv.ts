// Importação de CSV: extrato de Negociação da B3, extrato de Movimentação da B3
// e um formato genérico (data;ticker;tipo;quantidade;preco;custos).
// Puro (sem I/O) para poder ser testado e usado no navegador e no servidor.

import type { TipoLancamento } from "./calculos/tipos";

export interface LinhaImportada {
  linha: number;
  data: string;
  ticker: string;
  tipo: TipoLancamento;
  quantidade: number;
  preco: number;
  custos: number;
}

export interface LinhaIgnorada {
  linha: number;
  motivo: string;
  conteudo: string;
}

export interface ResultadoImportacao {
  formato: "b3_negociacao" | "b3_movimentacao" | "generico" | "desconhecido";
  linhas: LinhaImportada[];
  ignoradas: LinhaIgnorada[];
}

export function detectarDelimitador(cabecalho: string): string {
  const cont = (c: string) => cabecalho.split(c).length - 1;
  const opcoes: [string, number][] = [[";", cont(";")], ["\t", cont("\t")], [",", cont(",")]];
  opcoes.sort((a, b) => b[1] - a[1]);
  return opcoes[0][1] > 0 ? opcoes[0][0] : ";";
}

/** Divide uma linha CSV respeitando aspas. */
export function dividirLinha(linha: string, delim: string): string[] {
  const out: string[] = [];
  let atual = "";
  let aspas = false;
  for (let i = 0; i < linha.length; i++) {
    const c = linha[i];
    if (c === '"') {
      if (aspas && linha[i + 1] === '"') {
        atual += '"';
        i++;
      } else aspas = !aspas;
    } else if (c === delim && !aspas) {
      out.push(atual);
      atual = "";
    } else atual += c;
  }
  out.push(atual);
  return out.map((s) => s.trim());
}

/** "R$ 1.234,56" → 1234.56; "12.5" → 12.5; "-" → NaN */
export function numeroBR(s: string): number {
  if (s == null) return NaN;
  let t = s.replace(/R\$/gi, "").replace(/\s/g, "").replace(/−/g, "-");
  if (t === "" || t === "-") return NaN;
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

/** "31/12/2025" ou "2025-12-31" → "2025-12-31"; inválida → null */
export function dataBR(s: string): string | null {
  const t = (s ?? "").trim();
  let a: number, m: number, d: number;
  let mt = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (mt) {
    d = +mt[1];
    m = +mt[2];
    a = +mt[3];
  } else if ((mt = t.match(/^(\d{4})-(\d{2})-(\d{2})/))) {
    a = +mt[1];
    m = +mt[2];
    d = +mt[3];
  } else return null;
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** "PETR4F" → "PETR4"; "PETR4 - PETROLEO BRASILEIRO" → "PETR4" */
export function normalizarTicker(s: string): string | null {
  const t = (s ?? "").trim().toUpperCase().split(/\s+-\s+|\s+/)[0];
  const m = t.match(/^([A-Z]{4}\d{1,2})F?$/);
  return m ? m[1] : null;
}

function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function indice(cab: string[], ...nomes: string[]): number {
  const norm = cab.map(semAcento);
  for (const n of nomes) {
    const i = norm.indexOf(semAcento(n));
    if (i >= 0) return i;
  }
  for (const n of nomes) {
    const i = norm.findIndex((c) => c.startsWith(semAcento(n)));
    if (i >= 0) return i;
  }
  return -1;
}

export function importarCsv(texto: string): ResultadoImportacao {
  const linhasBrutas = texto.replace(/^﻿/, "").split(/\r?\n/);
  const primeira = linhasBrutas.findIndex((l) => l.trim() !== "");
  if (primeira < 0) return { formato: "desconhecido", linhas: [], ignoradas: [] };

  const delim = detectarDelimitador(linhasBrutas[primeira]);
  const cab = dividirLinha(linhasBrutas[primeira], delim);
  const linhas: LinhaImportada[] = [];
  const ignoradas: LinhaIgnorada[] = [];

  // --- detectar formato ---
  const iDataNeg = indice(cab, "Data do Negócio");
  const iTipoMov = indice(cab, "Tipo de Movimentação");
  const iCodigo = indice(cab, "Código de Negociação");
  const iEntSai = indice(cab, "Entrada/Saída");
  const iMov = indice(cab, "Movimentação");
  const iProduto = indice(cab, "Produto");

  let formato: ResultadoImportacao["formato"] = "desconhecido";
  if (iDataNeg >= 0 && iCodigo >= 0) formato = "b3_negociacao";
  else if (iEntSai >= 0 && iProduto >= 0 && iMov >= 0) formato = "b3_movimentacao";
  else if (indice(cab, "data") >= 0 && indice(cab, "ticker", "ativo", "codigo") >= 0) formato = "generico";

  if (formato === "desconhecido") {
    return {
      formato,
      linhas: [],
      ignoradas: [{ linha: primeira + 1, motivo: "Cabeçalho não reconhecido. Use o extrato da B3 ou o modelo data;ticker;tipo;quantidade;preco;custos.", conteudo: linhasBrutas[primeira] }],
    };
  }

  const iData = formato === "b3_negociacao" ? iDataNeg : indice(cab, "data");
  const iQtd = indice(cab, "Quantidade", "qtd", "quantidade");
  const iPreco = indice(cab, "Preço unitário", "Preço", "preco", "valor unitario");
  const iCustos = indice(cab, "custos", "taxas", "corretagem");
  const iTicker = formato === "b3_negociacao" ? iCodigo : formato === "b3_movimentacao" ? iProduto : indice(cab, "ticker", "ativo", "codigo");
  const iTipo = formato === "b3_negociacao" ? iTipoMov : formato === "b3_movimentacao" ? iEntSai : indice(cab, "tipo", "operacao", "c/v");

  for (let n = primeira + 1; n < linhasBrutas.length; n++) {
    const bruta = linhasBrutas[n];
    if (bruta.trim() === "") continue;
    const c = dividirLinha(bruta, delim);
    const numLinha = n + 1;
    const ignorar = (motivo: string) => ignoradas.push({ linha: numLinha, motivo, conteudo: bruta });

    if (formato === "b3_movimentacao") {
      const mov = semAcento(c[iMov] ?? "");
      if (!mov.startsWith("transferencia - liquidacao") && mov !== "compra" && mov !== "venda") {
        ignorar(`Movimentação "${c[iMov]}" não é compra/venda`);
        continue;
      }
    }

    const data = dataBR(c[iData]);
    if (!data) {
      ignorar("Data inválida");
      continue;
    }
    const ticker = normalizarTicker(c[iTicker] ?? "");
    if (!ticker) {
      ignorar(`Ticker inválido: "${c[iTicker] ?? ""}"`);
      continue;
    }
    const tipoTexto = semAcento(c[iTipo] ?? "");
    let tipo: TipoLancamento | null = null;
    if (["compra", "c", "credito", "entrada", "buy"].includes(tipoTexto)) tipo = "compra";
    else if (["venda", "v", "debito", "saida", "sell"].includes(tipoTexto)) tipo = "venda";
    if (!tipo) {
      ignorar(`Tipo não reconhecido: "${c[iTipo] ?? ""}"`);
      continue;
    }
    const quantidade = Math.abs(numeroBR(c[iQtd]));
    const preco = Math.abs(numeroBR(c[iPreco]));
    if (!(quantidade > 0)) {
      ignorar("Quantidade inválida");
      continue;
    }
    if (!Number.isFinite(preco)) {
      ignorar("Preço inválido");
      continue;
    }
    const custosNum = iCustos >= 0 ? numeroBR(c[iCustos]) : 0;
    linhas.push({
      linha: numLinha,
      data,
      ticker,
      tipo,
      quantidade,
      preco,
      custos: Number.isFinite(custosNum) ? Math.abs(custosNum) : 0,
    });
  }

  linhas.sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : a.linha - b.linha));
  return { formato, linhas, ignoradas };
}

/** Chave para detectar lançamentos já existentes (duplicados). */
export function chaveLancamento(l: { data: string; ticker: string; tipo: string; quantidade: number; preco: number }): string {
  return `${l.data}|${l.ticker}|${l.tipo}|${Number(l.quantidade).toFixed(6)}|${Number(l.preco).toFixed(4)}`;
}
