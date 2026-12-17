-- Executar apenas em DEV isolado, após confirmar o destino.
begin;
insert into storage.buckets(id,name,public)
values ('fotus-base-privada-dev','fotus-base-privada-dev',false)
on conflict(id) do nothing;
do $$ begin
 if exists(select 1 from storage.buckets where id='fotus-base-privada-dev' and public)
 or not (select relrowsecurity from pg_class where oid='storage.objects'::regclass)
 then raise exception 'Storage inseguro'; end if;
end $$;
-- Somente identidade técnica dedicada, sem senha ou sessão no frontend.
create policy fotus_dev_guard on storage.objects as restrictive for all to anon,authenticated
using (bucket_id <> 'fotus-base-privada-dev' or
 (auth.role()='authenticated' and auth.jwt()->'app_metadata'->>'fotus_dev_reader'='true'))
with check (bucket_id <> 'fotus-base-privada-dev');
create policy fotus_dev_read on storage.objects for select to authenticated
using (bucket_id='fotus-base-privada-dev' and auth.jwt()->'app_metadata'->>'fotus_dev_reader'='true');
create policy fotus_dev_no_delete on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id <> 'fotus-base-privada-dev');
create schema if not exists fotus_dev;
revoke all on schema fotus_dev from public,anon,authenticated;
create table fotus_dev.imports(
 version text primary key check(version ~ '^[a-f0-9]{64}$'),
 csv_sha256 text not null, json_sha256 text not null,
 candidates integer not null check(candidates>0), statuses jsonb not null,
 imported_at timestamptz not null default now()
);
alter table fotus_dev.imports enable row level security;
create table fotus_dev.candidates(
 version text references fotus_dev.imports(version) on delete cascade,
 ordinal integer not null, payload jsonb not null, primary key(version,ordinal)
);
alter table fotus_dev.candidates enable row level security;
commit;
