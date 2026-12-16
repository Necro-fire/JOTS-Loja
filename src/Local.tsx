import {lazy,Suspense,useState,useEffect,useCallback} from "react";
import {MemoryRouter} from "react-router-dom";
import {QueryClientProvider} from "@tanstack/react-query";
import {Toaster,toast} from "sonner";
import {subDays} from "date-fns";
import {ScanBarcode,Glasses,ChartColumn,BriefcaseBusiness,Users} from "lucide-react";
import ExternoLocal from "./ExternoLocal";
import {consultas,useProducts} from "./dadosLocais";
import {svgEtiqueta} from "./lib/etiquetaJ";
import {TooltipProvider} from "./components/ui/tooltip";
const Produtos=lazy(()=>import("./pages/Produtos"));
const PDV=lazy(()=>import("./pages/PDV"));

const Painel=lazy(()=>import("./relatoriosJ/Painel"));

const opcoes = [
  { id: "produtos", nome: "Produtos", curto: "Produtos", Icone: Glasses },
  { id: "pdv", nome: "PDV · Bipagem", curto: "PDV", Icone: ScanBarcode },
  { id: "relatorios", nome: "Relatórios", curto: "Relatórios", Icone: ChartColumn },
  { id: "mala", nome: "Mala", curto: "Mala", Icone: BriefcaseBusiness },
  { id: "gestao", nome: "Gestão de vendedores", curto: "Gestão", Icone: Users },
] as const;
type Aba = typeof opcoes[number]["id"];

function lerAba(): Aba {
  if (location.pathname === "/teste-externo") return "mala";
  if (location.pathname === "/teste-gestao") return "gestao";
  return opcoes.find(item => item.id === location.hash.slice(1))?.id ?? "produtos";
}

export default function Local(){
  const [aba,selecionarAba] = useState(lerAba);
  const mudar = useCallback((proxima: Aba) => {
    if (lerAba() !== proxima) {
      history.pushState(null, "", proxima === "produtos" ? "/" : "/#" + proxima);
    }
    selecionarAba(proxima);
  }, []);
  const voltar = useCallback(() => mudar("produtos"), [mudar]);
  useEffect(() => {
    const navegar = () => selecionarAba(lerAba());
    window.addEventListener("popstate", navegar);
    window.addEventListener("hashchange", navegar);
    return () => {
      window.removeEventListener("popstate", navegar);
      window.removeEventListener("hashchange", navegar);
    };
  }, []);
  const externo = aba === "mala" || aba === "gestao";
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
    <div className={"dark bg-background text-foreground " + (externo ? "flex flex-col h-[100dvh] overflow-hidden" : "min-h-screen")}>
      <header className="border-b bg-card shrink-0">
        <div className="flex flex-wrap items-center justify-between gap-x-4 px-2 py-1 lg:px-4 lg:py-3">
          <img alt="JOTS" src="/jots-logo.png" className="w-12 h-7 lg:w-16 lg:h-9 object-contain"/>
          <nav aria-label="Menu principal" className="order-last lg:order-none grid grid-cols-5 w-full lg:w-auto lg:flex lg:gap-1">
            {opcoes.map(({id, nome, curto, Icone}) => (
              <button key={id} type="button" aria-label={nome} aria-pressed={aba===id}
                className="flex flex-col lg:flex-row justify-center items-center gap-1 lg:gap-2 py-2 lg:px-3 rounded-lg text-[11px] sm:text-sm font-medium text-muted-foreground hover:bg-muted aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                onClick={()=>mudar(id)}>
                <Icone size={18} aria-hidden="true"/>
                <span className="lg:hidden">{curto}</span>
                <span className="hidden lg:inline">{nome}</span>
              </button>
            ))}
          </nav>
          <span className="text-xs text-emerald-300">Teste local · Dados fictícios</span>
        </div>
        {externo?null:relatorios?<p className="px-4 pb-3 text-sm text-muted-foreground">Últimos 30 dias · Vendas e estoque fictícios, independentes do PDV e da Mala.</p>:<div className="px-4 pb-3 text-sm text-muted-foreground">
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
      {externo ? (
        <main className="flex flex-1 min-h-0" aria-label={aba==="mala"?"Mala":"Gestão de vendedores"}>
          <ExternoLocal key={aba} gestao={aba==="gestao"} voltar={voltar}/>
        </main>
      ) : <Suspense fallback={<p className="p-4">Abrindo…</p>}>{relatorios?<main className="p-4 space-y-4"><div><h1 className="text-title font-semibold tracking-tighter">Relatórios</h1><p className="text-ui text-muted-foreground">Vendas e recompra</p></div><Painel filial="1" range={periodo} exportar/></main>:pdv?<PDV/>:<Produtos/>}</Suspense>}
      <Toaster theme="dark" richColors/>
    </div>
  </TooltipProvider></QueryClientProvider></MemoryRouter>;
}
