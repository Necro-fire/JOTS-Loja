import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@/test/dom";
import Relatorios from "@/pages/Relatorios";
const mock = vi.hoisted(() => ({ admin: true, exportar: true, from: vi.fn(), planilha: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    isAdmin: mock.admin,
    hasPermission: (_: string, a: string) => a !== "export" || mock.exportar,
  }),
}));
vi.mock("@/contexts/FilialContext", () => ({
  useFilial: () => ({ filialLabel: "Filial 2", selectedFilial: "2" }),
}));
vi.mock("@/components/FilialSelector", () => ({ FilialSelector: () => null }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mock.from } }));
vi.mock("@/lib/excelExport", () => ({ exportToExcel: mock.planilha }));
const log: string[] = [];
beforeEach(() => {
  vi.stubEnv("VITE_JOTS_RELATORIOS", "adm");
  mock.admin = true;
  mock.exportar = true;
  log.length = 0;
  const dados: Record<string, unknown[]> = {
    vendas: [
      {
        id: "v",
        created_at: new Date().toISOString(),
        filial_id: "2",
        origin: "stock",
        status: "concluida",
        total: 90,
        payment_method: "Pix",
      },
    ],
    venda_items: [{ id: "i", produto_id: "p", venda_id: "v", total: 90, quantity: 3, status: "active" }],
    produtos: [{ id: "p", referencia: "YZ", category: "Solar", color: "Rosa" }],
    estoque: [{ id: "e", filial_id: "2", produto_id: "p", quantidade: 0 }],
  };
  mock.from.mockImplementation((t: string) => {
    let campos = "";
    return new Proxy(
      {},
      {
        get: (_, prop) =>
          function (this: unknown, ...args: unknown[]) {
            log.push([t, prop, ...args].join(" "));
            if (prop === "select") campos = String(args[0]);
            if (prop === "abortSignal") {
              if (campos.includes("linha_venda"))
                return Promise.resolve({
                  error: { code: "42703", message: "produtos.linha_venda does not exist" },
                });
              return Promise.resolve({ data: dados[t], count: dados[t].length, error: null });
            }
            return this;
          },
      },
    );
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});
it("com a chave desligada mantém o relatório anterior", () => {
  vi.stubEnv("VITE_JOTS_RELATORIOS", "");
  render(<Relatorios />);
  expect(screen.getByText("Todas as Vendas")).toBeTruthy();
  expect(mock.from).not.toHaveBeenCalled();
});
it("outro perfil preserva o fluxo original sem novas consultas", () => {
  mock.admin = false;
  render(<Relatorios />);
  expect(screen.queryByText("Total vendido")).toBeNull();
  expect(mock.from).not.toHaveBeenCalled();
});
it("usa a filial, tenta campos opcionais e exporta sugestões sem custos", async () => {
  render(<Relatorios />);
  await screen.findByText("Total vendido");
  expect(log).toContain("vendas eq filial_id 2");
  expect(log).toContain("venda_items eq vendas.filial_id 2");
  expect(log).toContain("estoque eq filial_id 2");
  expect(log.filter((x) => x.startsWith("produtos select"))).toHaveLength(2);
  expect(log.join(" ")).not.toMatch(/custo|client_name|update|insert|delete/);
  fireEvent.click(screen.getByText("Ver lista"));
  expect(screen.getByText("Saída em um único pedido")).toBeTruthy();
  fireEvent.click(screen.getByText("Baixar lista em Excel"));
  expect(mock.planilha.mock.calls[0][0][0]).toMatchObject({ Modelo: "YZ", Repor: 2, Saldo: 0 });
});
it("mantém os sete relatórios e respeita exportação desligada", async () => {
  mock.exportar = false;
  render(<Relatorios />);
  await screen.findByText("Total vendido");
  expect(screen.queryByText("Excel")).toBeNull();
  fireEvent.click(screen.getByText("Ver relatórios completos e exportações"));
  expect(document.querySelectorAll("h3")).toHaveLength(7);
});
it("se a consulta falhar mantém saídas antigas disponíveis sem mostrar zero", async () => {
  mock.from.mockImplementation(() => {
    throw Error("sem conexão");
  });
  render(<Relatorios />);
  await screen.findByText("Tentar de novo");
  expect(screen.queryByText("Total vendido")).toBeNull();
  fireEvent.click(screen.getByText("Ver relatórios completos e exportações"));
  expect(screen.getByText("Todas as Vendas")).toBeTruthy();
});
