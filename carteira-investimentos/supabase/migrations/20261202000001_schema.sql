-- ============================================================
-- Carteira de Investimentos — schema base, RLS e funções
-- ============================================================
-- Todas as tabelas têm user_id e RLS ativo: cada usuário só
-- enxerga e altera as próprias linhas. Inclusive os dados de
-- mercado (cotações e histórico) ficam por usuário, o que
-- mantém a regra simples e permite apagar o histórico sintético
-- dos dados de exemplo sem afetar ninguém.
-- ============================================================

-- ---------- ativos ----------
create table public.ativos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker text not null check (ticker ~ '^[A-Z0-9^]{4,12}$'),
  nome text,
  tipo text not null default 'acao' check (tipo in ('acao', 'fii')),
  setor text not null default 'Não classificado',
  peso_alvo numeric(6,2) not null default 0 check (peso_alvo >= 0 and peso_alvo <= 100),
  preco_teto_manual numeric(14,4) check (preco_teto_manual is null or preco_teto_manual > 0),
  ativo_exemplo boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, ticker)
);

-- ---------- lancamentos ----------
create table public.lancamentos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  ticker text not null check (ticker ~ '^[A-Z0-9]{4,12}$'),
  tipo text not null check (tipo in ('compra', 'venda')),
  quantidade numeric(18,6) not null check (quantidade > 0),
  preco numeric(14,4) not null check (preco >= 0),
  custos numeric(14,2) not null default 0 check (custos >= 0),
  observacao text,
  exemplo boolean not null default false,
  criado_em timestamptz not null default now()
);
create index lancamentos_user_data_idx on public.lancamentos (user_id, data);

-- ---------- proventos (anunciados pela empresa, por cota) ----------
create table public.proventos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker text not null,
  tipo text not null check (tipo in ('dividendo', 'jcp', 'rendimento')),
  valor_por_cota numeric(14,8) not null check (valor_por_cota > 0),
  data_com date not null,
  data_pagamento date,
  status text not null default 'anunciado' check (status in ('anunciado', 'recebido')),
  fonte text not null default 'manual' check (fonte in ('manual', 'brapi', 'exemplo', 'csv')),
  exemplo boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, ticker, tipo, data_com, valor_por_cota)
);
create index proventos_user_datacom_idx on public.proventos (user_id, data_com);

-- ---------- historico_precos (fechamentos diários) ----------
create table public.historico_precos (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker text not null,
  data date not null,
  fechamento numeric(14,4) not null check (fechamento > 0),
  exemplo boolean not null default false,
  primary key (user_id, ticker, data)
);

-- ---------- cotacoes_cache (cache de 15 min da brapi) ----------
create table public.cotacoes_cache (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker text not null,
  nome text,
  preco numeric(14,4) not null,
  preco_anterior numeric(14,4),
  variacao_dia numeric(14,4),
  variacao_pct numeric(10,4),
  cotado_em timestamptz,          -- horário da cotação informado pela brapi
  atualizado_em timestamptz not null default now(), -- quando buscamos
  primary key (user_id, ticker)
);

-- ---------- snapshots_carteira ----------
create table public.snapshots_carteira (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null,
  patrimonio numeric(16,2) not null,
  valor_investido numeric(16,2) not null,
  proventos_acumulados numeric(16,2) not null default 0,
  exemplo boolean not null default false,
  primary key (user_id, data)
);

-- ---------- avisos ----------
create table public.avisos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('provento_anunciado', 'data_com_proxima', 'abaixo_preco_teto', 'queda_dia', 'fora_criterios', 'retencao_ir', 'sistema')),
  ticker text,
  mensagem text not null,
  lido boolean not null default false,
  chave text,                     -- evita aviso duplicado (ex.: tipo+ticker+data)
  exemplo boolean not null default false,
  criado_em timestamptz not null default now(),
  unique (user_id, chave)
);
create index avisos_user_lido_idx on public.avisos (user_id, lido, criado_em desc);

-- ---------- configuracoes (uma linha por usuário) ----------
create table public.configuracoes (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  dy_minimo numeric(6,2) not null default 6,
  payout_minimo numeric(6,2) not null default 40,
  payout_maximo numeric(6,2) not null default 100,
  roe_minimo numeric(6,2) not null default 12,
  roe_minimo_financeiro numeric(6,2) not null default 15,
  divida_ebitda_max_regulado numeric(6,2) not null default 3.5,
  divida_ebitda_max_demais numeric(6,2) not null default 2.5,
  anos_com_pagamento_min integer not null default 5,
  anos_janela_pagamento integer not null default 6,
  taxa_bazin numeric(6,2) not null default 7,
  concentracao_max_ativo numeric(6,2) not null default 15,
  concentracao_max_setor numeric(6,2) not null default 35,
  desvio_peso_alerta numeric(6,2) not null default 2,
  -- IRRF sobre JCP: 17,5% a partir de 01/01/2026 (LC 224/2025). Editável.
  aliquota_ir_jcp numeric(6,2) not null default 17.5,
  -- IR para comparar com o CDI líquido (renda fixa > 720 dias: 15%).
  aliquota_ir_cdi numeric(6,2) not null default 15,
  -- Retenção de 10% sobre dividendos acima de R$ 50 mil/mês por empresa (Lei 15.270/2025).
  limite_dividendos_mes_empresa numeric(14,2) not null default 50000,
  alerta_queda_dia_pct numeric(6,2) not null default 5,
  alerta_dias_data_com integer not null default 3,
  -- DY por cenário: {"padrao": {"pessimista": 5, "base": 7, "otimista": 9}, "ativos": {"ITSA4": {...}}}
  dy_cenarios jsonb not null default '{"padrao": {"pessimista": 5, "base": 7, "otimista": 9}, "ativos": {}}'::jsonb,
  atualizado_em timestamptz not null default now()
);

-- ---------- relatorios_analista ----------
create table public.relatorios_analista (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data date not null default current_date,
  titulo text not null,
  conteudo_markdown text not null,
  origem text not null default 'Claude (app)',
  exemplo boolean not null default false,
  criado_em timestamptz not null default now()
);

-- ============================================================
-- RLS: ativo em todas as tabelas, filtrando por user_id
-- ============================================================
do $$
declare t text;
begin
  foreach t in array array['ativos','lancamentos','proventos','historico_precos','cotacoes_cache',
                           'snapshots_carteira','avisos','configuracoes','relatorios_analista']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format($p$create policy %I on public.%I for select to authenticated using (user_id = (select auth.uid()))$p$, t || '_select_proprio', t);
    execute format($p$create policy %I on public.%I for insert to authenticated with check (user_id = (select auth.uid()))$p$, t || '_insert_proprio', t);
    execute format($p$create policy %I on public.%I for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))$p$, t || '_update_proprio', t);
    execute format($p$create policy %I on public.%I for delete to authenticated using (user_id = (select auth.uid()))$p$, t || '_delete_proprio', t);
  end loop;
end $$;

-- ============================================================
-- "Começar minha carteira": apaga SOMENTE dados de exemplo
-- do usuário logado (security invoker → RLS continua valendo).
-- Ativos de exemplo que já tenham lançamentos reais são
-- mantidos e apenas deixam de ser marcados como exemplo.
-- ============================================================
create or replace function public.apagar_dados_exemplo()
returns jsonb
language plpgsql
security invoker
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  n_lanc int; n_prov int; n_hist int; n_snap int; n_avisos int; n_rel int; n_ativos int;
begin
  if uid is null then
    raise exception 'não autenticado';
  end if;

  delete from public.lancamentos where user_id = uid and exemplo; get diagnostics n_lanc = row_count;
  delete from public.proventos where user_id = uid and exemplo; get diagnostics n_prov = row_count;
  delete from public.historico_precos where user_id = uid and exemplo; get diagnostics n_hist = row_count;
  delete from public.snapshots_carteira where user_id = uid and exemplo; get diagnostics n_snap = row_count;
  delete from public.avisos where user_id = uid and exemplo; get diagnostics n_avisos = row_count;
  delete from public.relatorios_analista where user_id = uid and exemplo; get diagnostics n_rel = row_count;

  -- ativo de exemplo que já tem lançamento real: preserva
  update public.ativos a set ativo_exemplo = false
   where a.user_id = uid and a.ativo_exemplo
     and exists (select 1 from public.lancamentos l where l.user_id = uid and l.ticker = a.ticker);

  delete from public.ativos where user_id = uid and ativo_exemplo; get diagnostics n_ativos = row_count;

  return jsonb_build_object(
    'lancamentos', n_lanc, 'proventos', n_prov, 'historico_precos', n_hist,
    'snapshots', n_snap, 'avisos', n_avisos, 'relatorios', n_rel, 'ativos', n_ativos
  );
end;
$$;

revoke all on function public.apagar_dados_exemplo() from public, anon;
grant execute on function public.apagar_dados_exemplo() to authenticated;
