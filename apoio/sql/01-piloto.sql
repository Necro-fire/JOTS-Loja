-- Somente em cópia privada primeiro. Esta instalação é transacional e de uso único.
begin;
set local lock_timeout='3s';
set local statement_timeout='45s';
do $$ begin
  if to_regprocedure('public.salvar_produto(jsonb,uuid,text[],integer)') is null
      or to_regprocedure('public.assert_filial_access(text)') is null
      or to_regprocedure('public.pode(text,text)') is null
      or to_regclass('realtime.messages') is null
      or to_regprocedure('realtime.send(jsonb,text,text,boolean)') is null then
    raise exception 'Confira a versão das rotinas de produto e Realtime antes de instalar.';
  end if;
  if to_regnamespace('jots_interno') is not null then
    raise exception 'Há uma integração existente. Compare as versões sem reaplicar.';
  end if;
end $$;
alter table public.produtos add column linha_venda text, add column formato_olho text;

-- Cadastro e fila da matriz na mesma transação. Nenhuma movimentação ao imprimir.
create schema if not exists jots_interno;
revoke all on schema jots_interno from public, anon;
grant usage on schema jots_interno to authenticated;

create table jots_interno.fila_etiquetas (
  id bigint generated always as identity primary key,
  produto_id uuid not null references public.produtos(id) on delete cascade,
  quantidade integer not null check (quantidade between 1 and 99999),
  criado_em timestamptz not null default now(),
  criado_por uuid not null default auth.uid(),
  confirmado_em timestamptz,
  confirmado_por uuid,
  reserva uuid,
  validade timestamptz
);
alter table jots_interno.fila_etiquetas enable row level security;
revoke all on jots_interno.fila_etiquetas from public,anon,authenticated;
create index fila_produto on jots_interno.fila_etiquetas(produto_id);
create index fila_aberta on jots_interno.fila_etiquetas(id) where confirmado_em is null;

create function jots_interno.etiquetas_matriz(_acao text,_dados jsonb,_quantidade integer,_etiquetas integer,_ids bigint[],_reserva uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  resultado jsonb;
  afetadas integer;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(),'admin'),false) or not coalesce(public.pode('produtos','create'),false) then
    raise exception 'Sem permissão de cadastro' using errcode='42501';
  end if;
  perform public.assert_filial_access('1');
  if _acao in ('cadastrar','sem_fila') then
    if coalesce(_dados->>'filial_id','')<>'1' or coalesce(_quantidade,0) not between 1 and 99999
      or (_acao='cadastrar' and coalesce(_etiquetas,0) not between 1 and 99999) then
      raise exception 'Confira a matriz e as quantidades.';
    end if;
    if nullif(trim(_dados->>'referencia'),'') is null or coalesce(_dados->>'classificacao','') !~ '^C[0-9]{1,3}$'
       or coalesce(_dados->>'linha_venda','') not in ('Basic','Gold','Premium','Promocional')
       or coalesce(_dados->>'ncm','') !~ '^[0-9]{8}$' or (_dados->>'is_acessorio')::boolean is distinct from false then
      raise exception 'Confira a referência, cor, linha e NCM.' using errcode='22023';
    end if;
    -- Serializa o mesmo modelo e cor mesmo em dois celulares. A rotina original segue intacta.
    perform pg_advisory_xact_lock(hashtextextended(regexp_replace(upper(_dados->>'referencia'),'[[:space:]-]','','g')||'/'||(_dados->>'classificacao'),0));
    if exists (select 1 from public.produtos p where p.filial_id='1' and not p.is_acessorio
      and regexp_replace(upper(coalesce(nullif(p.referencia,''),p.model)),'[[:space:]-]','','g')=
          regexp_replace(upper(_dados->>'referencia'),'[[:space:]-]','','g')
      and upper(trim(p.classificacao))=(_dados->>'classificacao')) then
      raise exception 'Modelo e cor já existentes na matriz.' using errcode='23505';
    end if;
    resultado := public.salvar_produto(_dados,null,array['1']::text[],_quantidade);
    if (resultado->0->>'filial_id') is distinct from '1' or nullif(resultado->0->>'barcode','') is null then
      raise exception 'O cadastro não gerou uma etiqueta da matriz.';
    end if;
    update public.produtos set linha_venda=_dados->>'linha_venda',formato_olho=nullif(_dados->>'formato_olho','')
      where id=(resultado->0->>'id')::uuid and filial_id='1';
    if not found then raise exception 'Produto não encontrado na matriz.'; end if;
    if _acao='sem_fila' then return resultado; end if;
    insert into jots_interno.fila_etiquetas(produto_id,quantidade) values ((resultado->0->>'id')::uuid,_etiquetas);
    return resultado;
  elsif _acao='listar' then
    return (select coalesce(jsonb_agg(jsonb_build_object('id',f.id,'quantidade',f.quantidade,
      'modelo',coalesce(nullif(p.referencia,''),p.model),'cor',p.classificacao,'barcode',p.barcode,
      'ocupada',coalesce(f.validade>now(),false)) order by f.id),'[]'::jsonb)
      from jots_interno.fila_etiquetas f join public.produtos p on p.id=f.produto_id
      where f.confirmado_em is null and p.filial_id='1');
  end if;
  if coalesce(cardinality(_ids),0)=0 or _reserva is null then raise exception 'Selecione as etiquetas.'; end if;
  if _acao='reservar' then
    update jots_interno.fila_etiquetas set reserva=_reserva, validade=now()+interval '10 minutes'
    where id=any(_ids) and confirmado_em is null and (validade is null or validade<=now());
  elsif _acao in ('confirmar','liberar') then
    update jots_interno.fila_etiquetas set reserva=null, validade=null,
      confirmado_em=case when _acao='confirmar' then now() end,
      confirmado_por=case when _acao='confirmar' then auth.uid() end
    where id=any(_ids) and confirmado_em is null and reserva=_reserva;
  else raise exception 'Operação inválida.';
  end if;
  get diagnostics afetadas = row_count;
  if afetadas<>cardinality(_ids) then raise exception 'A fila mudou. Atualize e confira antes de imprimir.'; end if;
  return to_jsonb(afetadas);
end;
$$;
revoke all on function jots_interno.etiquetas_matriz(text,jsonb,integer,integer,bigint[],uuid) from public,anon;
grant execute on function jots_interno.etiquetas_matriz(text,jsonb,integer,integer,bigint[],uuid) to authenticated;

create function public.etiquetas_matriz(_acao text,_dados jsonb default null,_quantidade integer default null,
  _etiquetas integer default null,_ids bigint[] default null,_reserva uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select jots_interno.etiquetas_matriz(_acao,_dados,_quantidade,_etiquetas,_ids,_reserva)
$$;
revoke all on function public.etiquetas_matriz(text,jsonb,integer,integer,bigint[],uuid) from public,anon;
grant execute on function public.etiquetas_matriz(text,jsonb,integer,integer,bigint[],uuid) to authenticated;


-- A chave identifica uma intenção de reimpressão.
alter table jots_interno.fila_etiquetas add column chave_reimpressao uuid;
create unique index fila_chave_reimpressao on jots_interno.fila_etiquetas(criado_por,chave_reimpressao);

create function jots_interno.reimprimir_etiqueta_matriz(_produto uuid,_etiquetas integer,_chave uuid,_codigo text)
returns bigint language plpgsql security definer set search_path = '' as $$
declare
  pedido bigint;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(),'admin'),false) or not coalesce(public.pode('produtos','create'),false) then
    raise exception 'Sem permissão de cadastro.' using errcode='42501';
  end if;
  perform public.assert_filial_access('1');
  if _chave is null or coalesce(_etiquetas,0) not between 1 and 99999 then
    raise exception 'Confira a quantidade.' using errcode='22023';
  end if;
  perform 1 from public.produtos where id=_produto and filial_id='1' and not is_acessorio
    and nullif(trim(barcode),'') is not null and barcode=_codigo for share;
  if not found then
    raise exception 'Confira o produto e o código da matriz.' using errcode='22023';
  end if;
  insert into jots_interno.fila_etiquetas(produto_id,quantidade,chave_reimpressao)
    values(_produto,_etiquetas,_chave)
    on conflict (criado_por,chave_reimpressao) do nothing returning id into pedido;
  if pedido is null then
    select id into pedido from jots_interno.fila_etiquetas
      where criado_por=auth.uid() and chave_reimpressao=_chave
      and produto_id=_produto and quantidade=_etiquetas;
    if pedido is null then raise exception 'O pedido original é diferente.' using errcode='22023'; end if;
  end if;
  return pedido;
end;
$$;
revoke all on function jots_interno.reimprimir_etiqueta_matriz(uuid,integer,uuid,text) from public,anon;
grant execute on function jots_interno.reimprimir_etiqueta_matriz(uuid,integer,uuid,text) to authenticated;

create function public.reimprimir_etiqueta_matriz(_produto uuid,_etiquetas integer,_chave uuid,_codigo text)
returns bigint language sql security invoker set search_path = '' as $$
  select jots_interno.reimprimir_etiqueta_matriz(_produto,_etiquetas,_chave,_codigo)
$$;
revoke all on function public.reimprimir_etiqueta_matriz(uuid,integer,uuid,text) from public,anon;
grant execute on function public.reimprimir_etiqueta_matriz(uuid,integer,uuid,text) to authenticated;

-- Aviso privado sem dados de produto. Só a consulta autenticada e a reserva permitem imprimir.
create function jots_interno.pode_ouvir_etiquetas()
returns boolean language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(),'admin'),false) or not coalesce(public.pode('produtos','create'),false) then return false; end if;
  perform public.assert_filial_access('1');
  return true;
exception when insufficient_privilege then return false;
end;
$$;
revoke all on function jots_interno.pode_ouvir_etiquetas() from public,anon;
grant execute on function jots_interno.pode_ouvir_etiquetas() to authenticated;
create policy jots_avisar_fila_matriz on realtime.messages for select to authenticated
  using (extension='broadcast' and (select realtime.topic())='jots-fila-matriz' and (select jots_interno.pode_ouvir_etiquetas()));

create function jots_interno.avisar_fila_matriz()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb,'novo','jots-fila-matriz',true);
  return new;
exception when others then
  -- A consulta periódica continua disponível se o aviso falhar.
  raise warning 'Aviso da fila indisponível (%)', sqlstate;
  return new;
end;
$$;
revoke all on function jots_interno.avisar_fila_matriz() from public,anon,authenticated;
create trigger jots_novo_pedido after insert on jots_interno.fila_etiquetas
for each row execute function jots_interno.avisar_fila_matriz();

-- Apenas a estação automática usa esta função.
-- Não avance sobre um pedido ocupado. A primeira reserva vence a disputa entre PCs.
create function jots_interno.proxima_etiqueta_matriz(_ignorar bigint[],_reserva uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pedido record;
begin
  if auth.uid() is null or jots_interno.pode_ouvir_etiquetas() is not true then
    raise exception 'Sem acesso à fila da matriz.' using errcode='42501';
  end if;
  if _reserva is null then raise exception 'Reserva inválida.' using errcode='22023'; end if;

  select f.id,f.quantidade,f.validade,coalesce(nullif(p.referencia,''),p.model) as modelo,
    p.classificacao as cor,p.barcode
    into pedido from jots_interno.fila_etiquetas f
    join public.produtos p on p.id=f.produto_id
    where f.confirmado_em is null and p.filial_id='1'
      and not (f.id=any(coalesce(_ignorar,'{}'::bigint[])))
    order by f.id limit 1 for update of f;
  if not found then return '[]'::jsonb; end if;
  if pedido.validade>now() then
    raise exception 'Pedido em outra estação.' using errcode='55P03';
  end if;

  update jots_interno.fila_etiquetas set reserva=_reserva,validade=now()+interval '10 minutes'
    where id=pedido.id;
  return jsonb_build_array(jsonb_build_object('id',pedido.id,'quantidade',pedido.quantidade,
    'modelo',pedido.modelo,'cor',pedido.cor,'barcode',pedido.barcode,'ocupada',false));
end;
$$;
revoke all on function jots_interno.proxima_etiqueta_matriz(bigint[],uuid) from public,anon;
grant execute on function jots_interno.proxima_etiqueta_matriz(bigint[],uuid) to authenticated;

create function public.proxima_etiqueta_matriz(_ignorar bigint[],_reserva uuid)
returns jsonb language sql security invoker set search_path = '' as $$
  select jots_interno.proxima_etiqueta_matriz(_ignorar,_reserva)
$$;
revoke all on function public.proxima_etiqueta_matriz(bigint[],uuid) from public,anon;
grant execute on function public.proxima_etiqueta_matriz(bigint[],uuid) to authenticated;


-- Apenas o administrador da matriz pode corrigir pendências. Não regravar a ficha inteira.
create function jots_interno.pendencias_matriz(_ids uuid[],_linha text,_custo numeric)
returns void language plpgsql security definer set search_path='' as $$
declare alteradas integer;
begin
  if auth.uid() is null or not coalesce(public.has_role(auth.uid(),'admin'),false) then
    raise exception 'Somente administrador' using errcode='42501';
  end if;
  perform public.assert_filial_access('1');
  if coalesce(cardinality(_ids),0)=0 or coalesce(_linha,'') not in ('Basic','Premium','Gold','Promocional') then
    raise exception 'Dados inválidos';
  end if;
  if _custo is null and cardinality(_ids)=1 then
    update public.produtos set linha_venda=_linha where filial_id='1' and id=_ids[1] and not is_acessorio
      and status='active' and coalesce(linha_venda,'')='';
  elsif _custo>0 and _custo<=9999999.99 and round(_custo,2)=_custo then
    update public.produtos set custo=_custo where filial_id='1' and id=any(_ids) and not is_acessorio
      and status='active' and linha_venda=_linha and coalesce(custo,0)=0;
  else raise exception 'Confira o custo informado.';
  end if;
  get diagnostics alteradas=row_count;
  if alteradas<>cardinality(_ids) then raise exception 'As fichas mudaram. Confira a seleção.'; end if;
end;
$$;
create function public.jots_linha_matriz(_produto uuid,_linha text)
returns void language sql security invoker set search_path='' as $$
  select jots_interno.pendencias_matriz(array[_produto],_linha,null)
$$;
create function public.jots_custos_matriz(_ids uuid[],_linha text,_custo numeric)
returns void language sql security invoker set search_path='' strict as $$
  select jots_interno.pendencias_matriz(_ids,_linha,_custo)
$$;
revoke all on function jots_interno.pendencias_matriz(uuid[],text,numeric),public.jots_linha_matriz(uuid,text),public.jots_custos_matriz(uuid[],text,numeric) from public,anon;
grant execute on function jots_interno.pendencias_matriz(uuid[],text,numeric),public.jots_linha_matriz(uuid,text),public.jots_custos_matriz(uuid[],text,numeric) to authenticated;
commit;
