import { acompanharBusca } from "./teclado.mjs";
import Entrada from "./Entrada.jsx";
import { calcularEntrada, formas } from "./entrada.mjs";
import { Financeiro, Identificar, useLimite } from "./Financeiro.jsx";
import { Landmark } from "lucide-react";
import { quinzenas, meses, prazos, boleto, vencimentos } from "./prazos.mjs";
import React, { useState as state, useEffect as effect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  QrCode,
  CreditCard,
  Barcode,
  Banknote,
  ChevronLeft,
  BriefcaseBusiness as Bag,
  ScanBarcode as ScanIcon,
  ReceiptText,
  ChartNoAxesColumn,
  RefreshCw,
  Glasses,
  Plus,
  Minus,
  Users,
  ArrowRight,
  Check,
  WifiOff,
  Cloud,
  Truck,
  PackagePlus,
  LogOut,
  ClipboardCheck,
  X,
} from "lucide-react";
import {
  pendingDraft,
  newDraft,
  draftKey,
  cleanName,
  normalized,
  contacts,
  prepareSale,
  uuid,
  device,
  treino,
  online,
  save,
  read,
  key,
  total,
  sum,
  rows,
  valid,
  matches,
  merge,
  equal,
} from "./core.mjs";
import { rpc, session, login, logout } from "./api.mjs";
import Scan from "./scan.jsx";
import logo from "./jots.svg";
import "./style.css";
const money = (n) =>
  (n / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const date = (s) =>
  new Date(s).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Fortaleza",
  });
const branch = (f) => ({ 1: "São Luís", 2: "Teresina" })[f] || "Filial " + f;
const phase = {
  ativa: "Em rota",
  enviada: "Aguardando aceite",
  conferencia: "Em conferência",
  fechada: "Fechada",
  cancelada: "Cancelada",
};
const methods = ["Pix", "Cartão", "Boleto", "Dinheiro"];
const label = (i) => i.model + " · " + (i.c || i.color || i.code);
const add = (dict, k, n) => {
  let d = { ...dict };
  if (n > 0) d[k] = n;
  else delete d[k];
  return d;
};
const amount = (b) => sum(valid(b), (s) => s.total);
const qty = (b) => sum(valid(b), (s) => s.qty);
function Boot() {
  effect(acompanharBusca, []);
  const [user, U] = state(null),
    [err, E] = state(""),
    [cached, K] = state(false);
  effect(() => {
    session()
      .then((x) => U(x || ""))
      .catch(() => U(""));
    if (import.meta.env.PROD && "serviceWorker" in navigator)
      navigator.serviceWorker
        .register("./sw.js")
        .then(() => navigator.serviceWorker.ready)
        .then((r) => {
          if (r.scope === new URL("./", location.href).href) K(true);
        })
        .catch(() => {});
  }, []);
  if (user === null) return <main>Abrindo a mala…</main>;
  if (!user)
    return (
      <main>
        <img src={logo} />
        <h1>Mala externa</h1>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget;
            try {
              await login(f.cpf.value, f.senha.value);
            } catch (x) {
              E(x.message);
            }
          }}
        >
          <label>
            CPF
            <input
              name="cpf"
              autoComplete="username"
              inputMode="numeric"
              required
            />
          </label>
          <label>
            Senha
            <input
              name="senha"
              type="password"
              required
              autoComplete="current-password"
            />
          </label>
          <button className="go wide">Entrar</button>
          {err && <p>{err}</p>}
          <p>
            Use o mesmo acesso do sistema JOTS. A primeira entrada precisa de
            internet.
          </p>
        </form>
      </main>
    );
  return <App user={user} cached={cached} />;
}
function App({ user, cached }) {
  const sim = __DEMO__,
    role =
      sim &&
      (treino
        ? (localStorage.treinoRole !== "vendedor" || (!read("sim")?.bags?.length && !read(user + ".queue", []).length && online()))
        : localStorage.malaRole === "loja"),
    qKey = user + ".queue",
    pKey = user + ".panel";
  const [panel, P] = state(() => (role || read(pKey)?.admin ? null : read(pKey))),
    [queue, Q] = state(() => read(qKey, [])),
    [busy, B] = state(false),
    [error, E] = state(""),
    [info, I] = state(""),
    [net, N] = state(online()),
    [tab, T] = state("home"),
    [id, D] = state(""),
    [blocked, L] = state(false);
  const lock = useRef(false),
    active = useRef(false),
    admin = role || !!panel?.admin,
    bags = merge(panel, queue),
    b = bags.find((x) => x.id === id) || bags.find((x) => !x.end) || bags[0];
  const api = (op, p) => rpc(user, admin, op, p);
  const go = (t) => {
    T(t);
    I("");
    window.scrollTo(0, 0);
  };
  function choose(t) {
    if (tab === t) return;
    if (t === "sell" && !can) {
      go("home");
      I(
        b?.phase === "enviada"
          ? "Confira e receba a mala antes de vender."
          : "Você precisa de uma mala ativa neste aparelho.",
      );
      return;
    }
    if (
      ["new", "count"].includes(tab) &&
      !confirm("Sair desta etapa? Alterações ainda não salvas serão perdidas.")
    )
      return;
    go(t);
  }
  const storeQ = (q) => {
    save(qKey, q);
    Q(q);
  };
  async function update() {
    let q = read(qKey, []);
    const waiting = q.length;
    if (q.length && !role) for (const s of q) await api("vender", s);
    const data = await api("painel");
    if (!data.admin) {
      save(pKey, data);
      q = q.filter(
        (s) => !data.bags.some((b) => b.sales.some((x) => x.id === s.id)),
      );
      storeQ(q);
    } else if (!sim) localStorage.removeItem(key + pKey);
    P(data);
    if (waiting && !q.length)
      I(
        waiting === 1
          ? "Venda enviada à loja."
          : waiting + " vendas enviadas à loja.",
      );
    if (q.length)
      throw Error(
        "Vendas pendentes. Confira o acesso do vendedor antes de seguir.",
      );
  }
  async function job(fn) {
    if (lock.current || !active.current) return;
    B(true);
    lock.current = true;
    E("");
    I("");
    try {
      await fn();
    } catch (e) {
      E(
        /fetch|network|timeout|load failed/i.test(e.message)
          ? "Sem resposta da loja. Tente atualizar quando o sinal voltar."
          : e.message || "Sem resposta. Atualize a mala.",
      );
      window.scrollTo(0, 0);
    } finally {
      lock.current = false;
      B(false);
      N(online());
    }
  }
  const sync = () => job(update);
  effect(() => {
    let release, disposed = false;
    function start() {
      active.current = true;
      if (online()) sync();
    }
    if (navigator.locks)
      navigator.locks.request(key + "mala", { ifAvailable: true }, (l) => {
        if (disposed) return;
        if (!l) {
          L(true);
          return;
        }
        return new Promise((r) => {
          release = r;
          start();
        });
      });
    else start();
    const onlineNow = () => {
      N(online());
      if (online()) sync();
    };
    const wake = () => {
      if (!document.hidden) {
        if (!sim)
          session().then((x) => {
            if (x !== user) location.reload();
          });
        onlineNow();
      }
    };
    const storage = (e) => {
      if (
        e.key?.endsWith("-auth-token") &&
        JSON.parse(e.newValue || "{}")?.user?.id !== user
      )
        location.reload();
    };
    window.addEventListener("storage", storage);
    window.addEventListener("online", onlineNow);
    window.addEventListener("offline", onlineNow);
    document.addEventListener("visibilitychange", wake);
    const timer = setInterval(() => {
      if (!document.hidden && online() && read(qKey, []).length) sync();
    }, 30000);
    return () => {
      disposed = true;
      active.current = false;
      window.removeEventListener("storage", storage);
      window.removeEventListener("online", onlineNow);
      window.removeEventListener("offline", onlineNow);
      document.removeEventListener("visibilitychange", wake);
      clearInterval(timer);
      release?.();
    };
  }, []);
  function act(op, p = {}, msg = "Atualizado", target = "home") {
    job(async () => {
      if (!online()) throw Error("Esta etapa precisa de internet.");
      if (read(qKey, []).length)
        throw Error("Sincronize as vendas antes de avançar.");
      await api(op, { bag: b?.id, ...p });
      if (op === "enviar") D(p.bag);
      go(target);
      I(msg);
      await update();
    });
  }
  function sell(s) {
    job(async () => {
      if (
        !b.mine ||
        b.phase !== "ativa" ||
        read(qKey, []).some((x) => x.id === s.id)
      )
        throw Error("Confira o estado da mala.");
      const local = read(qKey, []);
      const current = merge(read(pKey), local).find((x) => x.id === s.bag);
      if (
        !current?.mine ||
        current.phase !== "ativa" ||
        rows(current).some((i) => (s.lines[i.id] || 0) > i.left)
      )
        throw Error("A mala mudou. Atualize antes de continuar.");
      const reduzida =
        s.plano &&
        sum(s.entrada, (p) => p.valor) * 2 <
          s.plano.base + sum(s.entrada, (p) => p.valor);
      if (reduzida) {
        if (!online() || local.length)
          throw Error(
            "Para reduzir a entrada, conecte e sincronize as vendas primeiro.",
          );
        await api("vender", s);
      } else storeQ([...local, s]);
      localStorage.removeItem(key + draftKey(user, b));
      go("home");
      I("Venda salva · " + s.client + " · " + money(s.total));
      if (online()) {
        await update();
        I("Venda enviada à loja · " + s.client + " · " + money(s.total));
      }
    });
  }
  effect(() => {
    if (!admin || tab === "new" || tab === "count") return;
    const timer = setInterval(() => {
      if (online() && !document.hidden) sync();
    }, 45000);
    return () => clearInterval(timer);
  }, [tab, admin]);
  const draft = !admin ? pendingDraft(user, b) : null;
  const can = !!b && !admin && b.mine && b.phase === "ativa";
  if (blocked)
    return (
      <main>
        <h2>A mala já está aberta.</h2>
        <p>Use a outra aba ou feche-a para continuar aqui.</p>
        <button onClick={() => location.reload()}>Tentar novamente</button>
      </main>
    );
  const tabs = (admin
    ? [
        ["home", Bag, "Malas"],
        ["new", PackagePlus, "Montar"],
        ["sales", ReceiptText, "Vendas"],
        ["finance", Landmark, "Boletos"],
        ["report", ChartNoAxesColumn, "Relatório"],
      ]
    : [
        ["home", Bag, "Minha mala"],
        ["sell", ScanIcon, "Vender"],
        ["sales", ReceiptText, "Vendas"],
        ["clients", Users, "Clientes"],
      ]).filter(([k]) => k !== "sell" || can);
  function change(v) {
    if (!sim || role === v) return;
    if (
      ["new", "count"].includes(tab) &&
      !confirm("Trocar de perfil e descartar alterações não salvas?")
    )
      return;
    if (queue.length || !online()) {
      E("Volte à internet e sincronize antes de trocar de perfil.");
      return;
    }
    localStorage[treino ? "treinoRole" : "malaRole"] = v ? "loja" : "vendedor";
    location.reload();
  }
  const toVendedor 1 = admin && ["enviada","ativa"].includes(b?.phase);
  const toStore = !admin && (!b || b.end || b.phase === "conferencia");
  return (
    <main className={(tab === "sell" ? "checkout " : "") + (admin ? "store" : "seller")}>
      <header>
        <img src={logo} alt="JOTS" />
        <span className="sub">{sim ? (admin ? "Treino · Loja" : "Treino · Vendedor 1") : admin ? "Loja" : "Externo"}</span>
        <div className="spacer" />
        <button
          className={"status " + (!net || queue.length ? "warn" : "")}
          onClick={sync}
          disabled={busy || !net}
        >
          {busy ? <RefreshCw /> : !net ? <WifiOff /> : <Cloud />}
          {busy
            ? "Atualizando"
            : !net
              ? "Sem internet"
              : queue.length
                ? "Pendente"
                : "Atualizar"}
        </button>
      </header>
      {sim && tab === "home" && panel && (toVendedor 1 || toStore) && (
        <aside className="guide">
          <b>{toVendedor 1 ? "Agora é a vez do Vendedor 1" : "Agora é a vez da loja"}</b>
          <p>{toVendedor 1
            ? b.phase === "enviada" ? "No treino, veja como ele recebe as peças no celular." : "No treino, faça uma venda ou entregue a mala."
            : b?.phase === "conferencia" ? "A loja vai conferir o que voltou." : "A loja precisa montar uma mala primeiro."}</p>
          <button className="go wide" disabled={busy} onClick={()=>change(!admin)}>
            {toVendedor 1 ? "Ver como Vendedor 1" : "Voltar para a loja"} <ArrowRight />
          </button>
        </aside>
      )}
      <div aria-live="polite">
        {!!queue.length &&
          (tab === "sell" ? (
            <small className="warn">
              Vendas salvas neste celular · {queue.length}
            </small>
          ) : (
            <div className="saved">
              <b>
                {queue.length === 1
                  ? "1 venda salva no celular"
                  : queue.length + " vendas salvas no celular"}
              </b>
              <small>
                {!net
                  ? "Quando a internet voltar, abra a mala para enviar."
                  : "Aguardando confirmação da loja."}{" "}
                Não refaça a venda.
              </small>
              {net && (
                <button onClick={sync} disabled={busy}>
                  {busy ? "Enviando…" : "Enviar agora"}
                </button>
              )}
            </div>
          ))}
        {error && (
          <div className="alert">
            {error} <button onClick={sync}>Atualizar</button>
          </div>
        )}
        {info && (
          <div className="notice">
            <Check />
            {info}
          </div>
        )}
      </div>
      {!panel ? (
        <p>
          {busy
            ? "Consultando a mala…"
            : "Conecte-se e toque em Atualizar para carregar sua mala."}
        </p>
      ) : (
        <fieldset disabled={busy}>
          {admin && !treino && tab === "home" && (
            <Financeiro key="mini" api={api} mini abrir={() => go("finance")} />
          )}
          {admin && tab === "finance" && <Financeiro key="full" api={api} />}
          {admin && ["home", "sales"].includes(tab) && bags.length > 1 && (
            <select
              aria-label="Selecionar mala"
              value={b.id}
              onChange={(e) => D(e.target.value)}
            >
              {bags.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name} · {phase[x.phase]} · {date(x.start)}
                  {x.request && !x.end ? " • Reposição" : ""}
                </option>
              ))}
            </select>
          )}
          {tab === "home" &&
            (b ? (
              <Home
                key={b.id + b.phase + (b.request || "")}
                {...{ b, admin, act, go, can, draft }}
                canSend={net && !queue.length}
              />
            ) : (
              <>
                <section className="empty7">
                  <Bag />
                  <h1>{admin ? "Montar a primeira mala" : "Aguardando sua mala"}</h1>
                  <p>{admin
                    ? "Escolha o vendedor, confira a filial e bipe uma etiqueta por peça."
                    : "Quando a loja enviar as peças, toque em Atualizar. Confira tudo antes de aceitar."}</p>
                  {admin && (panel.staff?.length ?
                    <button className="go wide" onClick={() => go("new")}>
                      Montar mala <ArrowRight />
                    </button> : <p className="warn">Cadastre o vendedor em Funcionários e escolha o cargo com acesso à mala.</p>)}
                </section>
                {treino && admin && <ol className="steps7">
                  <li><b>Loja</b>Separe e envie 3 peças.</li>
                  <li><b>Vendedor 1</b>Receba a mala e venda 1 peça.</li>
                  <li><b>Loja</b>Confira as 2 peças que voltaram.</li>
                </ol>}
              </>
            ))}
          {tab === "sell" &&
            (can ? (
              <Sell canCreate={!!panel.canCreateClient && net} key={b.id} {...{ b, sell, bags, user, go, api, net }} />
            ) : (
              <p>Você precisa receber a mala neste aparelho antes de vender.</p>
            ))}
          {tab === "new" && admin && (
            <button className="plain back7" onClick={()=>choose("home")}><ChevronLeft /> Malas</button>
          )}
          {tab === "new" && admin && (
            <NewBag {...{ bags, api, act, staff: panel.staff }} />
          )}
          {tab === "count" && admin && b?.phase === "conferencia" && (
            <Count key={b.id + valid(b).length} {...{ b, act }} />
          )}
          {tab === "sales" && <History {...{ b, bags, admin, act }} />}
          {tab === "clients" && !admin && (
            <History
              {...{ b, bags, admin, act }}
              clients
              begin={
                can && !draft
                  ? (name) => {
                      save(draftKey(user, b), newDraft(name));
                      go("sell");
                    }
                  : null
              }
            />
          )}
          {tab === "report" && admin && <Report {...{ api, panel }} />}
        </fieldset>
      )}
      {tab === "home" && (
        <footer>
          {sim && (
            <>
              <p>Treino com dados fictícios. Na loja, cada pessoa entra com seu CPF e senha.</p>
              {!net && <button className="wide" onClick={()=>{
                localStorage[treino ? "treinoAir" : "malaAir"]="0";
                N(online()); if (online()) sync(); else E("Conecte este aparelho à internet.");
              }}>Voltar à internet</button>}
              <details className="tools7">
                <summary>Opções do treino</summary>
                {(!treino || b) && <button className="wide" disabled={busy} onClick={()=>change(!admin)}>
                  {admin ? "Ver como Vendedor 1" : "Ver como loja"}
                </button>}
                {!admin && net && <button className="wide" disabled={busy} onClick={()=>{
                  localStorage[treino ? "treinoAir" : "malaAir"]="1"; N(false);
                }}>Simular sem internet</button>}
                <a className="atalho" href={treino ? "./" : "?treino=1"}>{treino ? "Abrir exemplo de vendas" : "Treinar montagem da mala"}</a>
                <button
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm("Apagar a simulação deste navegador e reiniciar?")
                    ) {
                      for (const k of [
                        "sim",
                        pKey,
                        qKey,
                        ...bags.map((x) => draftKey(user, x)),
                        ...bags.map((x) => "unknown." + x.id),
                      ])
                        localStorage.removeItem(key + k);
                      localStorage[treino ? "treinoAir" : "malaAir"] = "0";
                      localStorage[treino ? "treinoRole" : "malaRole"] = treino
                        ? "loja"
                        : "vendedor";
                      location.reload();
                    }
                  }}
                >
                  Reiniciar treino
                </button>
              </details>
            </>
          )}
          {!sim && !admin && <p>{cached ? "Aplicativo salvo neste aparelho." : "Abra com internet antes de sair e teste o acesso sem sinal."} {queue.length ? "Não limpe os dados do navegador." : ""}</p>}
          {!sim && (
            <div className="line">
              {admin && <a href="/">Voltar ao sistema</a>}
              <button
                disabled={busy || queue.length > 0 || !net}
                onClick={() =>
                  job(async () => {
                    localStorage.removeItem(key + pKey);
                    await logout();
                  })
                }
              >
                <LogOut />
                Sair
              </button>
            </div>
          )}
        </footer>
      )}
      {tab !== "sell" && panel && (admin || bags.length > 0) && (
        <nav>
          {tabs.map(([k, Icon, t]) => (
            <button
              key={k}
              className={
                tab === k || (tab === "count" && k === "home") ? "here" : ""
              }
              onClick={() => choose(k)}
              disabled={busy}
            >
              <Icon />
              {t}
            </button>
          ))}
        </nav>
      )}
    </main>
  );
}
function Stats({ b }) {
  const all = sum(rows(b), (i) => i.qty),
    sold = qty(b);
  return (
    <article className="hero">
      <div className="line">
        <span>{b.end ? "Peças devolvidas" : "Peças na mala"}</span>
        <span className="pill">{phase[b.phase]}</span>
      </div>
      <div className="big">
        {all - sold} <small>de {all}</small>
      </div>
      <div className="meter">
        <i style={{ width: (all ? (100 * (all - sold)) / all : 0) + "%" }} />
      </div>
      <div className="line">
        <div>
          <small>Peças vendidas</small>
          <strong>{sold}</strong>
        </div>
        <div>
          <small>Total vendido</small>
          <strong>{money(amount(b))}</strong>
        </div>
      </div>
    </article>
  );
}
function Home({ b, admin, act, go, can, draft, canSend }) {
  const [q, F] = state("");
  const items = rows(b);
  return (
    <>
      <h1>{admin ? "Mala de " + b.name : "Minha mala"}</h1>
      <p>
        {!admin ? b.name + " · " : ""}
        {branch(b.branch)} · Saída em {date(b.start)}
      </p>
      <Stats b={b} />
      {can && (
        <button className="go wide" onClick={() => go("sell")}>
          <ScanIcon />
          {draft ? "Continuar venda" : "Nova venda"}
          <ArrowRight />
        </button>
      )}
      {can && draft && (
        <p className="good">
          Rascunho · {sum(Object.values(draft.lines))}{" "}
          {sum(Object.values(draft.lines)) === 1 ? "peça" : "peças"}{" "}
          {draft.client} · venda ainda não concluída
        </p>
      )}
      {b.phase === "ativa" && !admin && !b.mine && (
        <p className="alert">
          Venda disponível no aparelho que recebeu a mala.
        </p>
      )}
      {b.phase === "enviada" && (
        <button
          className={admin ? "wide plain" : "go wide"}
          onClick={() =>
            admin
              ? confirm("Devolver a carga à loja?") && act("cancelar")
              : confirm(
                  "Conferiu todas as peças? Use este aparelho até a devolução.",
                ) && act("aceitar", {}, "Mala recebida")
          }
        >
          {admin ? "Cancelar saída" : "Conferi e recebi a mala"}
        </button>
      )}
      {b.phase === "conferencia" &&
        (admin ? (
          <button className="go wide" onClick={() => go("count")}>
            <ClipboardCheck />
            Conferir retorno
          </button>
        ) : (
          <p className="good">
            Mala entregue. A loja já pode conferir as peças.
          </p>
        ))}
      {admin && b.phase === "ativa" && (
        <p>
          Para conferir, peça ao vendedor que toque em “Voltei à loja” e depois
          em “Entregar para conferência” no celular dele.
        </p>
      )}
      {b.request && !b.end && (
        <p className="alert">Pedido de reposição · {b.request}</p>
      )}
      {can && (
        <>
          <Restock {...{ b, act, canSend }} />
          <details className="handover">
            <summary>
              <Truck />
              Voltei à loja
            </summary>
            <p>
              Entregue a mala para a loja contar as peças. As vendas ficam
              pausadas durante a conferência.
            </p>
            {draft ? (
              <p className="warn">
                Antes de entregar, confirme ou descarte a venda em andamento.
              </p>
            ) : !canSend ? (
              <p className="warn">
                Conecte-se à internet e aguarde o envio das vendas antes de
                entregar.
              </p>
            ) : (
              <button
                className="wide"
                onClick={() =>
                  confirm(
                    "Já está na loja e quer pausar as vendas para a conferência?",
                  ) && act("entregar", {}, "Mala entregue à loja")
                }
              >
                Entregar para conferência
              </button>
            )}
          </details>
        </>
      )}
      {b.phase === "fechada" && (
        <details>
          <summary>Sugestão de reposição</summary>
          {items
            .filter((i) => i.sold)
            .map((i) => (
              <Item key={i.id} i={i}>
                <b>{i.sold} un.</b>
              </Item>
            ))}
          <p>
            Quantidades vendidas nesta saída. Confira o saldo da loja ao montar
            a próxima mala.
          </p>
        </details>
      )}
      <div className="line">
        <h2>{b.end ? "Retorno" : "Peças da mala"}</h2>
        <small>{items.length} variações</small>
      </div>
      <input
        placeholder="Modelo, cor ou etiqueta"
        value={q}
        onChange={(e) => F(e.target.value)}
      />
      {matches(items, q).map((i) => (
        <Item i={i} key={i.id}>
          <div className="right">
            <b>{i.left} un.</b>
            <small>
              {i.sold} {i.sold === 1 ? "vendida" : "vendidas"}
            </small>
          </div>
        </Item>
      ))}
    </>
  );
}
function Item({ i, children, selected }) {
  return (
    <div className={selected ? "item selected" : "item"}>
      <div
        className="ico"
        style={{
          color:
            {
              Rosa: "#efa9bc",
              Preto: "#bcc5d2",
              Dourado: "#eac582",
              Laranja: "#f79150",
              Vinho: "#cd7394",
            }[i.color] || "#79e2ce",
        }}
      >
        <Glasses />
      </div>
      <div className="spacer">
        <b>{label(i)}</b>
        <small>
          {i.color} · {money(i.price)}
        </small>
        <small>{i.code}</small>
      </div>
      {children}
    </div>
  );
}
function Step({ n, set, max = 5000 }) {
  return (
    <div className="step">
      <button aria-label="Remover" disabled={!n} onClick={() => set(n - 1)}>
        <Minus />
      </button>
      <b>{n}</b>
      <button
        aria-label="Adicionar"
        disabled={n >= max}
        onClick={() => set(n + 1)}
      >
        <Plus />
      </button>
    </div>
  );
}
function Picker({
  items,
  lines,
  set,
  search,
  count = false,
  onUnknown,
  selling = false,
}) {
  const [q, F] = state(""),
    [scan, O] = state(false),
    [found, G] = state([]),
    [msg, M] = state(""),
    [busy, B] = state(false);
  const pending = useRef(false);
  const termo = q.trim();
  // Etiquetas internas de nove dígitos e códigos já conhecidos na mala.
  // Mesmo assim, só inclua se o retorno trouxer um único código idêntico.
  const direto = /^\d{9}$/.test(termo) || (!!termo && Object.values(items).some(i=>i.code===termo));
  const shown = search
    ? Object.values({
        ...Object.fromEntries(found.map((i) => [i.id, i])),
        ...items,
      })
    : matches(Object.values(items), q);
  function pick(i, n) {
    if (n > (count ? 5000 : (i.left ?? i.stock)))
      return M("Saldo insuficiente para " + label(i));
    set(add(lines, i.id, n), i);
    M(
      label(i) +
        (n ? " · " + n + (selling ? " na venda" : " un.") : " · removida"),
    );
  }
  async function find(t, exact, incluir = exact) {
    if (pending.current) return;
    pending.current = true;
    O(false);
    F(t);
    B(true);
    try {
      const a = search ? await search(t) : matches(Object.values(items), t);
      G(a);
      const hits = a.filter((i) => i.code === t);
      if (incluir && hits.length === 1) {
        pick(hits[0], (lines[hits[0].id] || 0) + 1);
        F("");
      } else {
        if (exact && !hits.length && onUnknown) onUnknown(t);
        M(
          hits.length > 1 ? "Código repetido. Confira o modelo e a cor antes de escolher." : exact || !a.length
            ? "Etiqueta não identificada. Confira a referência e a cor."
            : "Escolha a variação abaixo.",
        );
      }
    } catch (e) {
      M(e.message);
    } finally {
      pending.current = false;
      B(false);
    }
  }
  return (
    <fieldset disabled={busy} aria-busy={busy}>
      <button
        className={selling ? "wide go" : "wide outline"}
        disabled={busy}
        onClick={() => O(true)}
      >
        <ScanIcon />
        {selling ? "Bipar etiqueta" : "Ler etiqueta"}
      </button>
      {scan && <Scan close={() => O(false)} onCode={(t) => find(t, true)} />}
      <form
        className="line"
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && q.trim()) {
            e.currentTarget.querySelector("input")?.blur();
            find(termo, false, direto);
          }
        }}
      >
        <input
          aria-label="Modelo ou código de barras"
          data-peca="" enterKeyHint={direto ? "go" : "search"} autoComplete="off" autoCorrect="off" spellCheck={false}
          placeholder="Modelo ou código de barras"
          value={q}
          onChange={(e) => {
            F(e.target.value);
            if (search && found.length) G([]);
            M("");
          }}
        />
        <button className="acao-peca" type="submit" disabled={busy || !termo}>{busy ? "Aguarde…" : direto ? "Adicionar" : "Buscar"}</button>
      </form>
      {msg && (
        <p
          role="status"
          className={
            msg.includes("na venda") || msg.endsWith(" un.") ? "notice" : "warn"
          }
        >
          {msg}
        </p>
      )}
      {shown.map((i) => (
        <Item i={i} key={i.id} selected={selling && !!lines[i.id]}>
          <div className="right">
            <Step
              n={lines[i.id] || 0}
              max={count ? 5000 : (i.left ?? i.stock)}
              set={(n) => pick(i, n)}
            />
            <small>
              {count
                ? "Esperado · " + i.left
                : selling
                  ? "Sobra na mala · " + (i.left - (lines[i.id] || 0))
                  : (i.left ?? i.stock) + " disponíveis"}
            </small>
          </div>
        </Item>
      ))}
      {!shown.length && (
        <p>
          {search
            ? "Busque um modelo ou leia a etiqueta."
            : "Nenhuma peça encontrada."}
        </p>
      )}
    </fieldset>
  );
}

function Parcelas({ plano }) {
  return (
    <section aria-label="Parcelas do boleto" className="parcelas">
      <div className="line">
        <b>Vencimento</b>
        <b>Valor a pagar</b>
      </div>
      {plano.parcelas.map(({ dia, juros, total }) => (
        <div className="line venc" key={dia}>
          <span>
            {dia} {dia === 1 ? "dia" : "dias"}
            <small>
              {dia <= 30
                ? "Sem juros"
                : ((dia - 30) / 3).toLocaleString("pt-BR", {
                    maximumFractionDigits: 3,
                  }) +
                  "% · + " +
                  money(juros)}
            </small>
          </span>
          <strong>{money(total)}</strong>
        </div>
      ))}
      <div className="line">
        <span>Saldo sem juros</span>
        <span>{money(plano.base)}</span>
      </div>
      <div className="line">
        <span>Juros</span>
        <span>{money(plano.juros)}</span>
      </div>
      <div className="line good">
        <b>Total do boleto</b>
        <b>{money(plano.total)}</b>
      </div>
    </section>
  );
}

function PrazoBoleto({ terms, custom, K, edit, plano, erro }) {
  const active = prazos.find((x) => x.termos === terms);
  const livre = custom || (!!terms && !active);
  const [more, show] = state(
    () => !!active && (active.intervalo === 30 || active.n > 4),
  );
  const buttons = (a) =>
    a.map((p) => (
      <button
        key={p.termos}
        className={!livre && p.termos === terms ? "sel" : ""}
        aria-pressed={!livre && p.termos === terms}
        onClick={() => {
          K(false);
          edit({ terms: p.termos });
        }}
      >
        <span>
          {p.n}x · {p.fim} dias
        </span>
        <small>{p.n === 1 ? "Parcela única" : p.termos}</small>
      </button>
    ));
  return (
    <>
      <p>
        Até 30 dias sem juros. Depois, 5% a cada 15 dias, proporcional aos dias
        extras de cada parcela.
      </p>
      <div className="grid prazos">{buttons(quinzenas.slice(0, 4))}</div>
      <div className="grid prazos">
        <button
          className={livre ? "sel" : ""}
          aria-pressed={livre}
          onClick={() => {
            if (!livre) {
              K(true);
              edit({ terms: "" });
            }
            show(false);
          }}
        >
          Outro prazo
        </button>
        <button type="button" aria-expanded={more} onClick={() => show(!more)}>
          {more ? "Ver menos" : "Mais prazos"}
          <small>Mensal e até 90 dias</small>
        </button>
      </div>
      {more && (
        <>
          <b>A cada 15 dias</b>
          <div className="grid prazos">{buttons(quinzenas.slice(4))}</div>
          <b>A cada 30 dias</b>
          <div className="grid prazos">{buttons(meses)}</div>
        </>
      )}
      {livre && (
        <div className="customDays">
          <label>
            Em quantos dias vence?
            <input
              inputMode="numeric"
              maxLength={75}
              value={terms}
              autoFocus={custom}
              placeholder="Ex. 42"
              onChange={(e) => edit({ terms: e.target.value })}
            />
          </label>
          <small>
            Até 6 parcelas em 90 dias desde a venda. Para mais parcelas, separe
            os prazos com / ou use o botão abaixo.
          </small>
          <button
            className="wide plain"
            disabled={
              !plano ||
              plano.parcelas.length >= 6 ||
              plano.parcelas.at(-1).dia >= 90
            }
            onClick={(e) => {
              const campo = e.currentTarget
                .closest(".customDays")
                .querySelector("input");
              edit({ terms: vencimentos(plano).replace(" dias", "/") });
              campo.focus();
            }}
          >
            + Outra parcela
          </button>
        </div>
      )}
      <div role="status">
        {erro && <p className="warn">{erro}</p>}
        {plano && <Parcelas plano={plano} />}
      </div>
    </>
  );
}
function Sell({ b, bags, sell, user, go, api, net, canCreate = false }) {
  const [draft, D] = state(() => pendingDraft(user, b) || newDraft()),
    [warning, W] = state(""),
    [custom, K] = state(false);
  const { lines, step, client, payment, terms } = draft;
  const t = total(b.items, lines),
    items = Object.fromEntries(rows(b).map((i) => [i.id, i])),
    clients = contacts(bags),
    known = clients.find((c) => normalized(c) === normalized(client));
  const match = clients.filter((c) =>
    normalized(c).includes(normalized(client)),
  );
  const needs = ["Boleto", "Cartão"].includes(payment);
  const identificado = !!draft.cadastro?.id || draft.adiado;
  const livre = useLimite(
      api,
      payment === "Boleto" ? draft.cadastro?.id : null,
      net,
    ),
    ent = calcularEntrada(t.total, draft.cfg, livre);
  let plano = null,
    erro = "";
  if (step === 2 && payment === "Boleto" && !ent.erro && terms.trim()) {
    try {
      plano = boleto(ent.saldo, terms);
    } catch (e) {
      erro = e.message;
    }
  }
  const final = plano ? ent.valor + plano.total : t.total;
  const reason =
    step === 2 && payment === "Boleto" && !identificado
      ? "Confira o cadastro da ótica"
      : step === 2 && payment === "Boleto" && ent.erro
        ? ent.erro
        : erro
          ? "Confira o prazo do boleto"
          : !t.qty
            ? "Escolha pelo menos uma peça"
            : step === 1 && !client.trim()
              ? "Informe o nome da ótica"
              : step === 2 && !payment
                ? "Escolha como o cliente vai pagar"
                : step === 2 && needs && !terms.trim()
                  ? payment === "Boleto"
                    ? "Escolha o prazo do boleto"
                    : "Escolha débito ou crédito"
                  : "";
  const guard = useRef(0);
  const edit = (patch) => {
    const d = { ...draft, ...patch };
    if ("client" in patch && patch.client !== draft.client && !patch.cadastro) {
      delete d.cadastro;
      delete d.adiado;
    }
    if (
      patch.lines ||
      ("client" in patch && patch.client !== draft.client) ||
      patch.payment
    )
      delete d.cfg;
    try {
      save(draftKey(user, b), d);
      W("");
      D(d);
    } catch {
      W(
        "O celular não conseguiu salvar. Libere espaço sem apagar os dados do navegador.",
      );
    }
    if (d.step !== step) {
      if (d.step === 2) guard.current = Date.now() + 400;
      window.scrollTo(0, 0);
    }
  };
  function discard() {
    if (
      (t.qty || client) &&
      !confirm("Apagar esta venda em andamento? Nenhuma peça saiu da mala.")
    )
      return;
    localStorage.removeItem(key + draftKey(user, b));
    go("home");
  }
  const chooseClient = (name) => edit({ client: cleanName(name), step: 2 });
  function next() {
    if (reason || (step === 2 && Date.now() < guard.current)) return;
    if (step === 0) edit({ step: 1 });
    else if (step === 1) chooseClient(known || client);
    else {
      try {
        sell(
          prepareSale(
            { ...draft, clientId: draft.cadastro?.id, entrada: ent.partes },
            b,
            livre,
          ),
        );
      } catch (e) {
        W(e.message);
      }
    }
  }
  const options = [
    "Débito",
    "Crédito 1x",
    "Crédito 2x",
    "Crédito 3x",
    "Crédito 4x",
  ];
  const discount =
    sum(Object.entries(lines), ([id, n]) => n * b.items[id].price) - t.total;
  return (
    <div className="sale">
      <div className="line">
        <button
          className="back"
          onClick={() => (step ? edit({ step: step - 1 }) : go("home"))}
        >
          <ChevronLeft />
          {step ? "Voltar" : "Minha mala"}
        </button>
        <small>Passo {step + 1} de 3</small>
      </div>
      <div className="stages">
        {["Peças", "Cliente", "Pagamento"].map((name, k) => (
          <span key={k} className={step >= k ? "on" : ""}>
            {step > k ? "✓ " : ""}
            {name}
          </span>
        ))}
      </div>
      {warning && (
        <p role="alert" className="alert">
          {warning}
        </p>
      )}
      {step === 0 && (
        <>
          <h1>Quais peças?</h1>
          <p>
            {client ? "Venda para " + client + ". " : ""}Bipe a etiqueta ou
            toque em <b>+</b> ao lado da peça.
          </p>
          <Picker
            key={b.id}
            selling
            items={items}
            lines={lines}
            set={(d) => edit({ lines: d })}
          />
          <button className="wide plain" onClick={discard}>
            Descartar rascunho
          </button>
        </>
      )}
      {step === 1 && (
        <>
          <h1>Para quem?</h1>
          <p>Escolha uma ótica ou digite o nome de uma nova.</p>
          <label>
            Nome da ótica ou do cliente
            <input
              autoComplete="off"
              maxLength={100}
              value={client}
              placeholder="Ex. Ótica do Centro"
              onChange={(e) => edit({ client: e.target.value })}
            />
          </label>
          {client.trim() && !known && (
            <p className="good">
              Este nome ficará no histórico da mala. Para boleto, confirme o cadastro na próxima etapa.
            </p>
          )}
          {match.length > 0 && (
            <>
              <h2>{client ? "Clientes encontrados" : "Clientes recentes"}</h2>
              {match.slice(0, 10).map((c) => (
                <button
                  key={c}
                  className="wide line person"
                  onClick={() => chooseClient(c)}
                >
                  <Users />
                  <span className="spacer">{c}</span>
                  <ArrowRight />
                </button>
              ))}
            </>
          )}
        </>
      )}
      {step === 2 && (
        <>
          <h1>Como vai pagar?</h1>
          <div className="grid pay">
            {methods.map((m, k) => {
              const Icon = [QrCode, CreditCard, Barcode, Banknote][k];
              return (
                <button
                  key={m}
                  aria-pressed={payment === m}
                  className={payment === m ? "sel" : ""}
                  onClick={() => {
                    if (m !== payment) {
                      edit({ payment: m, terms: "" });
                      K(false);
                    }
                  }}
                >
                  <Icon />
                  {m}
                  {payment === m && <Check />}
                </button>
              );
            })}
          </div>
          {payment === "Boleto" && <Identificar {...{ api, draft, edit, b, canCreate }} />}
          {needs && (payment !== "Boleto" || identificado) && (
            <>
              {payment === "Boleto" && (
                <Entrada
                  base={t.total}
                  cfg={draft.cfg}
                  set={(cfg) => edit({ cfg })}
                  liberado={livre}
                />
              )}
              <h2>
                {payment === "Boleto" ? "Prazo do boleto" : "Tipo de cartão"}
              </h2>
              {payment === "Boleto" ? (
                <PrazoBoleto {...{ terms, custom, K, edit, plano, erro }} />
              ) : (
                <div className="grid">
                  {options.map((o) => (
                    <button
                      key={o}
                      className={o === terms ? "sel" : ""}
                      onClick={() => edit({ terms: o })}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
          <article className="review">
            <div className="line">
              <b>{client}</b>
              <button onClick={() => edit({ step: 1 })}>Alterar cliente</button>
            </div>
            <div className="line">
              <b>
                {t.qty} {t.qty === 1 ? "peça" : "peças"}
              </b>
              <button onClick={() => edit({ step: 0 })}>Alterar peças</button>
            </div>
            {Object.entries(lines).map(([k, n]) => (
              <p className="line" key={k}>
                {n} × {label(items[k])}
                <b>{money(n * items[k].price)}</b>
              </p>
            ))}
            {!!discount && (
              <div className="line good">
                Desconto de atacado <b>− {money(discount)}</b>
              </div>
            )}
            {plano &&
              ent.partes.map((p) => (
                <div className="line" key={p.meio}>
                  Hoje · {formas[p.meio]} <b>{money(p.valor)}</b>
                </div>
              ))}
            {!!plano?.juros && (
              <div className="line">
                Juros do boleto <b>+ {money(plano.juros)}</b>
              </div>
            )}
            <h2 className="line">
              {payment === "Boleto" && !plano ? "Valor das peças" : "Total"}{" "}
              <span>{money(final)}</span>
            </h2>
            {payment && (
              <b>
                {payment} {plano ? vencimentos(plano) : terms}
              </b>
            )}
          </article>
          <p>A confirmação dá baixa na mala. Faça a cobrança separadamente.</p>
          <button className="wide plain" onClick={discard}>
            Descartar rascunho
          </button>
        </>
      )}
      <div className="dock">
        {step === 2 && (
          <div className="recipient">
            {client} · {payment || "Pagamento a escolher"}{" "}
            {plano ? vencimentos(plano) : terms}
          </div>
        )}
        <div className="line">
          <b>
            {t.qty} {t.qty === 1 ? "peça" : "peças"} · {money(final)}
          </b>
          <small>
            {step === 2 && payment === "Boleto"
              ? !plano
                ? "Escolha o prazo"
                : plano.juros
                  ? "Juros de " + money(plano.juros)
                  : "Sem juros"
              : discount
                ? "Atacado aplicado"
                : step === 2
                  ? ""
                  : "Rascunho"}
          </small>
        </div>
        {reason ? (
          <div className="hint" role="status">
            {reason}
          </div>
        ) : (
          <button className="wide go" onClick={next}>
            {step === 0
              ? "Escolher cliente"
              : step === 1
                ? known
                  ? "Escolher pagamento"
                  : "Usar este nome"
                : online()
                  ? "Confirmar venda"
                  : "Salvar venda no celular"}
            <ArrowRight />
          </button>
        )}
      </div>
    </div>
  );
}
function Restock({ b, act, canSend }) {
  const [lines, S] = state({}),
    [text, F] = state(""),
    [q, Q] = state(""),
    [expand, U] = state(false);
  const items = rows(b),
    a = matches(items, q);
  const selected = items.filter((i) => lines[i.id]);
  const note = [
    ...selected.map((i) => label(i) + " × " + lines[i.id]),
    text.trim(),
  ]
    .filter(Boolean)
    .join(" • ");
  return (
    <details>
      <summary>
        <PackagePlus />
        Pedir reposição
      </summary>
      <p>
        Use o + para pedir mais peças. A loja recebe o pedido e separa a
        reposição.
      </p>
      <input
        value={q}
        placeholder="Buscar modelo ou cor"
        onChange={(e) => Q(e.target.value)}
      />
      {(expand || q ? a : a.slice(0, 4)).map((i) => (
        <div key={i.id} className="item">
          <div className="spacer">
            <b>{label(i)}</b>
            <small>
              {i.left} na mala · {i.sold}{" "}
              {i.sold === 1 ? "vendida" : "vendidas"}
            </small>
          </div>
          <Step n={lines[i.id] || 0} set={(n) => S(add(lines, i.id, n))} />
        </div>
      ))}
      {!q && items.length > 4 && (
        <button className="wide" onClick={() => U(!expand)}>
          {expand ? "Ver menos" : "Ver todas as peças"}
        </button>
      )}
      <input
        value={text}
        maxLength={300}
        placeholder="Observação ou outro modelo"
        onChange={(e) => F(e.target.value)}
      />
      {note && <p>{note}</p>}
      {b.request && (
        <small>Ao enviar, a loja verá este pedido no lugar do anterior.</small>
      )}
      {note.length > 300 ? (
        <p className="warn">Encurte o pedido para até 300 caracteres.</p>
      ) : !canSend ? (
        <p>Conecte-se e aguarde o envio das vendas para pedir reposição.</p>
      ) : (
        <button
          disabled={!note}
          className="wide go"
          onClick={() => {
            act("pedido", { note }, "Pedido enviado à loja");
          }}
        >
          Enviar pedido à loja
        </button>
      )}
    </details>
  );
}
function NewBag({ staff, bags, act, api }) {
  const free = staff.filter(
    (s) => !bags.some((b) => b.seller === s.id && !b.end),
  );
  const [who, W] = state(free.length === 1 ? free[0].id : ""),
    [lines, S] = state({}),
    [items, J] = state({});
  const person = free.find((s) => s.id === who);
  return (
    <>
      <h1>Montar mala</h1>
      {!free.length ? (
        <p>
          {!staff.length
            ? "Em Funcionários, confira a filial e o Cargo (permissões) do vendedor externo."
            : "Todos os vendedores já têm mala aberta. Confira o retorno antes de repor."}
        </p>
      ) : (
        <>
          <label>
            Responsável
            <select
              value={who || ""}
              onChange={(e) => {
                if (Object.keys(lines).length && !confirm("Trocar de vendedor e retirar as peças desta montagem?")) return;
                W(e.target.value);
                S({});
                J({});
              }}
            >
              <option value="">Selecione</option>
              {free.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} · {branch(s.branch)}
                </option>
              ))}
            </select>
          </label>
          {person && (
            <>
              <p>
                Ao enviar, as peças saem do saldo disponível em{" "}
                {branch(person.branch)}.
              </p>
              {__DEMO__ && (
                <p>
                  Para treinar, adicione 100005496 duas vezes e 100000004 uma vez.
                  Confira as 3 peças.
                </p>
              )}
              <Picker
                key={who}
                items={items}
                lines={lines}
                set={(d, i) => {
                  S(d);
                  J({ ...items, [i.id]: i });
                }}
                search={(q) => api("buscar", { q, branch: person.branch })}
              />
              <button
                className="wide go stick"
                disabled={!sum(Object.values(lines))}
                onClick={() =>
                  confirm("Enviar " + sum(Object.values(lines)) + " peça(s) para " + person.name + " em " + branch(person.branch) + "?") &&
                  act(
                    "enviar",
                    {
                      bag: uuid(),
                      seller: who,
                      branch: person.branch,
                      qty: lines,
                    },
                    "Mala enviada",
                  )
                }
              >
                Enviar · {sum(Object.values(lines))} {sum(Object.values(lines))===1 ? "peça" : "peças"}
              </button>
            </>
          )}
        </>
      )}
    </>
  );
}
function Count({ b, act }) {
  const [count, S] = state(b.count || {}),
    [cash, C] = state(""),
    [unknown, U] = state(() => read("unknown." + b.id, []));
  function updateUnknown(u) {
    save("unknown." + b.id, u);
    U(u);
  }
  const a = rows(b),
    diff = a.filter((i) => i.left !== (count[i.id] || 0)),
    checked = Math.round(Number(cash.replace(",", ".")) * 100);
  return (
    <>
      <h1>Conferir retorno</h1>
      <p>
        {b.name} · {sum(a, (i) => i.left)} esperadas ·{" "}
        {sum(Object.values(count))} lidas
      </p>
      {unknown.map((k) => (
        <div className="alert" key={k}>
          Código fora da mala · {k}
          <button
            onClick={() =>
              confirm("Peça separada ou leitura corrigida?") &&
              updateUnknown(unknown.filter((x) => x !== k))
            }
          >
            Resolver
          </button>
        </div>
      ))}
      <Picker
        count
        onUnknown={(t) => updateUnknown([...new Set([...unknown, t])])}
        items={Object.fromEntries(a.map((i) => [i.id, i]))}
        lines={count}
        set={S}
      />
      {diff.length ? (
        <article className="alert">
          <b>Conferir {diff.length} variações</b>
          {diff.map((i) => {
            const n = i.left - (count[i.id] || 0);
            return (
              <div className="line" key={i.id}>
                {label(i)}{" "}
                <b>
                  {n > 0 ? "Faltam" : "Sobram"} {Math.abs(n)}
                </b>
              </div>
            );
          })}
        </article>
      ) : (
        <p className="good">Todas as peças conferem.</p>
      )}
      <button
        className="wide"
        onClick={() => act("contar", { count }, "Contagem salva", "count")}
      >
        Salvar contagem
      </button>
      <h2>Conferência financeira</h2>
      <Payments list={valid(b)} />
      <p>Total vendido · {money(amount(b))}</p>
      <label>
        Valor conferido, incluindo boletos (R$)
        <input
          value={cash}
          inputMode="decimal"
          placeholder="0,00"
          onChange={(e) => C(e.target.value)}
        />
      </label>
      <p>
        {!equal(count, b.count)
          ? "Salve a contagem para encerrar."
          : cash && checked !== amount(b)
            ? "O valor informado difere das vendas."
            : ""}
      </p>
      <button
        className="wide go"
        disabled={
          !!unknown.length ||
          !!diff.length ||
          !equal(count, b.count) ||
          !cash.trim() ||
          checked !== amount(b)
        }
        onClick={() =>
          confirm("Encerrar e devolver o saldo à loja?") &&
          act("fechar", { count, checked }, "Saldo devolvido à loja")
        }
      >
        Encerrar mala
      </button>
      <button
        className="wide"
        onClick={() =>
          confirm(
            "Descartar a contagem e liberar vendas neste mesmo celular?",
          ) && act("reabrir")
        }
      >
        Devolver ao vendedor para corrigir
      </button>
    </>
  );
}
function Payments({ list }) {
  const t = sum(list, (s) => s.amount ?? s.total);
  return (
    <article>
      {methods.map((m) => {
        const v = sum(list, (s) => {
          const partes = s.entrada || [];
          return (
            (s.payment === m
              ? (s.amount ?? s.total) - sum(partes, (p) => p.valor)
              : 0) +
            sum(
              partes.filter(
                (p) => (p.meio === "debito" ? "Cartão" : formas[p.meio]) === m,
              ),
              (p) => p.valor,
            )
          );
        });
        return (
          <div key={m}>
            <div className="line">
              {m}
              <b>{money(v)}</b>
            </div>
            <div className="meter">
              <i style={{ width: (t ? (v / t) * 100 : 0) + "%" }} />
            </div>
          </div>
        );
      })}
    </article>
  );
}
function History({ b, bags, admin, act, clients, begin }) {
  const [q, F] = state("");
  const all = (admin ? (b ? [b] : []) : bags).flatMap((b) =>
    b.sales.map((s) => ({ ...s, items: b.items })),
  );
  const list = all.filter(
    (s) => !s.void && s.client.toLowerCase().includes(q.toLowerCase()),
  );
  if (clients)
    return (
      <>
        <h1>Meus clientes</h1>
        <p>
          Para cadastrar uma ótica, digite o nome ao vender. Aqui aparecem
          clientes de malas abertas e das encerradas nos últimos 30 dias.
        </p>
        <input
          value={q}
          onChange={(e) => F(e.target.value)}
          placeholder="Buscar ótica"
        />
        {[...new Set(list.map((s) => s.client))].map((c) => {
          const sales = list.filter((s) => s.client === c);
          return (
            <details key={c}>
              <summary>
                {c} · {money(sum(sales, (s) => s.total))}
              </summary>
              {begin && (
                <button className="go wide" onClick={() => begin(c)}>
                  Vender para este cliente
                </button>
              )}
              {sales.map((s) => (
                <p key={s.id}>
                  {date(s.at)} · {s.qty} un. · {s.payment} · {money(s.total)}
                </p>
              ))}
            </details>
          );
        })}
      </>
    );
  return (
    <>
      <h1>Vendas externas</h1>
      <p>
        {admin
          ? "Mala selecionada"
          : "Malas abertas ou encerradas nos últimos 30 dias"}
      </p>
      <h2>
        {list.length} vendas · {money(sum(list, (s) => s.total))}
      </h2>
      <Payments list={list} />
      <h2>Histórico</h2>
      {all.map((s) => (
        <details key={s.id}>
          <summary>
            <div className="spacer">
              {s.client}
              <small>
                {date(s.at)} · {s.payment} {s.terms}
              </small>
            </div>
            <span className={s.void ? "warn" : "good"}>
              {s.void ? "Estornada" : money(s.total)}
            </span>
          </summary>
          {s.entrada?.map((p) => (
            <div className="line" key={p.meio}>
              Entrada · {formas[p.meio]} <b>{money(p.valor)}</b>
            </div>
          ))}
          {s.plano && <Parcelas plano={s.plano} />}
          {Object.entries(s.lines).map(([k, n]) => (
            <p key={k}>
              {n} × {label(s.items[k])}
            </p>
          ))}
          <small>
            {s.pending
              ? "Salva no celular · aguarda envio"
              : s.void || "Registrada na loja"}
          </small>
          {admin && !s.void && b.phase === "conferencia" && (
            <button
              className="wide"
              onClick={() => {
                let reason = prompt(
                  "Motivo do estorno (mínimo 4 letras). Reinicia a contagem e não estorna a cobrança externa.",
                );
                if (reason)
                  act(
                    "estornar",
                    { id: s.id, reason },
                    "Venda estornada",
                    "sales",
                  );
              }}
            >
              Estornar registro
            </button>
          )}
        </details>
      ))}
    </>
  );
}
function Report({ api, panel }) {
  const [period, P] = state("1"),
    [f, F] = state("all"),
    [d, D] = state(null),
    [err, E] = state(""),
    [seller, S] = state("all");
  effect(() => {
    let live = true;
    D(null);
    E("");
    S("all");
    api("relatorio", { period, branch: f })
      .then((x) => {
        if (live) D(x);
      })
      .catch((e) => {
        if (live) E(e.message);
      });
    return () => {
      live = false;
    };
  }, [period, f, panel]);
  const a = d?.externo || [],
    v = sum(a, (s) => s.amount),
    by = [...new Set(a.map((s) => s.seller))],
    list = a.filter((s) => seller === "all" || s.seller === seller);
  return (
    <>
      <h1>Desempenho</h1>
      <div className="line">
        <select
          aria-label="Período"
          value={period}
          onChange={(e) => P(e.target.value)}
        >
          <option value="1">Hoje</option>
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
        </select>
        <select
          aria-label="Filial"
          value={f}
          onChange={(e) => F(e.target.value)}
        >
          <option value="all">Todas as lojas</option>
          {[
            ...new Set([...panel.bags, ...panel.staff].map((x) => x.branch)),
          ].map((x) => (
            <option value={x} key={x}>
              {branch(x)}
            </option>
          ))}
        </select>
      </div>
      {!d ? (
        <p>{err || "Calculando…"}</p>
      ) : (
        <>
          <article className="hero">
            Total vendido<strong>{money(v + d.loja)}</strong>
            <div className="meter">
              <i style={{ width: (v ? (100 * v) / (v + d.loja) : 0) + "%" }} />
            </div>
            <div className="line good">
              Externo · {v ? Math.round((v * 100) / (v + d.loja)) : 0}%
              <b>{money(v)}</b>
            </div>
            <div className="line">
              Balcão<b>{money(d.loja)}</b>
            </div>
          </article>
          <h2>Vendas por vendedor</h2>
          {by.map((id) => {
            const l = a.filter((s) => s.seller === id);
            return (
              <button
                className={"wide line " + (seller === id ? "sel" : "")}
                key={id}
                onClick={() => S(seller === id ? "all" : id)}
              >
                {l[0].name} · {sum(l, (s) => s.qty)} un.
                <b>{money(sum(l, (s) => s.amount))}</b>
              </button>
            );
          })}
          <p>
            {seller === "all" ? "Equipe externa" : list[0]?.name} ·{" "}
            {list.length} vendas · {sum(list, (s) => s.qty)} peças
          </p>
          <Payments list={list} />
          <p>
            Valores vendidos por forma de pagamento. A liquidação das cobranças
            é conferida separadamente.
          </p>
        </>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<Boot />);
