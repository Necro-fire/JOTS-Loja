// Demonstração Jots. Sem dependências. Treino por exemplos revisados, sem persistência implícita.
export const versao = 'jots-frente-gradientes-v1';
export const classes = ['Redondo','Oval','Quadrado','Retangular','Gatinho'];
const normalizar = s => String(s ?? '').toUpperCase().replace(/[\s-]/g,'');
const recusar = motivo => ({sugestao:null,motivo});
const dim=16*12*6;
function vetorValido(v){
  return Array.isArray(v) && v.length===dim && v.every(x=>Number.isFinite(x) && x>=0 && x<=1)
    && Math.abs(v.reduce((s,x)=>s+x*x,0)-1)<0.002;
}
// Imagem de frente 4:3, reduzida para 128 por 96. Cada célula representa um bloco de 8 por 8.
export function descrever(rgba){
  if(rgba.length!==128*96*4) throw Error('Use 128 × 96 pixels em RGBA.');
  const y=new Float32Array(128*96);
  for(let i=0;i<y.length;i++)y[i]=.299*rgba[4*i]+.587*rgba[4*i+1]+.114*rgba[4*i+2];
  const v=Array(dim).fill(0);
  let bordas=0;
  for(let j=10;j<86;j++)for(let i=2;i<126;i++){
    const p=j*128+i, dx=y[p+1]-y[p-1],dy=y[p+128]-y[p-128];
    const g=Math.hypot(dx,dy);
    if(g<28)continue;
    bordas++;
    const ang=(Math.round(6*Math.atan2(dy,dx)/Math.PI)+6)%6;
    v[6*(Math.floor(j/8)*16+Math.floor(i/8))+ang]+=Math.min(170,g);
  }
  if(bordas<100||bordas>4300)throw Error('Contorno insuficiente ou fundo irregular. Refazer a frente.');
  const norma=Math.sqrt(v.reduce((s,x)=>s+x,0));
  return v.map(x=>Number((Math.sqrt(x)/norma).toFixed(6)));
}
export function daFoto(img){
  const c=document.createElement('canvas'); c.width=128;c.height=96;
  const g=c.getContext('2d');
  g.fillStyle='white';g.fillRect(0,0,128,96);
  const escala=Math.max(128/img.naturalWidth,96/img.naturalHeight);
  const w=img.naturalWidth*escala,h=img.naturalHeight*escala;
  g.drawImage(img,(128-w)/2,(96-h)/2,w,h);
  return descrever(g.getImageData(0,0,128,96).data);
}
export function treinar(amostras){
  if(!Array.isArray(amostras)||amostras.length>500)throw Error('Use até 500 modelos no ensaio.');
  const refs=new Set(), vistos=new Set();
  const exemplos=amostras.map(a=>{
    const ref=normalizar(a.ref);
    if(!/^[A-Z0-9]{2,30}$/.test(ref)||!classes.includes(a.formato)||!vetorValido(a.vetor)||a.revisado!==true)
      throw Error('Confira referência, formato, revisão e vetor.');
    const chave=JSON.stringify(a.vetor);
    if(refs.has(ref)||vistos.has(chave))throw Error('Modelo ou imagem repetida. Mantenha uma frente por referência.');
    refs.add(ref);vistos.add(chave);
    return {ref,formato:a.formato,vetor:a.vetor.slice(),revisado:true};
  });
  return {versao,exemplos};
}
export function sugerir(base,ref,vetor){
  const alvo=normalizar(ref);
  if(!/^[A-Z0-9]{2,30}$/.test(alvo)||base?.versao!==versao||!vetorValido(vetor)) return recusar('Confira a versão, o modelo e o recorte.');
  const lista=base.exemplos.filter(a=>a.ref!==alvo);
  const contagem=classes.map(f=>lista.filter(a=>a.formato===f).length);
  if(contagem.filter(n=>n>=3).length<2)return recusar('Separe pelo menos três referências por formato em dois formatos, além da peça consultada.');
  const ordem=lista.map(a=>({formato:a.formato,sim:a.vetor.reduce((s,x,i)=>s+x*vetor[i],0)})).sort((a,b)=>b.sim-a.sim);
  if(ordem[0].sim>.99999)return recusar('Imagem igual à de outra referência. Revise a base.');
  const tres=ordem.slice(0,3);
  const outra=ordem.find(x=>x.formato!==tres[0].formato);
  if(tres.some(x=>x.formato!==tres[0].formato)||tres[2].sim<.68||!outra||tres[2].sim-outra.sim<.04)
    return recusar('Sem consenso suficiente. Escolha o formato manualmente.');
  return {sugestao:tres[0].formato,motivo:'Três exemplos próximos concordam. Confira visualmente.'};
}
