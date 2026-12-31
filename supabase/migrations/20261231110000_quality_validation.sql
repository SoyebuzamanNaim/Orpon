-- Required JSON keys may still contain null; reusable templates must stay readable.
create or replace function orpon_private.quantity(p jsonb, unit text) returns numeric
language plpgsql immutable set search_path='' as $$ declare q numeric; begin
 if jsonb_typeof(p) is distinct from 'number' or unit is null then raise exception 'VALIDATION_ERROR'; end if;
 q:=(p#>>'{}')::numeric;
 if unit not in ('KG','L','UNIT','PACK','PORTION') or q<=0 or q>1000000 or q<>round(q,3) or (unit not in ('KG','L') and q<>trunc(q)) then raise exception 'VALIDATION_ERROR'; end if;
 return q;
end $$;
create or replace function orpon_private.safe_template(t jsonb) returns void language plpgsql immutable set search_path='' as $$
begin
 perform orpon_private.assert_fields(t,array['kind','title','description','category','unit','condition'],array['kind','title','description','category','unit']);
 perform orpon_private.require_text(t->'title',3,160); perform orpon_private.require_text(t->'description',3,3000);
 if coalesce(t->>'kind','') not in ('FOOD','ITEM') or coalesce(t->>'category','') not in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD','CLOTHING','BOOKS','FURNITURE','HOUSEHOLD','WORKING_ELECTRONICS')
  or ((t->>'kind'='FOOD') is distinct from (t->>'category' in ('PACKAGED_FOOD','PRODUCE','PREPARED_FOOD')))
  or (t->>'kind'='FOOD' and t ? 'condition') or (t->>'kind'='ITEM' and coalesce(t->>'condition','') not in ('NEW','GOOD','FAIR')) then raise exception 'VALIDATION_ERROR'; end if;
 perform orpon_private.quantity('1',t->>'unit');
end $$;
revoke all on function orpon_private.quantity(jsonb,text),orpon_private.safe_template(jsonb) from public,anon,authenticated;
