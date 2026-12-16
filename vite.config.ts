import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";
import { componentTagger } from "lovable-tagger";

// https://vitejs.dev/config/
export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd());
  // Somente o servidor local sem configuração pode usar dados de demonstração.
  const local = command === "serve" && !isPreview && mode === "development"
    && !env.VITE_SUPABASE_URL?.trim() && !env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  const adaptadores = ["integrations/supabase/client", "contexts/AuthContext", "contexts/FilialContext",
    "hooks/useSupabaseData", "hooks/useCaixa", "hooks/useDescontosAtacado", "hooks/useConsignados"];
  return {
  optimizeDeps: local ? { entries: ["src/Local.tsx"], include: ["react-dom/client", "react/jsx-dev-runtime", "react/jsx-runtime"] } : {entries: ["index.html"]},
  define: local ? {
    "import.meta.env.VITE_JOTS_PILOTO": JSON.stringify("matriz-adm"),
    "import.meta.env.VITE_JOTS_RPC_MATRIZ": JSON.stringify("1"),
  } : {},
  server: {
    host: "127.0.0.1",
    port: 8080,
    hmr: {
      overlay: false,
    },
  },
  plugins: [local && {
    name: "relatorios-locais",
    enforce: "pre",
    resolveId(id, importer) {
      if (id === "./consulta" && importer?.replaceAll("\\", "/").endsWith("/relatoriosJ/Painel.tsx")) {
        return path.resolve(__dirname, "src/relatorioLocal.ts");
      }
    },
  }, react(), mode === "development" && componentTagger()].filter(Boolean),
  resolve: {
    alias: {
      ...(local ? Object.fromEntries(adaptadores.map(nome => ["@/" + nome, path.resolve(__dirname, "src/dadosLocais.ts")])) : {}),
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    rollupOptions: {
      output: {
        // Bibliotecas que mudam pouco ficam em arquivos próprios: o navegador as mantém em cache
        // entre publicações. As telas (e o que só elas usam, como exceljs) são divididas por rota.
        manualChunks(id) {
          // Helper de interop CommonJS: usado por todos; se ficasse em "charts", a entrada puxaria os gráficos.
          if (id.includes("commonjsHelpers")) return "react-vendor";
          if (!id.includes("node_modules")) return undefined;
          // clsx também é usado pelo recharts: sem isto o Rollup o deixaria dentro de "charts".
          if (/node_modules\/(react|react-dom|react-router|react-router-dom|scheduler|clsx|tailwind-merge|class-variance-authority)\//.test(id)) return "react-vendor";
          if (id.includes("node_modules/@supabase/")) return "supabase";
          if (/node_modules\/(recharts|d3-[^/]+|victory-vendor)\//.test(id)) return "charts";
          return undefined;
        },
      },
    },
  },
};
});
