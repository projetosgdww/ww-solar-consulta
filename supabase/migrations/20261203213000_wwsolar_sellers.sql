-- WW Solar: acesso dedicado de vendedores para emissão de propostas online.
-- Vendedor NÃO é administrador do Supabase e NÃO tem SELECT direto em wwsolar_catalog
-- nem em tabelas administrativas. A leitura de kits para vendedores ocorre apenas via
-- RPC com allowlist explícita de campos necessários à proposta (sem fornecedor,
-- observacaoComercial, estoque ou outros campos internos).

create table if not exists public.wwsolar_sellers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 120),
  email text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists wwsolar_sellers_email_uidx
  on public.wwsolar_sellers (lower(email));

alter table public.wwsolar_sellers enable row level security;

revoke all on public.wwsolar_sellers from anon, authenticated;

grant usage on schema public to service_role;
grant select, insert, update on public.wwsolar_sellers to service_role;
grant select on public.wwsolar_sellers to authenticated;

-- O vendedor pode consultar apenas o próprio registro (usado na verificação
-- servidor-a-servidor de estado ativo e na tela de entrada do painel).
-- Listagem e gestão de vendedores ficam restritas à Edge Function validada como superadmin.
drop policy if exists "wwsolar_sellers_read_own" on public.wwsolar_sellers;
create policy "wwsolar_sellers_read_own" on public.wwsolar_sellers
for select to authenticated
using (user_id = (select auth.uid()));

-- Garante que o vendedor NÃO tenha acesso SELECT direto à tabela wwsolar_catalog
-- (que contém campos internos como fornecedor, observacaoComercial e estoque).
drop policy if exists "wwsolar_catalog_active_sellers" on public.wwsolar_catalog;

-- RPC com allowlist estrita: entrega ao vendedor ativo (após troca obrigatória de senha)
-- apenas kits ativos/aprovados e apenas os campos técnicos/comerciais necessários ao motor de propostas.
create or replace function public.wwsolar_seller_catalog_kits(p_kit_id text default null)
returns table(
  id text,
  kind text,
  title text,
  price numeric,
  payload jsonb,
  active boolean,
  approved boolean,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    c.id,
    c.kind,
    c.title,
    c.price,
    pg_catalog.jsonb_strip_nulls(pg_catalog.jsonb_build_object(
      'placas', c.payload->'placas',
      'moduloWp', c.payload->'moduloWp',
      'potenciaKwp', c.payload->'potenciaKwp',
      'moduloFabricante', c.payload->'moduloFabricante',
      'tipoModulo', c.payload->'tipoModulo',
      'modeloModulo', c.payload->'modeloModulo',
      'moduloModelo', c.payload->'moduloModelo',
      'moduleModel', c.payload->'moduleModel',
      'modeloModuloFabricante', c.payload->'modeloModuloFabricante',
      'moduloModeloFabricante', c.payload->'moduloModeloFabricante',
      'inversor', c.payload->'inversor',
      'quantidadeInversores', c.payload->'quantidadeInversores',
      'tipoRede', c.payload->'tipoRede',
      'fixacao', c.payload->'fixacao',
      'componentesIncluidos', c.payload->'componentesIncluidos',
      'somenteCotacao', c.payload->'somenteCotacao',
      'moduleSku', c.payload->'moduleSku',
      'moduloSku', c.payload->'moduloSku',
      'module_id', c.payload->'module_id',
      'inverterSku', c.payload->'inverterSku',
      'inversorSku', c.payload->'inversorSku',
      'inverter_id', c.payload->'inverter_id'
    )) as payload,
    c.active,
    c.approved,
    c.updated_at
  from public.wwsolar_catalog c
  where
    (select auth.uid()) is not null
    and (select auth.jwt()->'app_metadata'->>'wwsolar_role') = 'seller'
    and coalesce((select auth.jwt()->'app_metadata'->>'wwsolar_password_change_required'), 'false') <> 'true'
    and exists (
      select 1 from public.wwsolar_sellers s
      where s.user_id = (select auth.uid()) and s.active = true
    )
    and c.kind = 'kit'
    and c.active is true
    and c.approved is true
    and (p_kit_id is null or c.id = p_kit_id)
  order by c.id asc;
$$;

revoke all on function public.wwsolar_seller_catalog_kits(text) from PUBLIC, anon;
grant execute on function public.wwsolar_seller_catalog_kits(text) to authenticated;
