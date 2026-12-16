import React from "react"
import {brl,formas,calcularEntrada,reais,centavos} from "./entrada.mjs"
import "./entrada.css"
export default function Entrada({base,cfg={},set,liberado=false,consultando=false}){
 const {sugerida,min,valor,saldo,erro}=calcularEntrada(base,cfg,liberado)
 const atualizar=patch=>set({...cfg,...patch})
 const primeiro=centavos(cfg.primeira)
 const opcoes=(k)=> <div className="jt-row">{Object.entries(formas).map(([m,t])=>
 <button type="button" key={m} disabled={k==="outra"&&m===cfg.meio} aria-pressed={cfg[k]===m} onClick={()=>atualizar({[k]:m,...(k==="meio"&&m===cfg.outra?{outra:""}:{})})}>{t}</button>)}</div>
 return <section className="jt-entry" aria-label="Entrada do boleto">
 <div className="jt-amount"><b>Entrada de hoje</b><strong>{valor===null?"—":brl(valor)}</strong></div>
 <div className="jt-row">
 <button type="button" aria-pressed={cfg.valor===undefined} onClick={()=>atualizar({valor:undefined,primeira:""})}>50% · Sugerida</button>
 <button type="button" aria-pressed={cfg.valor!==undefined} onClick={()=>atualizar({valor:cfg.valor??reais(sugerida)})}>Alterar valor</button>
 </div>
 <p>{consultando?"Conferindo histórico…":liberado?"Cliente em dia. Mínimo de 35% ("+brl(min)+").":"Mínimo de 50% ("+brl(min)+"). A redução exige histórico de pagamentos em dia confirmado pela loja."}</p>
 {cfg.valor!==undefined&&<>
 <label>Entrada em reais<input value={cfg.valor} inputMode="decimal" onFocus={e=>e.target.select()} onChange={e=>atualizar({valor:e.target.value})}/></label>
 {liberado&&<button type="button" className="jt-link" onClick={()=>atualizar({valor:reais(min),primeira:""})}>Usar o mínimo de 35% · {brl(min)}</button>}
 </>}
 <b>Como recebeu a entrada?</b>{opcoes("meio")}
 {cfg.meio&&<button type="button" className="jt-link" onClick={()=>atualizar({dividir:!cfg.dividir,outra:"",primeira:""})}>{cfg.dividir?"Usar uma forma só":"+ Dividir a entrada"}</button>}
 {cfg.dividir&&<>
 <label>Valor em {formas[cfg.meio]} (R$)<input inputMode="decimal" placeholder="0,00" value={cfg.primeira??""} onChange={e=>atualizar({primeira:e.target.value})}/></label>
 <b>Restante da entrada · {primeiro&&primeiro<valor?brl(valor-primeiro):"—"}</b>{opcoes("outra")}
 </>}
 {erro&&(cfg.meio||valor===null||valor<min||saldo<=0)&&<div role="alert" className="jt-error">{erro}</div>}
 <div className="jt-amount jt-last">Saldo para boleto <strong>{valor!==null&&valor>=min&&saldo>0?brl(saldo):"—"}</strong></div>
 </section>
}
