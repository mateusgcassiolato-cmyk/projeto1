import type { BlockType, TemplateBlock } from "./types";
import { fromMin, toMin } from "./date";

export const BLOCK_TYPES: Record<
  BlockType,
  { label: string; short: string; color: string; gcalColor: string; hint: string; emoji: string }
> = {
  criacao: { label: "Criação profunda", short: "Criação", color: "#a78bfa", gcalColor: "3", emoji: "🟣", hint: "O trabalho que importa. Coloque nos seus picos de energia." },
  raso: { label: "Trabalho raso", short: "Raso", color: "#60a5fa", gcalColor: "9", emoji: "🔵", hint: "E-mails, mensagens, administrativo. Ideal nos vales de energia." },
  reuniao: { label: "Reuniões e pessoas", short: "Reunião", color: "#4ade80", gcalColor: "10", emoji: "🟢", hint: "Calls, alinhamentos, conversas." },
  aprendizado: { label: "Aprendizado e input", short: "Aprender", color: "#FFE135", gcalColor: "5", emoji: "🟡", hint: "Leitura, cursos, referências, pesquisa." },
  descanso: { label: "Descanso e recarga", short: "Descanso", color: "#a3a3a3", gcalColor: "8", emoji: "⚪", hint: "Bloco de verdade, não sobra. Almoço, pausa, caminhada." },
  buffer: { label: "Buffer", short: "Buffer", color: "#f87171", gcalColor: "11", emoji: "🔴", hint: "Espaço reservado para imprevistos e incêndios." },
};

export const BLOCK_TYPE_LIST = Object.keys(BLOCK_TYPES) as BlockType[];

export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);

export const ANTI_BLOCK_TECHNIQUES = [
  { id: "5min", title: "Só 5 minutos", text: "Combine consigo: trabalhar só 5 minutos. Se depois quiser parar, pode. Quase sempre você continua." },
  { id: "menor", title: "Diminua a tarefa", text: "Qual é o próximo passo ridiculamente pequeno? Ex.: “abrir o arquivo e escrever o título”. Faça só isso." },
  { id: "ruim", title: "Permissão para ficar ruim", text: "Faça a pior versão possível de propósito. Rascunho ruim > página em branco. Você melhora depois." },
  { id: "restricao", title: "Crie uma restrição", text: "Limite o jogo: 3 cores, 10 minutos, 100 palavras, só papel e caneta. Restrição destrava criatividade." },
  { id: "trocar", title: "Troque de bloco", text: "Energia baixa demais? Troque por um bloco compatível (raso ou aprendizado) e volte à criação no próximo pico." },
  { id: "corpo", title: "Mova o corpo", text: "Levante, beba água, caminhe 5 minutos sem celular. Volte e recomece pelo menor passo." },
  { id: "referencia", title: "Busque 3 referências", text: "Por 10 minutos, junte 3 referências do que você quer criar. Depois escolha uma ideia e comece." },
  { id: "explicar", title: "Explique em voz alta", text: "Explique o que você está tentando fazer como se fosse para um amigo. O nó costuma aparecer na fala." },
];

/** Sabotadores do tempo marcados no encerramento (auditoria do diagnóstico). */
export const THIEVES = ["Redes sociais", "Mensagens/WhatsApp", "Reunião não planejada", "Incêndios/urgências", "Cansaço", "Perfeccionismo", "Pedidos de outras pessoas", "Nada, foi um bom dia"];

export const DEFAULT_FOCUS_RITUAL = [
  "Celular longe (ou no modo foco)",
  "Água por perto",
  "Abrir só o que vou usar",
  "Definir o que é “pronto” neste bloco",
];

/** Gera o Dia Médio Perfeito a partir das respostas do exercício guiado. */
export function generateTemplate(opts: {
  workStart: string;
  workEnd: string;
  lunch: string;
  peak: "manha" | "tarde" | "noite";
  weekdays: number[];
}): TemplateBlock[] {
  const s = toMin(opts.workStart);
  const e = toMin(opts.workEnd);
  const l = Math.min(Math.max(toMin(opts.lunch), s + 60), e - 60);
  const out: Omit<TemplateBlock, "id" | "weekday">[] = [];

  const fill = (from: number, to: number, parts: [BlockType, string, number | "rest"][]) => {
    let cur = from;
    const fixed = parts.reduce((a, p) => a + (p[2] === "rest" ? 0 : p[2]), 0);
    for (const [type, title, mins] of parts) {
      const len = mins === "rest" ? Math.max(0, to - from - fixed) : mins;
      const end = Math.min(to, cur + len);
      if (end - cur >= 15) out.push({ type, title, start: fromMin(cur), end: fromMin(end) });
      cur = end;
    }
  };

  if (opts.peak === "manha") {
    fill(s, l, [["criacao", "Criação profunda", "rest"], ["raso", "E-mails e mensagens", 45]]);
  } else {
    fill(s, l, [["raso", "E-mails e mensagens", 45], ["reuniao", "Reuniões e alinhamentos", "rest"]]);
  }
  out.push({ type: "descanso", title: "Almoço e pausa", start: fromMin(l), end: fromMin(l + 60) });
  if (opts.peak === "tarde") {
    fill(l + 60, e, [["criacao", "Criação profunda", "rest"], ["raso", "Fechamento e mensagens", 45], ["buffer", "Buffer", 30]]);
  } else {
    fill(l + 60, e, [["reuniao", "Reuniões e pessoas", "rest"], ["aprendizado", "Aprendizado", 45], ["raso", "Administrativo", 30], ["buffer", "Buffer", 30]]);
  }
  if (opts.peak === "noite") {
    const ns = e + 60;
    out.push({ type: "criacao", title: "Criação profunda", start: fromMin(ns), end: fromMin(Math.min(ns + 120, 23 * 60 + 30)) });
  }

  return opts.weekdays.flatMap((weekday) => out.map((b) => ({ ...b, weekday, id: uid() })));
}
