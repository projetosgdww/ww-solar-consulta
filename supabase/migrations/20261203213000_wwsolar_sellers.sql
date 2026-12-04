-- WW Solar: acesso dedicado de vendedores para emissão de propostas online.
-- Vendedor NÃO é administrador do Supabase e NÃO acessa tabelas administrativas,
-- custos privados, vendas manuais, tarifas ou catálogo de peças avulsas.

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

-- Libera ao vendedor ativo (após troca obrigatória de senha, exigida pela policy
-- RESTRICTIVE wwsolar_require_personal_password_catalog) apenas leitura de kits
-- ativos e aprovados no catálogo. Peças avulsas e kits inativos/retirados ficam bloqueados.
drop policy if exists "wwsolar_catalog_active_sellers" on public.wwsolar_catalog;
create policy "wwsolar_catalog_active_sellers" on public.wwsolar_catalog
for select to authenticated
using (
  kind = 'kit'
  and active = true
  and approved = true
  and (select auth.jwt()->'app_metadata'->>'wwsolar_role') = 'seller'
  and exists (
    select 1 from public.wwsolar_sellers s
    where s.user_id = (select auth.uid()) and s.active = true
  )
);
