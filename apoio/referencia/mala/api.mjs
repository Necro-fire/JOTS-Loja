import { device, online } from "./core.mjs";
const client = __DEMO__
  ? null
  : () => import("../src/integrations/supabase/client").then((m) => m.supabase);
export async function session() {
  if (__DEMO__) return "demo";
  return (await (await client()).auth.getSession()).data.session?.user.id;
}
export async function login(cpf, password) {
  const c = await client();
  const { data, error } = await c.functions.invoke("auth-api", {
    body: { action: "login", cpf: cpf.replace(/\D/g, ""), password },
  });
  if (error || !data?.session)
    throw Error(data?.error || "Verifique o CPF, a senha e a conexão.");
  if ((await c.auth.setSession(data.session)).error)
    throw Error("Erro na sessão.");
  location.reload();
}
export async function logout() {
  await (await client()).auth.signOut({ scope: "local" });
  location.reload();
}
export async function rpc(user, admin, op, p = {}) {
  if (!online()) throw Error("Conecte-se para continuar.");
  if (__DEMO__) return (await import("./sim.mjs")).simulate(admin, op, p);
  if (user !== (await session()))
    throw Error("Entre novamente com o mesmo CPF para sincronizar.");
  const { data, error } = await (await client())
    .rpc(
      [
        "buscarCliente",
        "novoCliente",
        "limite",
        "titulos",
        "emitir",
        "pagar",
        "aberto",
        "desfazer",
        "vincular",
      ].includes(op)
        ? "jots_financeiro_v6"
        : "jots_mala_v1",
      { op, p: { ...p, device: device() } },
    )
    .abortSignal(
      AbortSignal.timeout
        ? AbortSignal.timeout(14000)
        : new AbortController().signal,
    );
  if (error)
    throw Error(error.message || "Não houve resposta. Atualize a mala.");
  return data;
}
