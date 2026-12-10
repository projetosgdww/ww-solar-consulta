-- Correção preparada para homologação. NÃO aplicar sem autorização para o banco
-- compartilhado drutoqwkjzdsirqthdux, que também atende o catálogo oficial.
-- A migração SaaS 007 revogou privilégios de todas as tabelas public e não
-- recompôs estes grants legados. As políticas RLS existentes continuam ativas.

begin;

do $guard$
begin
  if to_regclass('public.wwsolar_catalog') is null
     or to_regclass('public.wwsolar_client_access') is null
     or to_regclass('public.wwsolar_carts') is null
     or to_regclass('public.wwsolar_sellers') is null then
    raise exception 'Tabelas legadas WW Solar ausentes; interromper correção';
  end if;
  if not (select relrowsecurity from pg_class where oid='public.wwsolar_catalog'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.wwsolar_client_access'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.wwsolar_carts'::regclass)
     or not (select relrowsecurity from pg_class where oid='public.wwsolar_sellers'::regclass) then
    raise exception 'RLS legada não está ativa; interromper correção';
  end if;
  if not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='wwsolar_catalog'
      and policyname='wwsolar_catalog_active_members' and cmd='SELECT'
  ) or not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='wwsolar_client_access'
      and policyname='wwsolar_read_own_access' and cmd='SELECT'
  ) or not exists (
    select 1 from pg_policies
    where schemaname='public' and tablename='wwsolar_sellers'
      and policyname='wwsolar_sellers_read_own' and cmd='SELECT'
  ) or (select count(*) from pg_policies
        where schemaname='public' and tablename='wwsolar_carts'
          and policyname in ('wwsolar_cart_own_read','wwsolar_cart_own_insert',
                             'wwsolar_cart_own_update','wwsolar_cart_own_delete')) <> 4 then
    raise exception 'Políticas RLS legadas ausentes; interromper correção';
  end if;
end
$guard$;

grant select on table public.wwsolar_catalog to authenticated;
grant select on table public.wwsolar_client_access to authenticated;
grant select on table public.wwsolar_sellers to authenticated;
grant select, insert, update, delete on table public.wwsolar_carts to authenticated;

do $verify$
begin
  if not has_table_privilege('authenticated','public.wwsolar_catalog','SELECT')
     or not has_table_privilege('authenticated','public.wwsolar_client_access','SELECT')
     or not has_table_privilege('authenticated','public.wwsolar_sellers','SELECT')
     or not has_table_privilege('authenticated','public.wwsolar_carts','SELECT')
     or not has_table_privilege('authenticated','public.wwsolar_carts','INSERT')
     or not has_table_privilege('authenticated','public.wwsolar_carts','UPDATE')
     or not has_table_privilege('authenticated','public.wwsolar_carts','DELETE') then
    raise exception 'Os privilégios legados não foram restaurados';
  end if;
end
$verify$;

commit;
