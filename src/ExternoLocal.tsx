// Somente em desenvolvimento, sem Supabase configurado. Nenhum login de demonstração em produção.
import type { Json } from "@/integrations/supabase/types";

export default function ExternoLocal() {
  if (!import.meta.env.DEV || import.meta.env.VITE_SUPABASE_URL || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) return null;
  const prefixo = "jots.local.equipe27.";
  const listar = () => Object.keys(localStorage).filter(k=>k.startsWith(prefixo))
    .map(k=>JSON.parse(localStorage.getItem(k)!)).sort((a,b)=>a.seq-b.seq);
  const gestao = location.pathname==="/teste-gestao";
  window.jotsTreinoLocal=true;
  if (gestao) {
    window.jotsGestaoExterna=async()=>({equipe:[{id:"local27",nome:"Vendedor 1"}],eventos:listar()});
  } else {
    window.jotsExterno={ id:"local27", nome:"Vendedor 1 · Treino", sair:async()=>location.assign("/"),
      async enviar(lote:Json[],desde:number){
        for(const obj of lote){
          const {tipo,id,dados}=obj as any;
          const k=prefixo+tipo+"."+id;
          if(!localStorage.getItem(k)) {
            const seq=(listar().at(-1)?.seq??0)+1;
            localStorage.setItem(k,JSON.stringify({seq,titular:"local27",canal:"externo",classe:tipo,chave:id,dados,criado:new Date().toISOString()}));
          }
        }
        return listar().filter(r=>r.seq>desde).slice(0,180);
      }};
  }
  return <iframe title={gestao?"Gestão externa":"Vendedor externo"} allow="camera; geolocation; clipboard-write"
    src={gestao?"/vendedor-externo/gestao.html":"/vendedor-externo/index.html"}
    style={{ display: "block", width: "100%", height: "100dvh", border: 0 }}/>;
}
