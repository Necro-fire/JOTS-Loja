-- Incremental após o piloto de cadastro. Nenhum usuário é promovido.
begin;
set local lock_timeout='4s';
do $$
begin
 if to_regclass('jots_interno.fila_etiquetas') is null or to_regprocedure('public.proxima_etiqueta_matriz(bigint[],uuid)') is null
 or position('pg_advisory_xact_lock' in pg_get_functiondef('jots_interno.etiquetas_matriz(text,jsonb,integer,integer,bigint[],uuid)'::regprocedure))=0
 or position('produto_code_seq' in pg_get_functiondef('public.generate_product_codes()'::regprocedure))=0
 then raise exception 'Verifique versão do cadastro, fila e sequência de códigos';end if;
end $$;
insert into public.permissions(module,action,description) values('cadastro_matriz','foto','Cadastrar por foto e enviar à Elgin da matriz');
insert into public.roles(name,description) values ('Cadastro por foto - Matriz','Exclusivo para cadastrar armações na filial 1. Não acumular permissões.');
insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r,public.permissions p where r.name='Cadastro por foto - Matriz' and p.module='cadastro_matriz' and p.action='foto';

-- Contas exclusivas. Bloqueia leituras diretas concedidas a funcionários no legado.
do $guard$
declare t text;
begin
 foreach t in array array['alertas_estoque','audit_logs','boleto_alertas','caixa_movimentacoes','caixas','clientes','compra_items','compras_fornecedor','consignado_historico','consignado_trocas','consignados','descontos_atacado','empresas','estoque','estoque_movimentacoes','fornecedor_produtos','fornecedores','funcionarios_auth','login_attempts','notas_fiscais','produtos','security_alerts','system_settings','tipos_produto','venda_item_cancelamentos','venda_items','vendas'] loop

  if not exists(select from pg_class where oid=to_regclass('public.'||t) and relrowsecurity)
    then raise exception 'Confira a tabela % e a proteção de linhas',t;end if;
  execute format('create policy jots_cadastro_v8 on public.%I as restrictive for all to authenticated using ((select public.has_role(auth.uid(),''admin'') or not public.has_permission(auth.uid(),''cadastro_matriz'',''foto''))) with check ((select public.has_role(auth.uid(),''admin'') or not public.has_permission(auth.uid(),''cadastro_matriz'',''foto'')))',t);
 end loop;
end $guard$;

create function jots_interno.equipe_v8() returns boolean language sql stable security definer set search_path=''
as $$
 select auth.uid() is not null and public.has_permission(auth.uid(),'cadastro_matriz','foto')
 and not public.has_role(auth.uid(),'admin')
 and exists(select from public.funcionarios_auth f where f.user_id=auth.uid() and f.status='active' and f.filial_id='1')
 and not exists(select from public.get_user_permissions(auth.uid()) p where (p.module,p.action)<>('cadastro_matriz','foto'))
 and has_function_privilege('authenticated','public.etiquetas_matriz(text,jsonb,integer,integer,bigint[],uuid)','execute')
$$;
revoke all on function jots_interno.equipe_v8() from public,anon;
grant execute on function jots_interno.equipe_v8() to authenticated;
create policy jots_foto_v8 on storage.objects for insert to authenticated
 with check (bucket_id='product-images' and name ~ '^[a-f0-9-]{36}[.]jpg$' and (select jots_interno.equipe_v8()));

-- Uma consulta devolve somente existência. O envio revalida sob a mesma trava do adm.
create function public.jots_foto_v8(_acao text,_dados jsonb default null,_quantidade integer default null,_etiquetas integer default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 ref text:=upper(trim(_dados->>'referencia')); cor text:=_dados->>'classificacao';
 chave text:=regexp_replace(ref,'[[:space:]-]','','g');
 preco integer; cod jsonb; prod uuid; pedido bigint; linha text:=_dados->>'linha_venda';
 existe boolean; resposta jsonb; u uuid:=auth.uid();
begin
 if jots_interno.equipe_v8() is not true then raise exception 'Confira o cargo exclusivo e a filial 1 com a administração.' using errcode='42501';end if;
 perform public.assert_filial_access('1');
 if _acao='acesso' then return 'true'::jsonb;end if;
 if nullif(chave,'') is null or coalesce(cor,'') !~ '^C[0-9]{1,3}$' then raise exception 'Confira modelo e cor.';end if;
 if _acao is null or _acao not in ('consultar','cadastrar','sem_fila') then raise exception 'Operação inválida';end if;
 if _acao<>'consultar' then perform pg_advisory_xact_lock(hashtextextended(chave||'/'||cor,0));end if;
 select exists(select from public.produtos p where p.filial_id='1' and not p.is_acessorio and
 regexp_replace(upper(coalesce(nullif(p.referencia,''),p.model)),'[[:space:]-]','','g')=chave and upper(trim(p.classificacao))=cor) into existe;
 if _acao='consultar' then return to_jsonb(existe);end if;
 if existe then raise exception 'Modelo e cor já existentes na matriz.' using errcode='23505';end if;
 preco:=case linha when 'Basic' then 48 when 'Premium' then 65 when 'Gold' then 80 when 'Promocional' then 38 end;
 if preco is null or (_dados->>'retail_price')::numeric is distinct from preco::numeric
 or (_dados->>'filial_id') is distinct from '1' or _dados->'is_acessorio' is distinct from 'false'::jsonb
 or coalesce(_dados->>'category','') not in ('Receituário','Solar') or coalesce(_dados->>'ncm','') !~ '^[0-9]{8}$'
 or _dados ?| array['custo','barcode','code','id'] or coalesce(_quantidade,0) not between 1 and 99999
 or (_acao='cadastrar' and coalesce(_etiquetas,0) not between 1 and 99999)
 or coalesce(_dados->>'image_url','') !~ '^https://[a-zA-Z0-9.-]+/storage/v1/object/public/product-images/[a-f0-9-]{36}[.]jpg$'
 or not exists(select from storage.objects where bucket_id='product-images' and name=split_part(_dados->>'image_url','/product-images/',2)
 and owner_id=u::text)
 then raise exception 'Confira foto, dados da armação e quantidades.' using errcode='22023'; end if;
 -- Mesma sequência, estoque, auditoria e fila do piloto. Sem conceder produtos/create.
 cod:=public.generate_product_codes();
 if nullif(cod->>'barcode','') is null then raise exception 'Código ausente';end if;
 insert into public.produtos(filial_id,code,barcode,referencia,model,classificacao,category,retail_price,linha_venda,
 description,image_url,is_acessorio,categoria_idade,genero,estilo,formato_olho,cor_armacao,color,cor_haste,material_aro,
 material_haste,lens_size,altura_lente,bridge_size,temple_size,tipo_lente,polarizado,tipo_haste,ponte_armacao,hash_produto,ncm,
 personalizado,acrescimo_personalizado,subcategoria_acessorio,categoria_acessorio,tipo_acessorio,variacao_acessorio,cor_acessorio,material_acessorio,tipo_venda)
 select '1',cod->>'code',cod->>'barcode',ref,ref,cor,x.category,preco,linha,'',x.image_url,false,'',x.genero,x.estilo,
 nullif(x.formato_olho,''),x.cor_armacao,x.cor_armacao,x.cor_haste,x.material_aro,'',x.lens_size,0,x.bridge_size,x.temple_size,
 '','','Comum',x.ponte_armacao,x.hash_produto,x.ncm,false,0,'','','','','','',''
 from jsonb_populate_record(null::public.produtos,_dados) x returning id into prod;
 perform set_config('app.estoque_origem','cadastro_produto',true);
 perform set_config('app.estoque_ref',prod::text,true);
 insert into public.estoque(produto_id,filial_id,quantidade) values(prod,'1',_quantidade)
 on conflict(produto_id,filial_id) do update set quantidade=excluded.quantidade;
 if _acao='cadastrar' then
   insert into jots_interno.fila_etiquetas(produto_id,quantidade) values(prod,_etiquetas) returning id into pedido;
 end if;
 resposta:=jsonb_build_array(jsonb_build_object('id',prod,'filial_id','1','code',cod->>'code','barcode',cod->>'barcode','pedido',pedido));
 insert into public.audit_logs(user_id,user_name,action,module,details) values(u,public.current_user_name(),'create_product','produtos',
 jsonb_build_object('produtos',resposta,'quantidade',_quantidade));
 return resposta;
end $$;
revoke all on function public.jots_foto_v8(text,jsonb,integer,integer) from public,anon;
grant execute on function public.jots_foto_v8(text,jsonb,integer,integer) to authenticated;
commit;
