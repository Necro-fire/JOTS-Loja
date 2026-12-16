import { createRoot } from "react-dom/client";
import "./index.css";

const root = createRoot(document.getElementById("root")!);
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const chave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
async function iniciar() {
  if (import.meta.env.DEV && !url && !chave) {
    if (["/teste-externo","/teste-gestao"].includes(location.pathname)) {
      const {default: ExternoLocal}=await import("./ExternoLocal");
      root.render(<ExternoLocal />);
      return;
    }
    sessionStorage.removeItem("jots:teste-local:pdv");
    document.documentElement.classList.add("dark");
    try { localStorage.setItem("jots-painel-1","1"); } catch { /* opcional */ }
    const { default: Local } = await import("./Local");
    root.render(<Local />);
    return;
  }
  if (!url || !chave) throw Error("Configure as duas variáveis públicas do Supabase em .env.local e reinicie o Vite.");
  const { default: App } = await import("./App");
  root.render(<App />);
}
iniciar().catch(erro => {
  console.error(erro);
  root.render(<main className="max-w-xl mx-auto p-8"><h1>JOTS · Configuração</h1>
    <p>Confira a URL e a chave pública em .env.local. Consulte o README e reinicie o servidor.</p></main>);
});
