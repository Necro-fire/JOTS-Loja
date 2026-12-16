// Somente em desenvolvimento, sem Supabase configurado. Nenhum login de demonstração em produção.
import type { Json } from "@/integrations/supabase/types";

import { useLayoutEffect } from "react";

const prefixo = "jots.local.equipe27.";
function listar() {
  return Object.keys(localStorage).filter(k => k.startsWith(prefixo))
    .map(k => JSON.parse(localStorage.getItem(k)!)).sort((a,b) => a.seq - b.seq);
}

async function enviar(lote: Json[], desde: number) {
  let seq = listar().at(-1)?.seq ?? 0;
  for (const obj of lote) {
    const {tipo,id,dados} = obj as {tipo: string; id: string; dados: Json};
    const k = prefixo + tipo + "." + id;
    if (!localStorage.getItem(k)) {
      localStorage.setItem(k, JSON.stringify({
        seq: ++seq, titular: "local27", canal: "externo", classe: tipo, chave: id,
        dados, criado: new Date().toISOString(),
      }));
    }
  }
  return listar().filter(r => r.seq > desde).slice(0,180);
}

export default function ExternoLocal({gestao, voltar}: {gestao: boolean; voltar: () => void}) {
  const local = import.meta.env.DEV && !import.meta.env.VITE_SUPABASE_URL?.trim()
    && !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

  useLayoutEffect(() => {
    if (!local) return;
    window.jotsTreinoLocal = true;
    const vendedor = {
      id: "local27", nome: "Vendedor 1 · Treino", sair: async () => voltar(), enviar,
      sincronizarAntesDeSair: undefined as undefined | (() => void),
    };
    if (gestao) {
      window.jotsGestaoExterna = async () => ({
        equipe: [{id:"local27", nome:"Vendedor 1"}], eventos: listar(),
      });
    } else {
      window.jotsExterno = vendedor;
    }
    return () => {
      // A troca pode ocorrer antes do temporizador de sincronização da Mala.
      vendedor.sincronizarAntesDeSair?.();
      delete window.jotsExterno;
      delete window.jotsGestaoExterna;
      delete window.jotsTreinoLocal;
    };
  }, [gestao, voltar, local]);
  if (!local) return null;
  return <iframe title={gestao ? "Gestão de vendedores" : "Mala"}
    allow={gestao ? undefined : "camera; geolocation; clipboard-write"}
    src={gestao ? "/vendedor-externo/gestao.html" : "/vendedor-externo/index.html"}
    className="block flex-1 min-w-0 w-full h-full border-0"/>;
}
