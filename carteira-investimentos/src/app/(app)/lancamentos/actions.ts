"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validarLancamentos } from "@/lib/calculos/posicao";
import type { Lancamento } from "@/lib/calculos/tipos";
import { garantirHistorico } from "@/lib/cotacoes";
import { dataBR, numeroBR, normalizarTicker } from "@/lib/csv";
import { selecionarTodos } from "@/lib/dados";
import { hojeBrasilia } from "@/lib/formato";
import { criarClienteServidor, type ClienteSupabase } from "@/lib/supabase/server";

export interface EstadoLancamento {
  ok: boolean;
  mensagem: string;
}

interface Entrada {
  data: string;
  ticker: string;
  tipo: "compra" | "venda";
  quantidade: number;
  preco: number;
  custos: number;
  observacao: string | null;
}

function lerFormulario(fd: FormData): Entrada | string {
  const data = dataBR(String(fd.get("data") ?? ""));
  const ticker = normalizarTicker(String(fd.get("ticker") ?? ""));
  const tipo = fd.get("tipo") === "venda" ? "venda" : fd.get("tipo") === "compra" ? "compra" : null;
  const quantidade = numeroBR(String(fd.get("quantidade") ?? ""));
  const preco = numeroBR(String(fd.get("preco") ?? ""));
  const custosTxt = String(fd.get("custos") ?? "").trim();
  const custos = custosTxt === "" ? 0 : numeroBR(custosTxt);
  if (!data) return "Data inválida.";
  if (data > hojeBrasilia()) return "A data não pode estar no futuro.";
  if (!ticker) return "Ticker inválido (ex.: ITSA4, TAEE11, MXRF11).";
  if (!tipo) return "Escolha compra ou venda.";
  if (!(quantidade > 0)) return "Quantidade deve ser maior que zero.";
  if (!(preco > 0)) return "Preço deve ser maior que zero.";
  if (!(custos >= 0)) return "Custos inválidos.";
  return { data, ticker, tipo, quantidade, preco, custos, observacao: String(fd.get("observacao") ?? "").trim() || null };
}

async function lancamentosAtuais(supabase: ClienteSupabase): Promise<(Lancamento & { id: string })[]> {
  const rows = await selecionarTodos<any>((de, ate) =>
    supabase.from("lancamentos").select("id, data, ticker, tipo, quantidade, preco, custos, criado_em").order("data").range(de, ate),
  );
  return rows.map((r) => ({ ...r, quantidade: Number(r.quantidade), preco: Number(r.preco), custos: Number(r.custos) }));
}

async function garantirAtivos(supabase: ClienteSupabase, userId: string, tickers: string[], tipo?: string) {
  const unicos = Array.from(new Set(tickers));
  const { data: existentes } = await supabase.from("ativos").select("ticker").in("ticker", unicos);
  const ja = new Set((existentes ?? []).map((e: any) => e.ticker));
  const novos = unicos.filter((t) => !ja.has(t));
  if (novos.length === 0) return;
  await supabase.from("ativos").insert(
    novos.map((t) => ({ user_id: userId, ticker: t, tipo: tipo === "fii" ? "fii" : "acao", setor: "Não classificado", peso_alvo: 0 })),
  );
  // Busca histórico dos novos ativos (falha silenciosa se a brapi não responder).
  await garantirHistorico(supabase, userId, novos).catch(() => {});
}

export async function criarLancamento(_: EstadoLancamento, fd: FormData): Promise<EstadoLancamento> {
  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, mensagem: "Sessão expirada." };
  const e = lerFormulario(fd);
  if (typeof e === "string") return { ok: false, mensagem: e };

  const todos = await lancamentosAtuais(supabase);
  const erro = validarLancamentos([...todos, { ...e, criado_em: "9999" }]);
  if (erro) return { ok: false, mensagem: erro };

  const { error } = await supabase.from("lancamentos").insert({ ...e, user_id: auth.user.id, exemplo: false });
  if (error) return { ok: false, mensagem: "Não foi possível salvar o lançamento." };
  await garantirAtivos(supabase, auth.user.id, [e.ticker], String(fd.get("tipo_ativo") ?? "acao"));
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `${e.tipo === "compra" ? "Compra" : "Venda"} de ${e.ticker} registrada.` };
}

export async function editarLancamento(_: EstadoLancamento, fd: FormData): Promise<EstadoLancamento> {
  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, mensagem: "Sessão expirada." };
  const id = String(fd.get("id") ?? "");
  const e = lerFormulario(fd);
  if (typeof e === "string") return { ok: false, mensagem: e };

  const todos = await lancamentosAtuais(supabase);
  const original = todos.find((l) => l.id === id);
  if (!original) return { ok: false, mensagem: "Lançamento não encontrado." };
  const erro = validarLancamentos(todos.map((l) => (l.id === id ? { ...l, ...e } : l)));
  if (erro) return { ok: false, mensagem: erro };

  const { error } = await supabase.from("lancamentos").update(e).eq("id", id);
  if (error) return { ok: false, mensagem: "Não foi possível salvar." };
  await garantirAtivos(supabase, auth.user.id, [e.ticker]);
  revalidatePath("/", "layout");
  redirect("/lancamentos?ok=editado");
}

export async function excluirLancamento(id: string): Promise<EstadoLancamento> {
  const supabase = await criarClienteServidor();
  const todos = await lancamentosAtuais(supabase);
  const erro = validarLancamentos(todos.filter((l) => l.id !== id));
  if (erro) return { ok: false, mensagem: `Não é possível excluir: ${erro}` };
  const { error } = await supabase.from("lancamentos").delete().eq("id", id);
  if (error) return { ok: false, mensagem: "Não foi possível excluir." };
  revalidatePath("/", "layout");
  return { ok: true, mensagem: "Lançamento excluído." };
}

export interface LinhaParaImportar {
  data: string;
  ticker: string;
  tipo: "compra" | "venda";
  quantidade: number;
  preco: number;
  custos: number;
}

export async function importarLancamentos(linhas: LinhaParaImportar[]): Promise<EstadoLancamento> {
  const supabase = await criarClienteServidor();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { ok: false, mensagem: "Sessão expirada." };
  if (!Array.isArray(linhas) || linhas.length === 0) return { ok: false, mensagem: "Nenhuma linha selecionada." };
  if (linhas.length > 5000) return { ok: false, mensagem: "Máximo de 5.000 linhas por importação." };

  const hoje = hojeBrasilia();
  const limpas: Entrada[] = [];
  for (const [i, l] of linhas.entries()) {
    const data = dataBR(String(l.data));
    const ticker = normalizarTicker(String(l.ticker));
    const q = Number(l.quantidade);
    const p = Number(l.preco);
    const c = Number(l.custos ?? 0);
    if (!data || data > hoje || !ticker || (l.tipo !== "compra" && l.tipo !== "venda") || !(q > 0) || !(p > 0) || !(c >= 0)) {
      return { ok: false, mensagem: `Linha ${i + 1} inválida.` };
    }
    limpas.push({ data, ticker, tipo: l.tipo, quantidade: q, preco: p, custos: c, observacao: "Importado de CSV" });
  }

  const todos = await lancamentosAtuais(supabase);
  const erro = validarLancamentos([...todos, ...limpas.map((l, i) => ({ ...l, criado_em: `9999-${String(i).padStart(6, "0")}` }))]);
  if (erro) return { ok: false, mensagem: erro };

  const { error } = await supabase.from("lancamentos").insert(limpas.map((l) => ({ ...l, user_id: auth.user!.id, exemplo: false })));
  if (error) return { ok: false, mensagem: "Falha ao gravar a importação. Nada foi salvo." };
  await garantirAtivos(supabase, auth.user.id, limpas.map((l) => l.ticker));
  revalidatePath("/", "layout");
  return { ok: true, mensagem: `${limpas.length} lançamento(s) importado(s).` };
}
