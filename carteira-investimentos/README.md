# Carteira de Investimentos

Sistema pessoal para acompanhar ações e FIIs da B3 com foco em dividendos: cotações com atraso, preço médio, rentabilidade (simples e TWR) contra CDI e Ibovespa, proventos e preço-teto (Bazin).

> Ferramenta pessoal de acompanhamento. Não constitui recomendação de investimento. Cotações com atraso.

**Stack:** Next.js 15 (App Router) + TypeScript + Tailwind · Supabase (Postgres, Auth por link mágico, RLS) · brapi.dev (só no servidor) · API SGS do Banco Central · Recharts · Vercel.

## Status das fases

| Fase | Conteúdo | Status |
|---|---|---|
| 1 | Projeto, migrations, Auth, RLS, dados de exemplo, Lançamentos (com CSV), Carteira, Visão geral, deploy | ✅ |
| 2 | Proventos, projeções, Vercel Cron, histórico e snapshots | ⏳ |
| 3 | Avisos, Configurações, simulador de aporte, status dos critérios | ⏳ |
| 4 | Analista, `vw_resumo_carteira`, copiar contexto | ⏳ |

---

## 1. Configuração

### 1.1 Variáveis de ambiente

Copie `.env.example` para `.env.local` (desenvolvimento) e cadastre as mesmas variáveis no Vercel (**Settings → Environment Variables**).

| Variável | Secreta? | Onde obter | Uso |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | não | Supabase → Project Settings → API | cliente Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | não (protegida por RLS) | Supabase → API Keys → *publishable* | cliente Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | **sim** | Supabase → API Keys → *secret* | só o cron (Fase 2) |
| `BRAPI_TOKEN` | **sim** | https://brapi.dev/dashboard | cotações (servidor) |
| `CRON_SECRET` | **sim** | `openssl rand -hex 32` | proteger o cron (Fase 2) |
| `ALLOWED_EMAILS` | não | seu e-mail | quem pode entrar |
| `NEXT_PUBLIC_SITE_URL` | não | URL do Vercel | link mágico |

Nenhuma variável secreta tem o prefixo `NEXT_PUBLIC_`, portanto nenhuma vai para o navegador. `src/lib/brapi.ts` importa `server-only`: se algum componente de navegador tentar usá-lo, o build falha.

### 1.2 Supabase

Projeto já criado: **carteira-investimentos** (região `sa-east-1`), com as migrations aplicadas. Para recriar do zero em outro projeto:

1. Crie um projeto em https://supabase.com/dashboard.
2. Rode, em ordem, os arquivos de `supabase/migrations/` no **SQL Editor** (ou `supabase db push` com a CLI).
3. **Authentication → URL Configuration**:
   - *Site URL*: `https://SEU-APP.vercel.app`
   - *Redirect URLs*: `https://SEU-APP.vercel.app/auth/callback` e `http://localhost:3000/auth/callback`
4. Depois do seu primeiro login, em **Authentication → Sign In / Providers → Email**, desative **Allow new users to sign up**. O app já recusa e-mails fora de `ALLOWED_EMAILS`, e isso fecha também a API direta do Supabase.

O e-mail padrão do Supabase tem limite baixo de envios por hora. Se precisar de mais, configure um SMTP próprio em **Authentication → Emails → SMTP Settings**.

### 1.3 Vercel

1. **Add New → Project** e importe o repositório `projeto1`.
2. **Root Directory**: `carteira-investimentos`. O framework (Next.js) é detectado.
3. Cadastre as variáveis da tabela acima e faça o deploy.
4. Atualize `NEXT_PUBLIC_SITE_URL` e as URLs do Supabase (passo 1.2.3) com o domínio final.

### 1.4 Rodando localmente

```bash
cd carteira-investimentos
```

```bash
npm install
```

```bash
npm run dev
```

```bash
npm test
```

---

## 2. Como funciona

### Dados de exemplo
Quando um usuário é criado, um trigger (`ao_criar_usuario`) grava as configurações padrão e um conjunto **fictício** marcado com `exemplo = true`: 10 ativos com pesos-alvo, cerca de R$ 100 mil em compras nos últimos 12 meses, uma venda parcial, proventos desde 2020 e histórico sintético de preços, incluindo o Ibovespa.

O botão **Começar minha carteira** chama `apagar_dados_exemplo()`, que roda com as permissões do usuário (o RLS continua valendo) e apaga só linhas com `exemplo = true`. Se você já tiver lançado uma compra real de um ticker de exemplo, o ativo é mantido e só perde a marcação.

### Cotações
- Ao abrir uma página, o servidor lê `cotacoes_cache`. O que tiver mais de 15 minutos é buscado na brapi, um ticker por requisição, como exige o plano gratuito.
- Se a brapi falhar, o sistema usa o último preço salvo no cache ou, na falta dele, o último fechamento em `historico_precos`, e mostra um aviso. A página nunca quebra.
- A página mostra sempre "Atualizado às HH:MM — dados com atraso" (horário de Brasília).
- O histórico real (brapi, até 1 ano no plano pago e 3 meses no gratuito) só é buscado quando o último fechamento salvo tem mais de 5 dias.

### Plano gratuito da brapi
O plano gratuito libera cotação e histórico curto, mas **não** libera dividendos nem fundamentos. Por isso os proventos ficam na tabela `proventos` (exemplo, manual e CSV na Fase 2; brapi, se o plano permitir).

### Segurança
- O middleware exige login em todas as páginas. Sem sessão, tudo redireciona para `/login`, e rotas `/api/*` respondem 401.
- Só e-mails em `ALLOWED_EMAILS` recebem o link mágico. A tela não informa se um e-mail é autorizado.
- O RLS está ativo (e forçado) em todas as tabelas, com políticas `user_id = auth.uid()`. O papel `anon` não tem permissão em nenhuma tabela.
- A brapi é chamada com `Authorization: Bearer`, apenas do servidor.

---

## 3. Regras de cálculo (`src/lib/calculos`, testadas em `tests/`)

| Regra | Implementação |
|---|---|
| Preço médio ponderado com custos; vendas não mudam o PM; lucro realizado separado | `posicao.ts → calcularPosicao` |
| Lucro/prejuízo = (cotação − PM) × quantidade | `lucroNaoRealizado` |
| Desvio de peso = atual − alvo, destaque acima de 2 p.p. | `desvioPeso`, `desvioRelevante` |
| Provento só é seu se você tinha o ativo na data-com; "a receber" até o pagamento | `proventos.ts → proventosDoUsuario` |
| JCP bruto e líquido (IRRF configurável; padrão **17,5%**, LC 224/2025, desde 01/01/2026) | `impostoProvento` |
| DY 12m = proventos/ação com data-com nos últimos 12 meses ÷ cotação | `dy12m` |
| Yield on cost = proventos 12m ÷ valor investido | `yieldOnCost` |
| Alerta: uma empresa pagando mais de R$ 50 mil no mês (retenção de 10%, Lei 15.270/2025) | `alertasRetencaoMensal` |
| Preço-teto Bazin = média do DPA de 5 anos ÷ taxa (7%), e com DPA projetado | `precoTetoBazin`, `precoTetoProjetado` |
| Rentabilidade simples e TWR, com e sem proventos; CDI e Ibovespa | `rentabilidade.ts` |
| Importação de CSV (B3 Negociação, B3 Movimentação, genérico) | `src/lib/csv.ts` |

Critérios de aceite cobertos por testes:
- `100 × R$ 10 + 100 × R$ 12 → PM R$ 11,00`
- provento com data-com anterior à compra não é seu

---

## 4. Estrutura

```
carteira-investimentos/
├── supabase/migrations/        # schema, RLS, dados de exemplo, funções
├── src/
│   ├── middleware.ts           # exige login em tudo
│   ├── app/
│   │   ├── login/              # link mágico
│   │   ├── auth/               # callback e sair
│   │   └── (app)/              # páginas autenticadas
│   │       ├── page.tsx        # Visão geral
│   │       ├── carteira/       # tabela + detalhe por ativo
│   │       └── lancamentos/    # CRUD + importar CSV
│   ├── components/             # menu, gráficos, banner de exemplo
│   └── lib/
│       ├── calculos/           # regras puras (testadas)
│       ├── brapi.ts            # server-only
│       ├── bcb.ts              # CDI/Selic/IPCA (SGS)
│       ├── cotacoes.ts         # cache de 15 min + fallback
│       └── dados.ts            # carrega e monta a carteira
└── tests/                      # vitest
```
