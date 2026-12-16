import {strict as a} from 'node:assert';
import {treinar,descrever,sugerir} from './formato-local.mjs';
function desenho(tipo,d=0){
 const px=new Uint8ClampedArray(128*96*4).fill(255);
 for(let y=0;y<96;y++)for(let x=0;x<128;x++){
  const dx=Math.abs(x-(x<64?35:93)),dy=Math.abs(y-48);
  const dist=tipo==='Redondo'?Math.hypot(dx,dy):Math.max(dx,dy);
  if(Math.abs(dist-22)<1.5||(dx===d+2&&dy<d+1&&x<64)){let p=4*(128*y+x);px[p]=px[p+1]=px[p+2]=0}
 }
 return descrever(px);
}
const amostras=['Redondo','Quadrado'].flatMap(f=>[0,1,2].map(i=>({ref:f+i,vetor:desenho(f,i),formato:f,revisado:true})));
const base=treinar(amostras);
a.throws(()=>descrever(new Uint8ClampedArray(128*96*4)));
a.throws(()=>treinar([{...amostras[0],revisado:false}]));
a.throws(()=>treinar([...amostras,amostras[0]]));
a.equal(sugerir(base,'NOVO',amostras[0].vetor).sugestao,null);
a.equal(sugerir(base,'Redondo0',desenho('Redondo',3)).sugestao,null);
a.equal(sugerir(base,'NOVO',desenho('Redondo',3)).sugestao,'Redondo');
a.equal(sugerir(base,'NOVO',desenho('Quadrado',3)).sugestao,'Quadrado');
console.log('7 verificações em desenhos sintéticos. A precisão em fotos reais ainda precisa ser medida.');
