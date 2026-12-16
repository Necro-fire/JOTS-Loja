export const FILIAIS_PILOTO = ["1", "2", "3"] as const;
export type FilialPiloto = (typeof FILIAIS_PILOTO)[number];

export function nomeFilialPiloto(filial: string) {
  return filial === "1" ? "Filial 1 · Matriz" : "Filial " + filial;
}

export function habilitarPiloto(chave:string|undefined,admin:boolean,uid:string|undefined,perfil:string|undefined,indisponivel:boolean){
  return chave==="matriz-adm" && !!admin && !!uid && perfil===uid && !indisponivel;
}

// O SQL do piloto de 15/12 aceita apenas a matriz e não recebe _filial.
// A versão de Paulo mantém o contrato multifilial.
export const apenasMatriz = import.meta.env.VITE_JOTS_RPC_MATRIZ === "1";
export function filialRpc(id:string) {
  if (apenasMatriz && id !== "1") throw Error("Selecione a matriz para esta fila.");
  return apenasMatriz ? {} : {_filial:id};
}
