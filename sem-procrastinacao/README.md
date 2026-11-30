# Sem Procrastinação 🧱

Sistema pessoal de produtividade baseado na metodologia **Blocos do Tempo**, feito para o cérebro criativo e pensado para o **celular** (app instalável, funciona offline).

## A metodologia dentro do app

| Passo | Onde fica no app | O que faz |
|---|---|---|
| **1 · Diagnostique seu tempo** | `Diagnóstico` | Mapa de energia (picos e vales por hora), ranking dos sabotadores do seu dia, auditoria "para onde o tempo foi" e o exercício guiado do **Dia Médio Perfeito**. |
| **2 · Estruture sua semana em blocos** | `Semana` + `Caixa` | Planejador semanal com 6 tipos de bloco, aplicação do dia modelo, avisos de sobrecarga, caixa de entrada única (cada tarefa vai para um bloco ou é descartada) e envio ao Google Agenda. |
| **3 · Produza sem ansiedade** | `Agora` + `Rituais` | Tela "o que fazer agora", modo foco com ritual de entrada, captura de distrações, kit anti-bloqueio ("Travei"), ritual da manhã, encerramento do dia e planejamento semanal guiado. |

**Tipos de bloco:** 🟣 Criação profunda · 🔵 Trabalho raso · 🟠 Reuniões · 🟡 Aprendizado · ⚪ Descanso · 🔴 Buffer

### Recursos inspirados em apps parecidos
- **Hábitos diários** (como Streaks/TickTick): sequência 🔥 que respeita os dias programados, histórico de 7 dias e taxa de 30 dias.
- **Níveis, XP e conquistas** (como Habitica): cada ritual, bloco, minuto de foco, tarefa e hábito vale XP, com comemoração (confete, som e vibração).
- **Mural de vitórias**: tudo o que você escreveu no encerramento, para reler nos dias difíceis.
- **Foco que não se perde** (como Forest): anel de progresso, minimizar e continuar navegando, e o timer segue contando mesmo com o app fechado.
- **Ajustar o dia em tempo real** (como Structured): +15 min, "Terminei", empurrar o resto do dia, adiar ou começar um bloco agora.
- **Captura rápida**: botão "+" em todas as telas, ditado por voz e **Compartilhar → Sem Procrastinação** a partir de qualquer app do Android.
- **Meta semanal de foco** com anel na tela inicial e gráfico das últimas 8 semanas.
- **Lembrete de backup** quando passa de 7 dias sem backup.

### Para não cair em desuso
- Rituais curtos: manhã em 2 minutos, encerramento em 3 minutos.
- **Modo dia ruim**: o encerramento tem uma versão de 30 segundos.
- Constância flexível ("5 de 7 dias"): falhar um dia não zera nada.
- Tarefas não feitas voltam para a caixa sem culpa.
- XP, níveis, conquistas e mural de vitórias para ver o progresso.
- O app aprende com o uso: seus picos de energia, as técnicas anti-bloqueio que funcionam para você, e sugere planejar menos quando você cumpre pouco.
- Lembretes dos rituais vão para o Google Agenda, e o celular avisa nos horários.

## Onde ficam os dados
- **No próprio celular** (localStorage com armazenamento persistente). Não tem servidor nem banco externo.
- **Backup no Google Drive**, numa pasta oculta só do app. Roda sozinho a cada encerramento do dia quando o Google está conectado.
- Exportar e importar um arquivo `.json` em Ajustes.

## Rodando localmente

```bash
cd sem-procrastinacao
npm install
npm run dev
```

Abra http://localhost:3000.

`npm run build` gera um site estático na pasta `out/`, que pode ser hospedado em qualquer lugar.

## Deploy (Vercel)
1. Em vercel.com/new, importe este repositório.
2. Em **Root Directory**, escolha `sem-procrastinacao`.
3. Clique em Deploy. Não precisa de variáveis de ambiente: o Client ID do Google é colado direto no app, em Ajustes. Se preferir, defina `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

## Google Agenda e Drive (uma vez só)
1. Em console.cloud.google.com, crie um projeto e ative a **Google Calendar API** e a **Google Drive API**.
2. Configure a **Tela de consentimento OAuth** como "Externo" e adicione seu e-mail em **Usuários de teste**.
3. Em **Credenciais**, crie um **ID do cliente OAuth** do tipo "Aplicativo da Web".
4. Em **Origens JavaScript autorizadas**, adicione a URL do app publicado (ex.: `https://seu-app.vercel.app`).
5. Cole o Client ID em **Ajustes** no app e toque em **Conectar**.

Permissões pedidas: criar e editar eventos da agenda (`calendar.events`) e a pasta oculta de dados do app no Drive (`drive.appdata`). O app não vê seus outros arquivos.

## Tecnologias
Next.js 14 (export estático) · React 18 · TypeScript · Tailwind CSS · Zustand · lucide-react · PWA (manifest + service worker) · Google Identity Services.
