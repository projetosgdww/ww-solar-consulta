'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');

const adminHtml=fs.readFileSync('admin-dev.html','utf8');
const adminJs=fs.readFileSync('admin-dev.js','utf8');
const migration=fs.readFileSync('supabase/migrations/20261203213000_wwsolar_sellers.sql','utf8');
const fn=fs.readFileSync('supabase/functions/wwsolar-sellers/index.ts','utf8');

test('migração de vendedores isola tabela própria com RLS e entrega kits somente via RPC allowlisted',()=>{
 assert.match(migration,/create table if not exists public\.wwsolar_sellers/i);
 assert.match(migration,/alter table public\.wwsolar_sellers enable row level security/i);
 assert.match(migration,/revoke all on public\.wwsolar_sellers from anon, authenticated/i);
 assert.match(migration,/create policy "wwsolar_sellers_read_own"/i);
 assert.match(migration,/drop policy if exists "wwsolar_catalog_active_sellers" on public\.wwsolar_catalog/i);
 assert.doesNotMatch(migration,/create policy "wwsolar_catalog_active_sellers"/i);
 assert.match(migration,/create or replace function public\.wwsolar_seller_catalog_kits/i);
 assert.match(migration,/security definer/i);
 assert.match(migration,/set search_path = ''/i);
 assert.match(migration,/revoke all on function public\.wwsolar_seller_catalog_kits\(text\) from PUBLIC, anon/i);
 assert.match(migration,/grant execute on function public\.wwsolar_seller_catalog_kits\(text\) to authenticated/i);
 const rpcBody=migration.slice(migration.indexOf('create or replace function public.wwsolar_seller_catalog_kits'));
 assert.match(rpcBody,/c\.kind = 'kit'/i);
 assert.match(rpcBody,/c\.active is true/i);
 assert.match(rpcBody,/c\.approved is true/i);
 assert.match(rpcBody,/'wwsolar_role'\)\s*=\s*'seller'/i);
 assert.doesNotMatch(rpcBody,/fornecedor|observacaoComercial|estoque|origemKit|validacaoTecnica/);
});

test('Edge Function wwsolar-sellers separa superadmin e troca obrigatória do vendedor',()=>{
 assert.doesNotMatch(fn,/Access-Control-Allow-Origin["']?\s*:\s*["']\*/);
 assert.match(fn,/wwsolar_role:\s*"seller"/);
 assert.match(fn,/wwsolar_password_change_required:\s*true/);
 assert.match(fn,/crypto\.getRandomValues\(new Uint8Array\(9\)\)/);
 assert.match(fn,/async function verifySuperAdmin/);
 assert.match(fn,/superadmin_required/);
 assert.match(fn,/action === "complete_setup"/);
 assert.match(fn,/newPassword\.length < 12/);
 assert.match(fn,/wwsolar_password_change_required:\s*false/);
 assert.match(fn,/ban_duration:\s*active \? "none" : "876000h"/);
 assert.match(fn,/deleteUser\(created\.user\.id\)/);
 // Não exige símbolos desnecessários na senha pessoal (frase simples aceita)
 assert.doesNotMatch(fn,/\[!@#\$%\^&\*\]/);
});

test('painel restringe aba Vendedores ao superadmin e restringe vendedor apenas a Propostas',()=>{
 for(const id of [
  'admin-tab-sellers','admin-sellers-panel','admin-seller-form','seller-full-name','seller-email',
  'admin-seller-credential','seller-cred-password','seller-cred-url','seller-cred-copy','seller-cred-hide',
  'seller-password-setup','seller-password-setup-form','seller-new-password','seller-confirm-password'
 ]){
  assert.ok(adminHtml.includes('id="'+id+'"'),'ausente: '+id);
 }
 assert.match(adminHtml,/id="admin-tab-sellers"[^>]*hidden/);
 assert.match(adminJs,/probeSuperAdminSellers/);
 assert.match(adminJs,/if\(which==='sellers'&&!superAdmin\)return/);
 assert.match(adminJs,/function enableSeller\(/);
 assert.match(adminJs,/ready=false;sellerReady=true;superAdmin=false/);
 assert.match(adminJs,/wwsolar-sellers/);
 assert.match(adminJs,/clearSellerCredential\(\)/);
 assert.doesNotMatch(adminJs,/auth\.refreshSession\(/);
});
