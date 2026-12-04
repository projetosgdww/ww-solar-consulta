-- PROPOSTA DEV: não aplicar ao banco compartilhado. Revisar e testar isoladamente.
-- Não adicionar este schema à Data API nem conceder permissões aos navegadores.
begin;
create schema wwsolar_technical_private;
revoke all on schema wwsolar_technical_private from public, anon, authenticated;
create table wwsolar_technical_private.admin_allowlist (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default true,
 created_at timestamptz not null default now()
);
create table wwsolar_technical_private.documents (
 id uuid primary key default gen_random_uuid(), manufacturer text not null, model text,
 document_type text not null, revision text, source_uri text,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 object_key text, review_status text not null default 'pending' check(review_status in ('pending','verified','rejected')),
 created_at timestamptz not null default now(), unique(sha256)
);
create table wwsolar_technical_private.equipment (
 id uuid primary key default gen_random_uuid(), kind text not null, manufacturer text not null, model text not null,
 specs jsonb not null check(jsonb_typeof(specs)='object'), source_document_id uuid references wwsolar_technical_private.documents(id),
 revision text not null, unique(kind,manufacturer,model,revision)
);
create table wwsolar_technical_private.analyses (
 id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id),
 draft jsonb not null default '{}'::jsonb check(jsonb_typeof(draft)='object'),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create table wwsolar_technical_private.alternatives (
 id uuid primary key default gen_random_uuid(), analysis_id uuid not null references wwsolar_technical_private.analyses(id) on delete cascade,
 source_kit_id text, kit_snapshot jsonb not null check(jsonb_typeof(kit_snapshot)='object'),
 cost_cents bigint not null check(cost_cents>0), margin_bps integer not null check(margin_bps between 0 and 9999),
 sale_price_cents bigint generated always as (round(cost_cents::numeric*10000/(10000-margin_bps))::bigint) stored,
 created_at timestamptz not null default now()
);
create table wwsolar_technical_private.reports (
 id uuid primary key default gen_random_uuid(), analysis_id uuid not null references wwsolar_technical_private.analyses(id),
 revision integer not null check(revision>0), public_snapshot jsonb not null check(jsonb_typeof(public_snapshot)='object'),
 reviewed_by uuid not null references auth.users(id), reviewed_at timestamptz not null default now(),
 unique(analysis_id,revision)
);
create table wwsolar_technical_private.share_links (
 id uuid primary key default gen_random_uuid(), report_id uuid not null references wwsolar_technical_private.reports(id),
 token_hash text not null unique check(token_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now(), expires_at timestamptz generated always as ((created_at at time zone 'UTC' + interval '24 hours') at time zone 'UTC') stored,
 revoked_at timestamptz, created_by uuid not null references auth.users(id)
);
create table wwsolar_technical_private.audit (
 id uuid primary key default gen_random_uuid(), actor_id uuid references auth.users(id), action text not null,
 entity_id uuid, created_at timestamptz not null default now()
);
alter table wwsolar_technical_private.admin_allowlist enable row level security;
alter table wwsolar_technical_private.documents enable row level security;
alter table wwsolar_technical_private.equipment enable row level security;
alter table wwsolar_technical_private.analyses enable row level security;
alter table wwsolar_technical_private.alternatives enable row level security;
alter table wwsolar_technical_private.reports enable row level security;
alter table wwsolar_technical_private.share_links enable row level security;
alter table wwsolar_technical_private.audit enable row level security;
revoke all on all tables in schema wwsolar_technical_private from public, anon, authenticated;
-- Sem grants a backend nesta proposta. Aprovar role dedicada de menor privilégio depois.
-- reports: conceder INSERT/SELECT somente, nunca UPDATE/DELETE ao backend de publicação.
-- share_links: conceder INSERT/SELECT e UPDATE(revoked_at) apenas ao backend autorizado.
-- Consulta pública futura via backend: SELECT snapshot usando token_hash, expires_at>now(), revoked_at IS NULL.
-- Servidor valida sessão, app_metadata e allowlist antes de operações administrativas; nunca confiar na interface.
commit;
