-- ============================================================
-- Dados de exemplo (fictícios), criados para cada novo usuário.
-- Tudo marcado com exemplo = true / ativo_exemplo = true.
-- Preços, histórico e proventos são SINTÉTICOS: servem apenas
-- para visualizar o sistema funcionando.
-- ============================================================

create or replace function public.criar_dados_exemplo(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  d date;
  k int;
  n int;
  preco numeric;
  ano int;
  mes int;
  dcom date;
  dpag date;
  qtd numeric;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  inicio date := ((now() at time zone 'America/Sao_Paulo')::date - 400);
begin
  -- Catálogo de exemplo: ticker, nome, setor, peso, preço-base, tendência, DPA anual, meses de pagamento
  create temporary table if not exists pg_temp._exemplo (
    ticker text, nome text, setor text, peso numeric, base numeric, tendencia numeric,
    dpa numeric, meses int[], semente numeric
  ) on commit drop;
  truncate pg_temp._exemplo;
  insert into pg_temp._exemplo values
    ('ITSA4',  'Itaúsa',             'Holding financeira',    12, 11.20,  0.14, 0.86, array[1,4,7,10], 1.1),
    ('BBSE3',  'BB Seguridade',      'Seguros',               10, 36.40,  0.10, 3.30, array[2,8],      2.3),
    ('CXSE3',  'Caixa Seguridade',   'Seguros',               10, 15.90,  0.18, 1.22, array[3,9],      3.7),
    ('TAEE11', 'Taesa',              'Energia elétrica',      10, 36.10,  0.06, 3.35, array[2,5,8,11], 4.2),
    ('CPFE3',  'CPFL Energia',       'Energia elétrica',      10, 41.30,  0.12, 3.70, array[5,11],     5.9),
    ('CPLE3',  'Copel',              'Energia elétrica',      10, 12.60,  0.20, 0.92, array[3,6,9,12], 6.4),
    ('VIVT3',  'Telefônica Brasil',  'Telecomunicações',      10, 31.20,  0.08, 2.05, array[4,10],     7.8),
    ('B3SA3',  'B3',                 'Serviços financeiros',  10, 13.30,  0.16, 0.78, array[3,6,9,12], 8.5),
    ('PETR4',  'Petrobras',          'Petróleo e gás',         9, 31.80, -0.07, 3.60, array[2,5,8,11], 9.2),
    ('VALE3',  'Vale',               'Mineração',              9, 57.90, -0.03, 4.70, array[3,9],     10.6);

  -- 1) Ativos
  insert into public.ativos (user_id, ticker, nome, tipo, setor, peso_alvo, ativo_exemplo)
  select p_user, e.ticker, e.nome, 'acao', e.setor, e.peso, true from pg_temp._exemplo e
  on conflict (user_id, ticker) do nothing;

  -- 2) Histórico sintético (dias úteis, ~400 dias) — inclui o Ibovespa (^BVSP)
  n := (select count(*) from generate_series(inicio, hoje - 1, interval '1 day') g
        where extract(isodow from g) < 6);
  for r in select ticker, base, tendencia, semente from pg_temp._exemplo
           union all select '^BVSP', 158000, 0.12, 12.3
  loop
    k := 0;
    for d in select g::date from generate_series(inicio, hoje - 1, interval '1 day') g
             where extract(isodow from g) < 6 order by g
    loop
      k := k + 1;
      preco := r.base * (1
                 + r.tendencia * (k - n)::numeric / n
                 + 0.045 * sin(k / 19.0 + r.semente)
                 + 0.018 * sin(k / 4.7 + r.semente * 2)
                 - 0.045 * sin(n / 19.0 + r.semente)
                 - 0.018 * sin(n / 4.7 + r.semente * 2));
      insert into public.historico_precos (user_id, ticker, data, fechamento, exemplo)
      values (p_user, r.ticker, d, round(preco, 2), true)
      on conflict (user_id, ticker, data) do nothing;
    end loop;
  end loop;

  -- 3) Compras fictícias nos últimos 12 meses (2 lotes por ativo, ~R$ 100 mil no total),
  --    ao preço de fechamento sintético do dia. Uma venda parcial de PETR4.
  for r in select e.*, row_number() over (order by e.ticker) as idx from pg_temp._exemplo e loop
    foreach k in array array[330 - (r.idx::int * 9), 150 - (r.idx::int * 7)] loop
      select h.data, h.fechamento into d, preco
        from public.historico_precos h
       where h.user_id = p_user and h.ticker = r.ticker and h.data <= hoje - k
       order by h.data desc limit 1;
      qtd := greatest(1, floor((r.peso * 500) / preco));
      insert into public.lancamentos (user_id, data, ticker, tipo, quantidade, preco, custos, observacao, exemplo)
      values (p_user, d, r.ticker, 'compra', qtd, preco, 2.50, 'Compra fictícia (exemplo)', true);
    end loop;
  end loop;

  select h.data, h.fechamento into d, preco
    from public.historico_precos h
   where h.user_id = p_user and h.ticker = 'PETR4' and h.data <= hoje - 45
   order by h.data desc limit 1;
  insert into public.lancamentos (user_id, data, ticker, tipo, quantidade, preco, custos, observacao, exemplo)
  values (p_user, d, 'PETR4', 'venda', 20, preco, 2.50, 'Venda fictícia (exemplo)', true);

  -- 4) Proventos fictícios de 2020 até os próximos ~25 dias (para preço-teto Bazin de 5 anos,
  --    DY 12 meses e próximos eventos). data-com no dia 10 do mês, pagamento 25 dias depois.
  for r in select * from pg_temp._exemplo loop
    for ano in 2020 .. extract(year from hoje)::int + 1 loop
      foreach mes in array r.meses loop
        dcom := make_date(ano, mes, 10);
        continue when dcom > hoje + 25;
        dpag := dcom + 25;
        insert into public.proventos (user_id, ticker, tipo, valor_por_cota, data_com, data_pagamento, status, fonte, exemplo)
        values (
          p_user, r.ticker,
          case when r.ticker in ('ITSA4', 'B3SA3', 'CPLE3', 'VIVT3') and mes = r.meses[1] then 'jcp' else 'dividendo' end,
          round(r.dpa * (1 - 0.035 * (extract(year from hoje)::int - ano)) / array_length(r.meses, 1), 6),
          dcom, dpag,
          case when dpag <= hoje then 'recebido' else 'anunciado' end,
          'exemplo', true
        )
        on conflict do nothing;
      end loop;
    end loop;
  end loop;

  -- 5) Avisos de exemplo
  insert into public.avisos (user_id, tipo, ticker, mensagem, chave, exemplo) values
    (p_user, 'sistema', null, 'Bem-vindo! Estes são dados de exemplo. Clique em "Começar minha carteira" quando quiser usar os seus.', 'exemplo-boas-vindas', true),
    (p_user, 'provento_anunciado', 'CPLE3', 'CPLE3 anunciou proventos (exemplo). Confira a data-com em Proventos.', 'exemplo-cple3-provento', true)
  on conflict do nothing;
end;
$$;

revoke all on function public.criar_dados_exemplo(uuid) from public, anon, authenticated;

-- ============================================================
-- Novo usuário → configurações padrão + dados de exemplo
-- ============================================================
create or replace function public.ao_criar_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.configuracoes (user_id) values (new.id) on conflict do nothing;
  perform public.criar_dados_exemplo(new.id);
  return new;
end;
$$;

revoke all on function public.ao_criar_usuario() from public, anon, authenticated;

create trigger ao_criar_usuario
  after insert on auth.users
  for each row execute function public.ao_criar_usuario();
