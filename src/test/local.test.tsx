import {fireEvent,render,screen,cleanup,waitFor} from "@testing-library/react";
import {beforeEach,afterEach,it,expect,vi} from "vitest";
import Local from "../Local";
import {loadPdvSession} from "../lib/pdvSession";

vi.mock("@/integrations/supabase/client",()=>import("../dadosLocais"));
vi.mock("@/contexts/AuthContext",()=>import("../dadosLocais"));
vi.mock("@/contexts/FilialContext",()=>import("../dadosLocais"));
vi.mock("@/hooks/useSupabaseData",()=>import("../dadosLocais"));
vi.mock("@/hooks/useCaixa",()=>import("../dadosLocais"));
vi.mock("@/hooks/useDescontosAtacado",()=>import("../dadosLocais"));
vi.mock("@/hooks/useConsignados",()=>import("../dadosLocais"));
beforeEach(()=>{
  history.replaceState(null, "", "/");
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");
  vi.stubEnv("VITE_JOTS_PILOTO","matriz-adm");
  vi.stubGlobal("scrollTo",vi.fn());
  vi.stubGlobal("ResizeObserver",class {observe(){} unobserve(){} disconnect(){}});
  vi.stubGlobal("IntersectionObserver",class {observe(){} unobserve(){} disconnect(){}});
  localStorage.setItem("jots-painel-1","1");
  sessionStorage.clear();
});
afterEach(()=>{cleanup();vi.unstubAllEnvs();vi.unstubAllGlobals();sessionStorage.clear()});

it("abre o cadastro real em Produtos e reconhece BR7760 C4",async()=>{
  render(<Local/>);
  fireEvent.click(await screen.findByRole("button",{name:"Cadastrar por foto"},{timeout:7500}));
  fireEvent.change(screen.getByLabelText("Modelo"),{target:{value:"BR7760"}});
  fireEvent.change(screen.getByLabelText("Código C"),{target:{value:"C4"}});
  expect(await screen.findByText("Abrir ficha para ajustar a quantidade")).toBeInTheDocument();
},12000);

it("abre o PDV, aceita duas leituras do código e respeita o saldo",async()=>{
  render(<Local/>);
  fireEvent.click(screen.getByText("PDV · Bipagem"));
  const campo=await screen.findByLabelText("Buscar armação",{},{timeout:7500});
  expect(screen.getByLabelText("Ler com câmera")).toBeEnabled();
  for(let i=1;i<=3;i++){
    fireEvent.change(campo,{target:{value:"100000004"}});
    await waitFor(()=>expect(loadPdvSession()?.productIds).toHaveLength(Math.min(i,2)));
    expect(campo).toHaveValue("");
  }
},12000);

it("alterna Mala e Gestão no menu principal e mantém os lançamentos locais", async () => {
  const chave = "jots.local.equipe27.venda.teste-menu";
  try {
    render(<Local/>);
    const navegar = (name:string) => fireEvent.click(screen.getByRole("button", {name}));
    expect(screen.getByRole("navigation", {name:"Menu principal"}).querySelector("a")).toBeNull();
    navegar("Mala");
    expect(screen.getByTitle("Mala")).toHaveAttribute("src","/vendedor-externo/index.html");
    await window.jotsExterno!.enviar([{tipo:"venda", id:"teste-menu", dados:{total:27900}}],0);
    navegar("Gestão de vendedores");
    expect(screen.getByTitle("Gestão de vendedores")).toHaveAttribute("src","/vendedor-externo/gestao.html");
    expect(window.jotsExterno).toBeUndefined();
    expect(await window.jotsGestaoExterna!("2026-12-01")).toMatchObject({
      eventos: [expect.objectContaining({chave:"teste-menu", dados:{total:27900}})]
    });
    navegar("Produtos");
    expect(window.jotsGestaoExterna).toBeUndefined();
    expect(window.jotsTreinoLocal).toBeUndefined();
    expect(screen.getByRole("button",{name:"Produtos", pressed:true})).toBeVisible();
  } finally {
    localStorage.removeItem(chave);
  }
});

it.each([["/teste-externo","Mala"],["/teste-gestao","Gestão de vendedores"]])(
  "abre o link anterior %s com o menu principal", (url,nome) => {
    history.replaceState(null,"",url);
    render(<Local/>);
    expect(screen.getByRole("button",{name:nome,pressed:true})).toBeVisible();
    expect(screen.getByTitle(nome)).toBeInTheDocument();
  }
);
