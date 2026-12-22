create or replace function wwsolar_private.register_kit_code() returns trigger
language plpgsql security definer set search_path = '' as $fn$
declare
 v_supplier text; v_structure text; v_fix text; v_power numeric; v_n integer; v_source text;
begin
 if new.kind <> 'kit' or new.active is not true or new.approved is not true then return new; end if;
 if exists(select 1 from wwsolar_private.kit_codes where kit_id=new.id) then return new; end if;
 v_source := upper(coalesce(new.payload->>'distribuidora',new.payload->>'fornecedor',''));
 -- O cadastro compartilhado também contém registros fora do catálogo comercial WW.
 if new.id !~ '^(FOTUS-|WW-FOTUS-|WW-SE-|WW-SOO-|WW-CAT-)' and v_source not in ('FOTUS','FOT','SOU','SOU ENERGY','SOO','SOOLLAR') then return new; end if;
 v_supplier := case
  when new.id like 'FOTUS-%' or new.id like 'WW-FOTUS-%' or v_source in ('FOTUS','FOT') then 'FOT'
  when new.id like 'WW-SE-%' or v_source in ('SOU','SOU ENERGY') then 'SOU'
  when new.id like 'WW-SOO-%' or v_source in ('SOO','SOOLLAR') then 'SOO'
  else null end;
 if v_supplier is null then raise exception 'Informe a distribuidora Fotus, Sou Energy ou Soollar antes de publicar o kit.'; end if;
 if coalesce(new.payload->>'potenciaKwp','') !~ '^[0-9]+([.][0-9]+)?$' then
  raise exception 'Potência do kit inválida.'; end if;
 v_power := (new.payload->>'potenciaKwp')::numeric;
 if v_power <= 0 then raise exception 'Potência do kit inválida.'; end if;
 v_fix := translate(lower(coalesce(new.payload->>'fixacao','')),'áàâãéêíóôõúç','aaaaeeiooouc');
 v_structure := case
  when position('solo' in v_fix)>0 then 'S'
  when position('mini trilho' in v_fix)>0 or position('minitrilho' in v_fix)>0 then 'T'
  when position('|' in v_fix)>0 and position('ceramic' in v_fix)>0 and (position('metal' in v_fix)>0 or position('fibrocimento' in v_fix)>0) then 'U'
  when position('fibrometal' in v_fix)>0 then 'M'
  when position('fibrocimento' in v_fix)>0 then 'F'
  when position('ceramic' in v_fix)>0 then 'C'
  when position('metal' in v_fix)>0 then 'M'
  when position('laje' in v_fix)>0 then 'L'
  else 'O' end;
 perform pg_advisory_xact_lock(hashtextextended('wwsolar_kit_codes_'||v_supplier,0));
 if exists(select 1 from wwsolar_private.kit_codes where kit_id=new.id) then return new; end if;
 select coalesce(max(ordinal),0)+1 into v_n from wwsolar_private.kit_codes where supplier=v_supplier;
 insert into wwsolar_private.kit_codes(kit_id,code,supplier,ordinal)
 values(new.id,'WW-'||v_supplier||'-'||lpad(round(v_power*100)::text,greatest(5,length(round(v_power*100)::text)),'0')||'-'||v_structure||'-'||lpad(v_n::text,greatest(4,length(v_n::text)),'0'),v_supplier,v_n);
 return new;
end $fn$;
