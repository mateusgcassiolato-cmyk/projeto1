-- Última data de histórico por ticker do usuário logado (RLS se aplica: security invoker).
create or replace function public.ultimas_datas_historico(p_tickers text[])
returns table (ticker text, ultima date)
language sql
stable
security invoker
set search_path = ''
as $$
  select h.ticker, max(h.data) as ultima
    from public.historico_precos h
   where h.user_id = (select auth.uid()) and h.ticker = any(p_tickers)
   group by h.ticker;
$$;

revoke all on function public.ultimas_datas_historico(text[]) from public, anon;
grant execute on function public.ultimas_datas_historico(text[]) to authenticated;
