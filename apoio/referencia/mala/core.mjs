import { validarEntrada } from "./entrada.mjs";

import { boleto, vencimentos } from "./prazos.mjs";
export const uuid = () => crypto.randomUUID();
export const sum = (list, f = (x) => x) => list.reduce((a, x) => a + f(x), 0);
export const valid = (b) => b.sales.filter((s) => !s.void);
export function total(items, lines) {
  const qty = sum(Object.values(lines)),
    off = qty >= 5 ? 1000 : 0;
  return {
    qty,
    total: sum(
      Object.entries(lines),
      ([id, n]) => n * (items[id].price - (items[id].price > 1000 ? off : 0)),
    ),
  };
}
export function rows(b) {
  const sold = {};
  for (const s of valid(b))
    for (const [id, n] of Object.entries(s.lines))
      sold[id] = (sold[id] || 0) + n;
  return Object.values(b.items)
    .map((i) => ({
      ...i,
      sold: sold[i.id] || 0,
      left: i.qty - (sold[i.id] || 0),
    }))
    .sort((a, b) => b.sold - a.sold || a.model.localeCompare(b.model));
}
export function merge(panel, queue) {
  return (
    panel?.bags.map((b) => ({
      ...b,
      sales: [
        ...queue
          .filter((s) => s.bag === b.id && !b.sales.some((t) => t.id === s.id))
          .map((s) => ({ ...s, pending: true }))
          .reverse(),
        ...b.sales,
      ],
    })) || []
  );
}
export function matches(items, q) {
  const t = q.trim().toUpperCase();
  const exact = items.filter((i) => i.code === t);
  return exact.length
    ? exact
    : items.filter((i) =>
        [i.model, i.c, i.color, i.code].join(" ").toUpperCase().includes(t),
      );
}
export const equal = (a, b) =>
  !!a &&
  !!b &&
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every(
    (k) => a[k] === b[k],
  );
export const online = () =>
  navigator.onLine &&
  !(__DEMO__ && localStorage[treino ? "treinoAir" : "malaAir"] === "1");
export const treino =
  typeof location !== "undefined" &&
  typeof __DEMO__ !== "undefined" &&
  __DEMO__ &&
  new URLSearchParams(location.search).has("treino");
export const key = treino ? "jots.mala.treino6." : "jots.mala.v1.";
export const read = (k, f) =>
  JSON.parse(localStorage.getItem(key + k) || "null") ?? f;
export function save(k, v) {
  localStorage.setItem(key + k, JSON.stringify(v));
}
export function device() {
  let id = read("device");
  if (!id) {
    id = uuid();
    save("device", id);
  }
  return id;
}

export const cleanName = (name) => name.trim().replace(/\s+/g, " ");
export const normalized = (name) =>
  cleanName(name)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");
export const contacts = (bags) =>
  Array.from(
    new Map(
      bags.flatMap((b) =>
        valid(b).map((s) => [normalized(s.client), s.client]),
      ),
    ).values(),
  );
export const draftKey = (user, b) => user + ".rascunho." + b.id;
export function pendingDraft(user, b) {
  if (!b?.mine || b.phase !== "ativa") return null;
  const draft = read(draftKey(user, b));
  if (!draft || b.sales.some((s) => s.id === draft.id)) return null;
  return draft;
}
export const newDraft = (client = "") => ({
  id: uuid(),
  step: 0,
  client,
  lines: {},
  payment: "",
  terms: "",
});
export function prepareSale(d, b, liberado = false) {
  const client = cleanName(d.client),
    t = total(b.items, d.lines);
  const requires = ["Boleto", "Cartão"].includes(d.payment);
  if (
    !b.mine ||
    b.phase !== "ativa" ||
    !t.qty ||
    !client ||
    client.length > 100 ||
    !["Pix", "Cartão", "Boleto", "Dinheiro"].includes(d.payment) ||
    (requires && !d.terms.trim()) ||
    rows(b).some((i) => i.left < (d.lines[i.id] || 0))
  )
    throw Error("Confira as peças, o cliente e o pagamento.");
  const pago =
    d.payment === "Boleto"
      ? validarEntrada(t.total, d.entrada, liberado && !!d.clientId)
      : 0;
  const plano = d.payment === "Boleto" ? boleto(t.total - pago, d.terms) : null;
  return {
    id: d.id,
    bag: b.id,
    at: new Date().toISOString(),
    client,
    lines: d.lines,
    payment: d.payment,
    terms: plano ? vencimentos(plano) : requires ? d.terms.trim() : "",
    ...t,
    ...(plano
      ? {
          plano,
          ...(d.clientId ? { clientId: d.clientId } : {}),
          entrada: d.entrada,
          total: pago + plano.total,
        }
      : {}),
  };
}
