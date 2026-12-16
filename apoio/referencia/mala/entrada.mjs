export const formas = {pix:"Pix",dinheiro:"Dinheiro",debito:"Débito"};
export const brl = c => (c/100).toLocaleString("pt-BR",{style:"currency",currency:"BRL"});
export const minimo = (c,p) => Math.ceil(c*p/100);
export const reais = c => (c/100).toFixed(2).replace(".",",");
export function centavos(v) {
 const t=String(v??"").trim();
 if(!/^\d{1,10}([,.]\d{1,2})?$/.test(t)) return null;
 const [a,b=""]=t.split(/[,.]/);
 return Number(a)*100+Number(b.padEnd(2,"0"))
}
export function calcularEntrada(base, config={}, liberado=false) {
 const min=minimo(base,liberado?35:50), sugerida=minimo(base,50)
 const valor=config.valor===undefined ? sugerida:centavos(config.valor);
 const saldo=base-(valor??0)
 const partes=[]
 let erro=""
 if(valor===null)erro="Digite o valor da entrada em reais."
 else if(valor<min)erro="Entrada mínima de "+brl(min)+"."
 else if(saldo<=0)erro="Para pagar tudo agora, escolha uma forma à vista."
 else if(!Object.hasOwn(formas,config.meio))erro="Escolha como recebeu a entrada."
 else if(config.dividir){
  const v=centavos(config.primeira)
  if(!v||v>=valor)erro="Confira o primeiro valor da entrada."
  else if(!Object.hasOwn(formas,config.outra)||config.meio===config.outra)erro="Escolha a segunda forma de pagamento."
  else partes.push({meio:config.meio,valor:v},{meio:config.outra,valor:valor-v})
 }else partes.push({meio:config.meio,valor})
 return {valor,min,sugerida,saldo,partes,erro}
}
export function validarEntrada(base,entrada,liberado){
 if(!Array.isArray(entrada)||!entrada.length||entrada.length>3||new Set(entrada.map(p=>p.meio)).size!==entrada.length||entrada.some(p=>!Object.hasOwn(formas,p.meio)||!Number.isSafeInteger(p.valor)||p.valor<=0))throw Error("Confira a forma da entrada.")
 const pago=entrada.reduce((v,p)=>v+p.valor,0)
 if(pago<minimo(base,liberado?35:50)||pago>=base)throw Error("Confira o valor da entrada.")
 return pago
}

function dataISO(s){
 if(typeof s!=="string" || !/^\d{4}-\d{2}-\d{2}$/.test(s))return false
 const d=new Date(s+"T00:00:00Z")
 return Number.isFinite(+d)&&d.toISOString().slice(0,10)===s
}
// Histórico anterior completo. Somente para simulação enquanto a baixa não existe.
export function emDia(hist){
 return Array.isArray(hist)&&hist.length>0&&hist.every(b=>b?.status==="pago"&&dataISO(b.pago)&&dataISO(b.vence)&&b.pago<=b.vence)
}
