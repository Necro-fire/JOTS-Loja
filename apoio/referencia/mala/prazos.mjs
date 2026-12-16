export function plano(intervalo, n) {
  const dias = Array.from({ length: n }, (_, i) => (i + 1) * intervalo);
  return { n, intervalo, termos: dias.join("/") + " dias", fim: dias.at(-1) };
}
export const quinzenas = [1, 2, 3, 4, 5, 6].map((n) => plano(15, n));
export const meses = [1, 2, 3].map((n) => plano(30, n));
export const prazos = [...quinzenas, ...meses];

// 5% por 15 dias = 1/300 ao dia sobre o principal de cada parcela.
// Valores em centavos. Guardamos o plano aprovado com a venda, inclusive offline.
export function boleto(base, terms) {
  const raw = terms
    .trim()
    .replace(/\s+dias?$/i, "")
    .replace(/\s*\/\s*/g, "/");
  if (!/^[1-9]\d{0,3}(\/[1-9]\d{0,3})*$/.test(raw) || raw.length > 75)
    throw Error("Informe os dias de cada vencimento. Exemplo 42 ou 15/30/42.");
  const days = raw.split("/").map(Number);
  const n = days.length;
  if (n>6 || days.some(d=>d>90)) throw Error("Use até 6 parcelas e no máximo 90 dias, limite do PDV.");
  if (days.some((day, i) => i > 0 && day <= days[i - 1]))
    throw Error("Use prazos em ordem crescente, sem repetir dias.");
  if (!Number.isSafeInteger(base) || base < n)
    throw Error("Confira o valor da venda.");
  let juros = 0;
  const parcelas = days.map((dia, i) => {
    const valor = Math.floor(base / n) + Number(i < base % n);
    const extra = Math.max(0, dia - 30);
    const produto = valor * extra + 150;
    if (!Number.isSafeInteger(produto))
      throw Error("Valor fora do limite de cálculo.");
    const j = Math.floor(produto / 300);
    juros += j;
    return { dia, valor, juros: j, total: valor + j };
  });
  if (!Number.isSafeInteger(base + juros))
    throw Error("Total fora do limite de cálculo.");
  return {
    regra: "JOTS-30-5-15-v1",
    base,
    juros,
    total: base + juros,
    parcelas,
  };
}
export const vencimentos = (plano) =>
  plano.parcelas.map((p) => p.dia).join("/") + " dias";
