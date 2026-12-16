// Usado apenas pelo Vite no modo local, sem acesso à loja.
import { subDays } from "date-fns";
import type { DateRange } from "./components/DateRangeFilter";
import { resumir, type Base } from "./relatoriosJ/calculos";

export async function consultar(filial: string, range: DateRange, signal: AbortSignal) {
  signal.throwIfAborted();
  const agora = new Date();
  const modelos = [
    { model: "Demo 01", color: "Preto", category: "Receituário", preco: 38, estoque: 2 },
    { model: "Demo 02", color: "Azul", category: "Solar", preco: 55, estoque: 8 },
    { model: "Estojo demo", color: "Cinza", category: "Acessório", preco: 9, estoque: 15 },
  ];
  const base: Base = { vendas: [], itens: [], produtos: [], saldos: [] };
  modelos.forEach(({ model, color, category, preco, estoque }, i) => {
    const id = "demo-" + i;
    base.produtos.push({ id, model, referencia: model, color, category, classificacao: "",
      is_acessorio: i === 2, cor_acessorio: "", cor_armacao: "", estilo: "", lens_size: 0,
      image_url: "", status: "active" });
    base.saldos.push({ id, produto_id: id, filial_id: "1", quantidade: estoque });
    for (let dia = i; dia < 30; dia += 3 + i) {
      const venda_id = id + "-" + dia;
      const quantity = 1 + dia % 5;
      const total = quantity * preco;
      base.vendas.push({ id: venda_id, total, created_at: subDays(agora, dia).toISOString(),
        filial_id: "1", origin: "stock", status: "concluida", payment_method: i ? "Cartão" : "Pix" });
      base.itens.push({ id: venda_id, venda_id, produto_id: id, quantity, total, status: "active" });
    }
  });
  return resumir(base, filial, range, agora);
}
