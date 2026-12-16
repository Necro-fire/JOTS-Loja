import React, { useState as state, useEffect as effect, useRef } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Check,
  Search,
  Copy,
  Download,
  RefreshCw,
  Landmark,
  AlarmClock,
  HandCoins,
} from "lucide-react";
import {
  hoje,
  grupo,
  label,
  data,
  recebido,
  nome,
  endereco,
  ref,
  resumo,
  lembrete,
  csv,
  prioridade,
} from "./controle.mjs";
import { brl } from "./entrada.mjs";
import { sum, normalized, online } from "./core.mjs";
import "./financeiro.css";

const money = (xs) => brl(sum(xs, (t) => t.valor));
const tone = {
  revisar: "#ff9d87",
  emitir: "#9dbcff",
  atraso: "#ff928a",
  hoje: "#ffd082",
  amanha: "#68e6b9",
  depois: "#bdc5d3",
  pago: "#68e6b9",
};
function download(rows) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csv(rows)], { type: "text/csv;charset=utf-8;" }),
  );
  a.download = "JOTS-boletos-" + hoje() + ".csv";
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function Copiar({ text, title }) {
  const [msg, M] = state("");
  return (
    <>
      <button
        className="wide"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            M("Copiado");
          } catch {
            M("manual");
          }
        }}
      >
        <Copy />
        {msg === "Copiado" ? msg : title}
      </button>
      {msg === "manual" && (
        <textarea
          aria-label="Texto para copiar"
          readOnly
          rows={5}
          onFocus={(e) => e.target.select()}
          value={text}
        />
      )}
    </>
  );
}
export function Cadastro({ canCreate = true, api, inicial = "", filial, escolher, adiar }) {
  const [q, Q] = state(inicial),
    [lista, L] = state(null),
    [erro, E] = state(""),
    [novo, N] = state(false),
    [busy, B] = state(false),
    [form, F] = state({ nome: inicial });
  const seq = useRef(0);
  async function busca() {
    const n = ++seq.current;
    B(true);
    E("");
    try {
      const r = await api("buscarCliente", { q: q.trim() });
      if (seq.current === n) L(r);
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  effect(() => {
    if (inicial.trim().length >= 2 && online()) busca();
  }, []);
  async function criar() {
    const doc = (form.doc || "").replace(/\D/g, ""),
      fone = (form.fone || "").replace(/\D/g, "");
    if (
      ![11, 14].includes(doc.length) ||
      ![10, 11].includes(fone.length) ||
      !form.nome?.trim() ||
      !form.endereco?.trim() ||
      !form.cidade?.trim() ||
      form.estado?.trim().length !== 2
    )
      return E("Confira o nome, documento, telefone e endereço.");
    B(true);
    E("");
    try {
      escolher(await api("novoCliente", { ...form, doc, fone, filial }));
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }
  return (
    <section className="fin ficha">
      <b>{novo ? "Cadastrar cliente" : "Qual é a ótica do boleto?"}</b>
      {novo ? (
        <>
          {__DEMO__ && <small>Use somente dados fictícios no teste.</small>}
          {Object.entries({
            nome: "Nome ou razão social",
            doc: "CPF ou CNPJ",
            fone: "WhatsApp com DDD",
            endereco: "Endereço com número, bairro e CEP",
            cidade: "Cidade",
            estado: "UF",
          }).map(([k, t]) => (
            <label key={k}>
              {t}
              <input
                autoComplete="off"
                inputMode={["doc", "fone"].includes(k) ? "numeric" : "text"}
                maxLength={k === "estado" ? 2 : 100}
                value={form[k] || ""}
                onChange={(e) => F({ ...form, [k]: e.target.value })}
              />
            </label>
          ))}
          <button className="go" disabled={busy} onClick={criar}>
            Salvar e usar este cliente
          </button>
          <button
            onClick={() => {
              N(false);
              E("");
            }}
          >
            Voltar à busca
          </button>
        </>
      ) : (
        <>
          <div className="busca">
            <input
              aria-label="Buscar ótica"
              placeholder="Nome ou documento"
              value={q}
              onChange={(e) => {
                Q(e.target.value);
                L(null);
                seq.current++;
              }}
            />
            <button
              aria-label="Pesquisar"
              disabled={busy || q.trim().length < 2}
              onClick={busca}
            >
              <Search />
            </button>
          </div>
          {busy && <small>Buscando…</small>}
          {lista?.length === 0 && <small>Nenhuma ótica encontrada.</small>}
          {lista?.map((c) => (
            <button key={c.id} className="line" onClick={() => escolher(c)}>
              <span>
                {c.nome}
                <small>
                  {c.cidade} · Final {c.fim || "—"}
                </small>
              </span>
              <ChevronRight />
            </button>
          ))}
          {canCreate && <button
            className="plain"
            onClick={() => {
              F({ nome: inicial });
              N(true);
              E("");
            }}
          >
            + Novo cliente
          </button>}
          {adiar && (
            <button onClick={adiar}>Pedir à loja para completar</button>
          )}
        </>
      )}
      {!!erro && <p role="alert">{erro}</p>}
    </section>
  );
}
export function Identificar({ canCreate, api, draft, edit, b }) {
  const c = draft.cadastro;
  if (c || draft.adiado)
    return (
      <div className="fin vinculo">
        <div>
          <b>{c?.nome || draft.client}</b>
          <small>
            {c
              ? "Cadastro selecionado · Final " + (c.fim || "—")
              : "A loja precisa vincular o cadastro antes de emitir."}
          </small>
        </div>
        <button
          onClick={() =>
            edit({ cadastro: null, adiado: false, cfg: undefined })
          }
        >
          Trocar
        </button>
      </div>
    );
  return (
    <Cadastro
      api={api}
      canCreate={canCreate}
      inicial={draft.client}
      filial={b.branch}
      escolher={(c) =>
        edit({ client: c.nome, cadastro: c, adiado: false, cfg: undefined })
      }
      adiar={() => edit({ adiado: true, cadastro: null, cfg: undefined })}
    />
  );
}
export function useLimite(api, id, net) {
  const [res, R] = state({});
  effect(() => {
    let alive = true;
    R({});
    if (id && net)
      api("limite", { cliente: id })
        .then((ok) => {
          if (alive) R({ id, ok: ok === true });
        })
        .catch(() => {
          if (alive) R({ id, ok: false });
        });
    return () => {
      alive = false;
    };
  }, [id, net]);
  return !!(net && id && res.id === id && res.ok);
}
export function Financeiro({ api, mini, abrir }) {
  const [lista, L] = state(null),
    [err, E] = state(""),
    [sel, S] = state(""),
    [id, I] = state(""),
    [vendedor, V] = state(""),
    [q, Q] = state(""),
    [busy, B] = state(false),
    [info, A] = state("");
  const seq = useRef(0);
  async function load() {
    const n = ++seq.current;
    try {
      const rows = await api("titulos");
      if (seq.current === n) {
        L(rows);
        E("");
      }
    } catch (e) {
      if (n === seq.current) E("Sem atualização. " + e.message);
    }
  }
  effect(() => {
    load();
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, 45000);
    document.addEventListener("visibilitychange", load);
    return () => {
      clearInterval(timer);
      seq.current++;
      document.removeEventListener("visibilitychange", load);
    };
  }, []);
  const ir = (sel, id = "") => {
    S(sel);
    I(id);
    Q("");
    A("");
    window.scrollTo(0, 0);
  };
  const msg = err ? (
    <div className="fin">
      <p role="alert">{err}</p>
      <button onClick={load}>Atualizar boletos</button>
    </div>
  ) : null;
  if (!lista) return msg || <p>Conferindo boletos…</p>;
  const tasks = lista.filter(prioridade);
  if (mini)
    return (
      <>
        <button
          className={"fin aviso wide " + (tasks.length ? "pend" : "")}
          onClick={abrir}
        >
          <AlarmClock />
          <span>
            Boletos ·{" "}
            {tasks.length ? tasks.length + " para conferir" : "Ver controle"}
            <small>
              {lista.filter((t) => grupo(t) === "hoje").length} vencem hoje ·{" "}
              {lista.filter((t) => grupo(t) === "atraso").length} em atraso
            </small>
          </span>
          <ChevronRight />
        </button>
        {msg}
      </>
    );
  const sellers = [
    ...new Set(lista.filter((t) => t.canal === "Mala").map((t) => t.vendedor)),
  ];
  const all = lista.filter(
    (t) =>
      !vendedor ||
      (vendedor === "@loja"
        ? t.canal === "Loja"
        : vendedor === "@mala"
          ? t.canal === "Mala"
          : t.canal === "Mala" && t.vendedor === vendedor),
  );
  const grupos = Object.fromEntries(
    Object.keys(label).map((k) => [k, all.filter((t) => grupo(t) === k)]),
  );
  const open = all.filter((t) => t.gerado && !t.pago && !t.revisar);
  const max = Math.max(
    ...["atraso", "hoje", "amanha", "depois"].map((k) =>
      sum(grupos[k], (t) => t.valor),
    ),
    1,
  );
  const filtrado = (grupos[sel] || all).filter((t) =>
    normalized(
      [t.nome, nome(t), t.ref, t.vendedor, t.venda, t.cadastro?.doc].join(" "),
    ).includes(normalized(q)),
  );
  const t = lista.find((t) => t.id === id);
  async function acao(op, p, txt) {
    if (busy || err) return;
    B(true);
    A("");
    seq.current++;
    try {
      await api(op, {
        id: t.id,
        rev: t.rev,
        valor: t.valor,
        vence: t.vence,
        cliente: t.cliente,
        ...p,
      });
      await load();
      I("");
      A(txt);
      window.scrollTo(0, 0);
    } catch (e) {
      A(e.message);
    } finally {
      B(false);
    }
  }
  return (
    <div className="fin">
      {msg}
      {info && (
        <div className="notice" role="status">
          {info}
        </div>
      )}
      {t ? (
        <>
          <button
            className="plain"
            onClick={() => {
              I("");
              A("");
            }}
          >
            <ChevronLeft /> Voltar à lista
          </button>
          <fieldset disabled={busy || !!err}>
            <Detalhe key={t.id + "-" + t.rev} {...{ t, api, acao }} />
          </fieldset>
        </>
      ) : (
        <>
          <div className="line">
            <h1>{sel ? label[sel] || "Todos os boletos" : "Boletos"}</h1>
            <button onClick={load} aria-label="Atualizar boletos">
              <RefreshCw />
            </button>
          </div>
          {sel && (
            <button className="plain" onClick={() => ir("")}>
              <ChevronLeft /> Visão geral
            </button>
          )}
          <select
            value={vendedor}
            aria-label="Origem das vendas"
            onChange={(e) => {
              V(e.target.value);
              Q("");
            }}
          >
            <option value="">Loja e vendedores externos</option>
            <option value="@loja">Só loja</option>
            <option value="@mala">Só vendedores externos</option>
            {sellers.map((s) => (
              <option key={s} value={s}>
                {s} · Externo
              </option>
            ))}
          </select>
          {!sel ? (
            <>
              <p className="subfin">
                Hoje, {data(hoje())} · Conferência manual no Bradesco
              </p>
              {["revisar", "emitir"].map((k) =>
                k === "revisar" && !grupos[k].length ? null : (
                  <button key={k} className={"fila " + k} onClick={() => ir(k)}>
                    <Landmark />
                    <span>
                      {k === "emitir"
                        ? "Emitir no Bradesco"
                        : "Conferir alterações"}
                      <small>
                        {grupos[k].length}{" "}
                        {grupos[k].length === 1 ? "boleto" : "boletos"} ·{" "}
                        {money(grupos[k])}
                      </small>
                    </span>
                    <ChevronRight />
                  </button>
                ),
              )}
              <section className="graf">
                <small>Emitidos sem confirmação de pagamento</small>
                <h1>{money(open)}</h1>
                {["atraso", "hoje", "amanha", "depois"].map((k) => (
                  <button
                    key={k}
                    className="barra"
                    style={{ "--c": tone[k] }}
                    onClick={() => ir(k)}
                  >
                    <div className="line">
                      <b>
                        {label[k]} · {grupos[k].length}
                      </b>
                      <span>{money(grupos[k])}</span>
                    </div>
                    <div className="trilho">
                      <div
                        style={{
                          width:
                            (100 * sum(grupos[k], (t) => t.valor)) / max + "%",
                        }}
                      />
                    </div>
                  </button>
                ))}
                <small>Toque em uma faixa para ver os clientes.</small>
              </section>
              <button className="fila" onClick={() => ir("pago")}>
                <HandCoins />
                <span>
                  Pagamentos confirmados
                  <small>
                    {grupos.pago.length} no histórico · {money(grupos.pago)}
                  </small>
                </span>
                <ChevronRight />
              </button>
              <button className="wide" onClick={() => ir("todos")}>
                Ver todos e baixar relatório <ChevronRight />
              </button>
              <p className="subfin">
                Antes de cobrar, confira o extrato. Um boleto pode já ter sido
                pago.
              </p>
            </>
          ) : (
            <>
              <input
                type="search"
                aria-label="Filtrar lista"
                placeholder="Buscar cliente ou referência"
                value={q}
                onChange={(e) => Q(e.target.value)}
              />
              <div className="line">
                <b>
                  {filtrado.length}{" "}
                  {filtrado.length === 1 ? "parcela" : "parcelas"} ·{" "}
                  {money(filtrado)}
                </b>
                <button
                  aria-label="Baixar relatório CSV"
                  disabled={!filtrado.length}
                  onClick={() => download(filtrado)}
                >
                  <Download /> CSV
                </button>
              </div>
              {!filtrado.length && <p>Nenhum boleto nesse grupo.</p>}
              {filtrado.map((t) => (
                <button
                  key={t.id}
                  className="itemfin"
                  onClick={() => {
                    I(t.id);
                    A("");
                    window.scrollTo(0, 0);
                  }}
                >
                  <div className="line">
                    <b>{nome(t)}</b>
                    <strong>{brl(t.valor)}</strong>
                  </div>
                  <small>
                    {t.vendedor} · {t.numero}/{t.parcelas} · Vence{" "}
                    {data(t.vence)}
                  </small>
                  <div className="line" style={{ color: tone[grupo(t)] }}>
                    {status(t)} <ChevronRight />
                  </div>
                </button>
              ))}
              <small>
                O CSV é um relatório interno com dados do cliente. Cada linha
                representa uma parcela.
              </small>
            </>
          )}
        </>
      )}
    </div>
  );
}
function status(t) {
  if (t.revisar) return "Conferir com a loja";
  if (t.pago) return t.pago <= t.vence ? "Pago em dia" : "Pago com atraso";
  if (!t.cliente) return "Vincular cadastro";
  if (!t.gerado) return "Falta emitir";
  return t.conferido === hoje()
    ? "Conferido hoje · em aberto"
    : label[grupo(t)] + " · Conferir";
}
function Detalhe({ t, api, acao }) {
  const [refBanco, R] = state(""),
    [pago, P] = state(hoje()),
    [acaoAtual, M] = state(""),
    [motivo, Z] = state(""),
    [c, C] = state(null);
  const cad = t.cadastro;
  return (
    <>
      <div className="graf">
        <small>
          {t.vendedor} · Filial {t.filial} · {data(t.dia)}
        </small>
        <h2>{nome(t)}</h2>
        <h1>{brl(t.valor)}</h1>
        <b style={{ color: tone[grupo(t)] }}>{status(t)}</b>
        <p>
          Vence em {data(t.vence)} · Parcela {t.numero}/{t.parcelas}
        </p>
        {t.pago && <p>Pago em {data(t.pago)}</p>}
        {t.ref && <small>Bradesco · {t.ref}</small>}
      </div>
      <details open={!t.gerado}>
        <summary>Dados para emissão</summary>
        <p>
          {cad?.doc || "Documento pendente"}
          <br />
          {cad?.fone || "Telefone pendente"}
          <br />
          {endereco(cad) || "Endereço pendente"}
          <br />
          {cad?.email}
        </p>
        <small>
          Venda {ref(t)} · {brl(t.total)}
        </small>
        <p>Entrada · {recebido(t)}</p>
        {cad && <Copiar text={resumo(t)} title="Copiar dados desta parcela" />}
      </details>
      {t.revisar ? (
        <p role="alert">
          Venda alterada ou cancelada. Confira a emissão e a baixa com a
          administração no banco antes de qualquer cobrança.
        </p>
      ) : !t.cliente ? (
        t.canal === "Mala" ? (
          c ? (
            <>
              <p>
                Vincular todas as parcelas da venda de {t.nome} a {c.nome} ·
                final {c.fim}?
              </p>
              <button
                className="go wide"
                onClick={() =>
                  acao("vincular", { novo: c.id }, "Cliente vinculado à venda.")
                }
              >
                Confirmar vínculo
              </button>
              <button onClick={() => C(null)}>Voltar</button>
            </>
          ) : (
            <Cadastro
              inicial={t.nome}
              filial={t.filial}
              api={api}
              escolher={C}
            />
          )
        ) : (
          <p>Confira o cliente no cadastro da loja.</p>
        )
      ) : !t.gerado ? (
        <section className="ficha">
          <b>Já emitiu no Bradesco?</b>
          <small>
            Confira o valor e o vencimento no banco antes de registrar aqui.
          </small>
          {(!cad?.doc || !cad?.endereco) && (
            <p role="alert">
              Complete documento e endereço no cadastro da loja e atualize os
              boletos.
            </p>
          )}
          <label>
            Referência única do boleto
            <input
              value={refBanco}
              maxLength={64}
              placeholder="Nosso número"
              onChange={(e) => R(e.target.value)}
            />
          </label>
          <button
            className="go"
            disabled={!refBanco.trim() || !cad?.doc || !cad?.endereco}
            onClick={() =>
              acao(
                "emitir",
                { ref: refBanco.trim() },
                "Emissão registrada. Aguardando pagamento.",
              )
            }
          >
            Registrar emissão
          </button>
        </section>
      ) : t.pago ? (
        <>
          {acaoAtual !== "corrigir" ? (
            <button className="wide" onClick={() => M("corrigir")}>
              Corrigir pagamento
            </button>
          ) : (
            <section className="ficha">
              <label>
                Por que reabrir?
                <input
                  maxLength={200}
                  value={motivo}
                  onChange={(e) => Z(e.target.value)}
                />
              </label>
              <button
                disabled={motivo.trim().length < 4}
                onClick={() =>
                  acao(
                    "desfazer",
                    { motivo },
                    "Parcela reaberta para conferência.",
                  )
                }
              >
                Desfazer confirmação
              </button>
            </section>
          )}
        </>
      ) : (
        <section className="ficha">
          <b>O que aparece no Bradesco?</b>
          {t.conferido === hoje() && (
            <small>Em aberto na conferência de hoje.</small>
          )}
          {acaoAtual !== "pagar" ? (
            <>
              <button className="go" onClick={() => M("pagar")}>
                <Check /> Foi pago
              </button>
              <button
                onClick={() =>
                  acao(
                    "aberto",
                    {},
                    "Conferido hoje. O boleto continua em aberto.",
                  )
                }
              >
                Conferi e ainda está em aberto
              </button>
              {t.conferido === hoje() && (
                <Copiar
                  title="Copiar lembrete para o cliente"
                  text={lembrete(t)}
                />
              )}
            </>
          ) : (
            <>
              <label>
                Dia em que o cliente pagou
                <input
                  type="date"
                  min={t.dia}
                  max={hoje()}
                  value={pago}
                  onChange={(e) => P(e.target.value)}
                />
              </label>
              <small>
                Use a data do pagamento integral no banco.{" "}
                {pago && pago <= t.vence
                  ? "Pagamento em dia."
                  : "Confira se houve atraso."}
              </small>
              <button
                className="go"
                disabled={!pago || pago < t.dia || pago > hoje()}
                onClick={() =>
                  acao(
                    "pagar",
                    { pago },
                    "Pagamento confirmado para " + nome(t) + ".",
                  )
                }
              >
                Confirmar {brl(t.valor)} em {data(pago)}
              </button>
              <button onClick={() => M("")}>Voltar</button>
            </>
          )}
        </section>
      )}
    </>
  );
}
