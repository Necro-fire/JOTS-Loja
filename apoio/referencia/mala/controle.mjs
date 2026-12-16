import { brl, formas } from "./entrada.mjs";
const dia = 86400000;
export const hoje = () =>
  new Date(Date.now() - 3 * 3600000).toISOString().slice(0, 10);
export const somar = (d, n) =>
  new Date(Date.parse(d + "T12:00Z") + n * dia).toISOString().slice(0, 10);
export const data = (d) => d?.split("-").reverse().join("/") || "—";
export const label = {
  revisar: "Conferir",
  emitir: "A emitir",
  atraso: "Em atraso",
  hoje: "Vencem hoje",
  amanha: "Amanhã",
  depois: "Próximos",
  pago: "Pagos",
};
export function grupo(t, h = hoje()) {
  if (t.revisar) return "revisar";
  if (t.pago) return "pago";
  if (!t.gerado) return "emitir";
  return t.vence < h
    ? "atraso"
    : t.vence === h
      ? "hoje"
      : t.vence === somar(h, 1)
        ? "amanha"
        : "depois";
}
export const recebido = (t) =>
  (t.entrada || [])
    .map((e) => (formas[e.meio] || e.meio) + " " + brl(e.valor))
    .join(" + ") || "Sem entrada registrada";
export const nome = (t) => t.cadastro?.nome || t.nome;
export const endereco = (c) =>
  [c?.endereco, c?.cidade, c?.estado].filter(Boolean).join(" · ");
export const ref = (t) =>
  t.venda.slice(0, 8).toUpperCase() + " · " + t.numero + "/" + t.parcelas;
export const ativo = (t) => !t.cancelado || t.revisar;
export const prioridade = (t) =>
  ["atraso", "hoje", "amanha", "emitir", "revisar"].includes(grupo(t));
export const resumo = (t) =>
  [
    nome(t),
    t.cadastro?.doc,
    endereco(t.cadastro),
    t.cadastro?.fone,
    t.cadastro?.email,
    "Venda " + ref(t),
    "Vencimento " + data(t.vence),
    "Valor do boleto " + brl(t.valor),
  ]
    .filter(Boolean)
    .join("\n");
export function lembrete(t) {
  const inicio = "Olá! Aqui é da JOTS. ";
  return (
    inicio +
    "O boleto de " +
    brl(t.valor) +
    (t.vence < hoje() ? " venceu em " : " vence em ") +
    data(t.vence) +
    ". Se já pagou, pode nos enviar o comprovante para conferência? Obrigado!"
  );
}
export function csv(rows) {
  const titulo = [
    "Canal",
    "Filial",
    "Vendedor",
    "Venda",
    "Dia da venda",
    "Cliente",
    "Documento",
    "Telefone",
    "Endereço",
    "E-mail",
    "Total venda (não somar)",
    "Entrada da venda (não somar)",
    "Parcela",
    "Vencimento",
    "Valor desta parcela",
    "Situação",
    "Referência do banco",
    "Pago em",
    "Pontualidade",
    "Última conferência",
    "Código do título",
  ];
  const cell = (v) => {
    let s = String(v ?? "");
    if (/^[\s]*[=+@-]/.test(s) || /^\d{10,}$/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  const linhas = rows.map((t) => [
    t.canal,
    t.filial,
    t.vendedor,
    t.venda,
    data(t.dia),
    nome(t),
    t.cadastro?.doc,
    t.cadastro?.fone,
    endereco(t.cadastro),
    t.cadastro?.email,
    (t.total / 100).toFixed(2).replace(".", ","),
    recebido(t),
    t.numero + "/" + t.parcelas,
    data(t.vence),
    (t.valor / 100).toFixed(2).replace(".", ","),
    label[grupo(t)],
    t.ref,
    data(t.pago),
    t.pago ? (t.pago <= t.vence ? "Em dia" : "Com atraso") : "",
    data(t.conferido),
    t.id,
  ]);
  return (
    "\uFEFF" +
    [titulo, ...linhas].map((l) => l.map(cell).join(";")).join("\r\n")
  );
}
