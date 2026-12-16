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
