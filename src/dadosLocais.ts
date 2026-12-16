// Adaptadores em memória das duas telas de desenvolvimento. Nenhum cliente de rede.
import {useSyncExternalStore} from "react";
import type {DbProduct} from "./hooks/useSupabaseData";
import {venda} from "./lib/precosJ";
import type {EtiquetaJ} from "./lib/etiquetaJ";
import {QueryClient} from "@tanstack/react-query";

export const consultas=new QueryClient();
let seq=100000003;
let ticket=0;
const fila:(EtiquetaJ & {id:number;ocupada:boolean})[]=[];
const fotos=new Map<string,string>();
const ouvintes=new Set<()=>void>();
function observar(fn:()=>void){ouvintes.add(fn);return ()=>{ouvintes.delete(fn)}}
function atualizar(){ouvintes.forEach(fn=>fn())}
function novo(d:Partial<DbProduct>, stock:number):DbProduct{
  const barcode=String(++seq);
  return {model:"BR7760",referencia:"BR7760",classificacao:"C4",category:"Receituário",color:"Preto",
    cor_armacao:"Preto",material_aro:"Acetato",material:"Acetato",lens_size:52,temple_size:140,bridge_size:18,
    altura_lente:0,description:"",wholesale_min_qty:5,min_stock:0,status:"active",image_url:"",
    categoria_idade:"Adulto",genero:"Unissex",estilo:"Redondo",material_haste:"",tipo_lente:"",
    is_acessorio:false,subcategoria_acessorio:"",tipo_produto_id:null,hash_produto:"",custo:20,
    linha_venda:"Basic",ncm:"90031100",...venda(d.linha_venda||"Basic"),...d,
    id:"local-"+barcode,code:barcode,barcode,filial_id:"1",stock,created_at:new Date().toISOString()};
}
let produtos=[novo({},2),novo({classificacao:"C2",cor_armacao:"Azul",color:"Azul"},4)];
const lista=()=>produtos;
const refetch=async()=>({data:produtos});
export function useProducts(){return {data:useSyncExternalStore(observar,lista),loading:false,refetch,filialDaEtiqueta:()=>"1"}}
const filial={selectedFilial:"1",filiais:[{id:"1",name:"Matriz"}],isFilialRestricted:true,setSelectedFilial:()=>{}};
const pessoa={id:"teste-local",name:"Teste local"};
const perfil={user:pessoa,profile:pessoa,isAdmin:true,loading:false,loadError:false,
  hasPermission:(mod:string,acao:string)=>mod==="produtos"?["view","create","edit","view_cost","export_image"].includes(acao):mod==="pdv"&&acao==="sell"};
export const useFilial=()=>filial;
export const useAuth=()=>perfil;
const vazio={data:[],loading:false};
export const useDescontosAtacado=()=>vazio;
export const useClients=()=>vazio;
export const useCaixaAberto=()=>({caixa:null,loading:false});
async function indisponivel(){throw Error("Disponível somente em homologação.")}
export const createVenda=indisponivel,createConsignado=indisponivel;
const ok=(data:unknown)=>({data,error:null});
const falha=(message:string,code="0A000")=>({error:{message,code},data:null});
const storage={
  async upload(path:string,file:Blob){fotos.set(path,URL.createObjectURL(file));return ok({path})},
  getPublicUrl(path:string){return ok({publicUrl:fotos.get(path)})},
  async remove(paths:string[]){for(const k of paths){URL.revokeObjectURL(fotos.get(k)||"");fotos.delete(k)}return ok([])}
};
function from(tabela:string) {
  let itens=tabela==="produtos"?produtos:[];
  return {
    select(){return this},order(){return this},
    eq(k:keyof DbProduct,v:unknown){itens=itens.filter(p=>p[k]===v);return this},
    neq(k:keyof DbProduct,v:unknown){itens=itens.filter(p=>p[k]!==v);return this},
    ilike(k:keyof DbProduct,v:string){itens=itens.filter(p=>String(p[k]).toUpperCase()===v.toUpperCase());return this},
    limit(n:number){itens=itens.slice(0,n);return this},
    async maybeSingle(){return ok(itens[0]||null)},
    then(fn:(r:unknown)=>void){fn(ok(itens))}
  };
}
function enfileirar(p:DbProduct,q:number){
  fila.push({id:++ticket,ocupada:false,modelo:p.model,cor:p.classificacao,barcode:p.barcode,quantidade:q});
  void consultas.invalidateQueries({queryKey:["etiquetas-matriz"]});
  return ticket;
}
type Pedido={_acao?:string;_dados?:Partial<DbProduct>;_produto_id?:string;_produto?:string;_quantidade:number;
  _etiquetas?:number;_ids?:number[];_custo?:number;_linha?:DbProduct["linha_venda"]};
async function rpc(nome:string,p:Pedido){
  if(nome==="etiquetas_matriz" && !p._dados){
    const ids=p._ids||[];
    if(p._acao==="confirmar"){
      for(let i=fila.length-1;i>=0;i--)if(ids.includes(fila[i].id))fila.splice(i,1);
    }else if(p._acao==="reservar"||p._acao==="liberar"){
      for(const i of fila)if(ids.includes(i.id))i.ocupada=p._acao==="reservar";
    }
    return ok(fila.map(i=>({...i})));
  }
  if(nome==="reimprimir_etiqueta_matriz"){
    const item=produtos.find(x=>x.id===p._produto);
    return item&&p._etiquetas?ok(enfileirar(item,p._etiquetas)):falha("Confira a etiqueta.");
  }
  if((nome==="etiquetas_matriz"||nome==="salvar_produto")&&p._dados){
    const d=p._dados;
    if(!d.is_acessorio&&produtos.some(x=>x.id!==p._produto_id&&x.referencia===d.referencia&&x.classificacao===d.classificacao))
      return falha("Modelo e cor já cadastrados.","23505");
    const anterior=produtos.find(x=>x.id===p._produto_id);
    const item=anterior?{...anterior,...d,id:anterior.id,barcode:anterior.barcode,stock:p._quantidade}:novo(d,p._quantidade);
    produtos=[item,...produtos.filter(x=>x.id!==item.id)];
    if(p._etiquetas)enfileirar(item,p._etiquetas);
    atualizar();
    return ok([item]);
  }
  if(nome==="jots_linha_matriz"||nome==="jots_custos_matriz"){
    produtos=produtos.map(x=>x.id===p._produto||p._ids?.some(id=>String(id)===x.id)?
      {...x,custo:p._custo??x.custo,linha_venda:p._linha??x.linha_venda}:x);
    atualizar();return ok(true);
  }
  return falha("Conexão entre aparelhos disponível apenas em homologação.");
}
export const supabase={storage:{from:()=>storage},from,rpc};
