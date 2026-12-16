import {lazy,Suspense,useState} from "react";
import {MemoryRouter} from "react-router-dom";
import {QueryClientProvider} from "@tanstack/react-query";
import {Toaster,toast} from "sonner";
import {subDays} from "date-fns";
import {ScanBarcode,Glasses,ChartColumn,BriefcaseBusiness,Users} from "lucide-react";
import {consultas,useProducts} from "./dadosLocais";
import {svgEtiqueta} from "./lib/etiquetaJ";
import {TooltipProvider} from "./components/ui/tooltip";
const Produtos=lazy(()=>import("./pages/Produtos"));
const PDV=lazy(()=>import("./pages/PDV"));

const Painel=lazy(()=>import("./relatoriosJ/Painel"));
export default function Local(){
  const [aba,mudar]=useState("produtos");
  const [periodo]=useState(()=>({from:subDays(new Date(),29),to:new Date()}));
  const pdv=aba==="pdv", relatorios=aba==="relatorios";
  const {data}=useProducts();
  const [id,selecionar]=useState("");
  const atual=data.find(p=>p.id===id)??data[0];
  let svg="";
  try{svg=svgEtiqueta({modelo:atual.model,cor:atual.classificacao,barcode:atual.barcode,quantidade:1})}
  catch{svg=svgEtiqueta({modelo:"JOTS",barcode:atual.barcode,quantidade:1})}
  const imagem="data:image/svg+xml;charset=utf-8,"+encodeURIComponent(svg.replace("<svg ","<svg width='1520' height='192' "));
  async function baixar(){
    try{
      const img=new Image();
      img.src=imagem;
      await img.decode();
      const c=document.createElement("canvas");
      c.width=1520;c.height=192;
      const ctx=c.getContext("2d")!;
      ctx.fillStyle="#fff";
      ctx.fillRect(0,0,c.width,c.height);
      ctx.drawImage(img,0,0);
      const a=document.createElement("a");
      a.download="Etiqueta-"+atual.barcode+".png";
      a.href=c.toDataURL();
      a.click();
    }catch{toast.error("Erro ao gerar a etiqueta de teste.")}
  }
  const botao="inline-flex gap-2 items-center px-3 py-2 rounded-lg text-sm font-medium aria-pressed:bg-primary aria-pressed:text-primary-foreground hover:bg-muted";
  return <MemoryRouter><QueryClientProvider client={consultas}><TooltipProvider>
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="border-b bg-card">
        <nav className="flex flex-wrap gap-2 items-center px-4 py-3">
          <img alt="JOTS" src="/jots-logo.png" className="w-16 h-9 object-contain mr-3"/>
          <button className={botao} aria-pressed={aba==="produtos"} onClick={()=>mudar("produtos")}><Glasses size={17}/>Produtos</button>
          <button className={botao} aria-pressed={pdv} onClick={()=>mudar("pdv")}><ScanBarcode size={17}/>PDV · Bipagem</button>
          <button className={botao} aria-pressed={relatorios} onClick={()=>mudar("relatorios")}><ChartColumn size={17}/>Relatórios</button>
          <a className={botao} href="/teste-externo" target="_blank" rel="noopener"><BriefcaseBusiness size={17}/>Wally · Vendedor externo</a>
          <a className={botao} href="/teste-gestao" target="_blank" rel="noopener"><Users size={17}/>Gestão de vendedores</a>
          <span className="ml-auto text-xs text-emerald-300">Teste local · Estoque temporário</span>
        </nav>
        {relatorios?<p className="px-4 pb-3 text-sm text-muted-foreground">Últimos 30 dias · Vendas e estoque fictícios, independentes do PDV e do Wally.</p>:<div className="px-4 pb-3 text-sm text-muted-foreground">
          {pdv?<>Bipe ou digite <b className="text-foreground select-all">{atual.barcode}</b> em Buscar armação. Para ler uma foto, clique na câmera. Caixa fechado para teste.</>:
          <>Teste <b className="text-foreground">Cadastrar por foto</b> com um modelo novo. BR7760 C4 já está cadastrado. Ao recarregar, os dados de teste são apagados.</>}
          <details className="mt-2"><summary className="cursor-pointer text-primary">Ver e baixar etiqueta de teste</summary>
            <select className="border bg-card rounded-lg p-2 mt-2" aria-label="Produto para etiqueta" value={atual.id} onChange={e=>selecionar(e.target.value)}>
              {data.map(p=><option key={p.id} value={p.id}>{p.model} {p.classificacao} · {p.barcode}</option>)}
            </select>
            <img className="bg-white w-full max-w-xl my-2" src={imagem} alt={"Etiqueta "+atual.barcode}/>
            <button className={botao+" bg-muted text-foreground"} onClick={baixar}>Baixar etiqueta em PNG</button>
          </details>
        </div>}
      </header>
      <Suspense fallback={<p className="p-4">Abrindo…</p>}>{relatorios?<main className="max-w-6xl mx-auto p-4"><Painel filial="1" range={periodo} exportar/></main>:pdv?<PDV/>:<Produtos/>}</Suspense>
      <Toaster theme="dark" richColors/>
    </div>
  </TooltipProvider></QueryClientProvider></MemoryRouter>;
}
