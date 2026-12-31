// Testes do convite do portal com um client em memoria: sem rede e sem importar `index.ts`.
//
// Run with: deno test supabase/functions/portal-fornecedor-convite
import { assert, assertEquals, assertNotEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import {
  aceitarConvite,
  criarConvite,
  EMAIL_INTERNO,
  hashDoToken,
  LINK_INVALIDO,
  revogarAcesso,
} from "./acoes.ts";

type Linha = Record<string, unknown>;
type Conta = { id: string; email: string; role: string; last_sign_in_at: string | null; password?: string };

const AGORA = new Date("2027-01-15T12:00:00.000Z");
const COMPRADOR = { id: "comprador-1", email: "compras@empresa.com" };

/**
 * Banco e GoTrue em memoria. Reproduz o que os gatilhos da migration 20270111120000 fazem e a
 * edge depende: recusar e-mail interno, ligar o vinculo a conta `supplier` existente (tirando o
 * link) e ligar os vinculos pendentes quando a conta nasce.
 */
function mundo(semente: { tabelas?: Record<string, Linha[]>; contas?: Conta[] } = {}) {
  const tabelas: Record<string, Linha[]> = {
    sourcing_invitations: [
      { id: "conv-1", tenant_id: "t1", fornecedor_id: "f1", event_id: "ev-1", email_contato: " Vendas@Forn.com " },
    ],
    sourcing_events: [{ id: "ev-1", tenant_id: "t1", status: "published", type: "rfq" }],
    user_tenants: [{ user_id: COMPRADOR.id, tenant_id: "t1" }],
    fornecedor_usuarios: [],
    audit_logs: [],
    ...semente.tabelas,
  };
  const contas: Conta[] = semente.contas ?? [];
  const chamadas = { createUser: 0, updateUser: 0, deleteUser: 0 };
  let seq = 0;
  let papelDaContaNova = "supplier";

  const gatilho = (linha: Linha): string | null => {
    const interno = contas.find((c) =>
      ((linha.ativo && c.email === linha.email) || c.id === linha.user_id) && c.role !== "supplier"
    );
    if (interno) return `portal: ${linha.email} pertence a um usuario interno`;
    if (linha.ativo && !linha.user_id) {
      const conta = contas.find((c) => c.email === linha.email && c.role === "supplier");
      if (conta) Object.assign(linha, { user_id: conta.id, convite_hash: null, convite_expira_em: null });
    }
    return null;
  };

  function from(tabela: string) {
    const filtros: ((l: Linha) => boolean)[] = [];
    let op: "select" | "insert" | "update" | "delete" = "select";
    let dados: Linha = {};
    let limite = Infinity;
    const executar = (): { data: Linha[] | null; error: { message: string } | null } => {
      const linhas = tabelas[tabela];
      if (op === "insert") {
        const nova: Linha = { id: `novo-${++seq}`, user_id: null, aceito_em: null, ...dados };
        if (tabela === "fornecedor_usuarios") {
          const msg = gatilho(nova);
          if (msg) return { data: null, error: { message: msg } };
        }
        linhas.push(nova);
        return { data: [{ ...nova }], error: null };
      }
      const alvo = linhas.filter((l) => filtros.every((f) => f(l))).slice(0, limite);
      if (op === "delete") {
        tabelas[tabela] = linhas.filter((l) => !alvo.includes(l));
        return { data: null, error: null };
      }
      if (op === "update") {
        for (const l of alvo) {
          const nova = { ...l, ...dados };
          if (tabela === "fornecedor_usuarios") {
            const msg = gatilho(nova);
            if (msg) return { data: null, error: { message: msg } };
          }
          Object.assign(l, nova);
        }
      }
      return { data: alvo.map((l) => ({ ...l })), error: null };
    };
    const q = {
      select: () => q,
      insert: (l: Linha) => ((op = "insert"), (dados = l), q),
      update: (l: Linha) => ((op = "update"), (dados = l), q),
      delete: () => ((op = "delete"), q),
      eq: (c: string, v: unknown) => (filtros.push((l) => l[c] === v), q),
      neq: (c: string, v: unknown) => (filtros.push((l) => l[c] !== v), q),
      gt: (c: string, v: string) => (filtros.push((l) => l[c] != null && String(l[c]) > v), q),
      lt: (c: string, v: string) => (filtros.push((l) => l[c] != null && String(l[c]) < v), q),
      not: (c: string, _op: string, _v: null) => (filtros.push((l) => l[c] != null), q),
      limit: (n: number) => ((limite = n), q),
      single: () => Promise.resolve(executar()).then((r) => ({ data: r.data?.[0] ?? null, error: r.error })),
      maybeSingle: () => q.single(),
      then: (ok: (r: ReturnType<typeof executar>) => unknown) => Promise.resolve(executar()).then(ok),
    };
    return q;
  }

  const admin = {
    from,
    auth: {
      admin: {
        createUser: ({ email, password, role }: { email: string; password: string; role: string }) => {
          chamadas.createUser++;
          if (contas.some((c) => c.email === email)) {
            return Promise.resolve({ data: { user: null }, error: { message: "already registered" } });
          }
          assertEquals(role, "supplier");
          const conta = { id: `conta-${++seq}`, email, role: papelDaContaNova, last_sign_in_at: null, password };
          contas.push(conta);
          for (const l of tabelas.fornecedor_usuarios) {
            if (l.email === email && !l.user_id && l.convite_hash) l.user_id = conta.id;
          }
          return Promise.resolve({ data: { user: { ...conta } }, error: null });
        },
        getUserById: (id: string) => {
          const conta = contas.find((c) => c.id === id);
          return Promise.resolve({ data: { user: conta ? { ...conta } : null }, error: null });
        },
        updateUserById: (id: string, patch: { password: string }) => {
          chamadas.updateUser++;
          Object.assign(contas.find((c) => c.id === id)!, patch);
          return Promise.resolve({ error: null });
        },
        deleteUser: (id: string) => {
          chamadas.deleteUser++;
          contas.splice(contas.findIndex((c) => c.id === id), 1);
          return Promise.resolve({ error: null });
        },
      },
    },
  };

  return {
    admin,
    tabelas,
    contas,
    chamadas,
    vinculos: () => tabelas.fornecedor_usuarios,
    contaNasceCom: (papel: string) => (papelDaContaNova = papel),
  };
}

const criar = (m: ReturnType<typeof mundo>, agora = AGORA) => criarConvite(m.admin, COMPRADOR, "conv-1", agora);

Deno.test("criar: grava so o hash, cria a conta supplier e devolve o link", async () => {
  const m = mundo();
  const r = await criar(m);
  assertEquals(r.status, 200);
  assertEquals(r.body.status, "link");
  assertEquals(r.body.email, "vendas@forn.com");
  const [v] = m.vinculos();
  assertEquals(v.convite_hash, await hashDoToken(r.body.token as string));
  assertEquals(v.convite_expira_em, "2027-01-22T12:00:00.000Z");
  assertEquals(v.user_id, m.contas[0].id);
  assertEquals(m.tabelas.audit_logs.length, 1);
  assert(!JSON.stringify(m.tabelas.audit_logs).includes(r.body.token as string));
  assert(!JSON.stringify(v).includes(r.body.token as string));
});

Deno.test("criar de novo antes do aceite troca o link sem criar outra conta", async () => {
  const m = mundo();
  const primeiro = await criar(m);
  const segundo = await criar(m);
  assertNotEquals(primeiro.body.token, segundo.body.token);
  assertEquals(m.chamadas.createUser, 1);
  assertEquals(m.vinculos().length, 1);
  assertEquals((await aceitarConvite(m.admin, primeiro.body.token as string, "senha-nova-1", AGORA)).status, 400);
});

Deno.test("criar: e-mail de usuario interno e' recusado sem criar nada", async () => {
  const m = mundo({ contas: [{ id: "u1", email: "vendas@forn.com", role: "authenticated", last_sign_in_at: null }] });
  const r = await criar(m);
  assertEquals(r, { status: 409, body: { error: EMAIL_INTERNO } });
  assertEquals(m.vinculos().length, 0);
  assertEquals(m.chamadas.createUser, 0);
});

Deno.test("criar: conta que nasce fora do papel supplier e' apagada junto com o vinculo", async () => {
  const m = mundo();
  m.contaNasceCom("authenticated");
  const r = await criar(m);
  assertEquals(r.status, 409);
  assertEquals(m.chamadas.deleteUser, 1);
  assertEquals(m.vinculos().length, 0);
});

Deno.test("criar: comprador de outra empresa e' recusado", async () => {
  const m = mundo({ tabelas: { user_tenants: [{ user_id: COMPRADOR.id, tenant_id: "outra" }] } });
  assertEquals((await criar(m)).status, 403);
  assertEquals(m.vinculos().length, 0);
});

Deno.test("criar: rascunho, cancelado e leilao nao geram acesso", async () => {
  for (const evento of [{ status: "draft" }, { status: "cancelled" }, { type: "auction" }]) {
    const m = mundo({
      tabelas: { sourcing_events: [{ id: "ev-1", tenant_id: "t1", status: "published", type: "rfq", ...evento }] },
    });
    assertEquals((await criar(m)).status, 409, JSON.stringify(evento));
    assertEquals(m.vinculos().length, 0);
  }
});

Deno.test("criar: conta ja usada nao ganha link", async () => {
  const m = mundo({
    contas: [{ id: "c1", email: "vendas@forn.com", role: "supplier", last_sign_in_at: "2027-01-01T00:00:00Z" }],
  });
  const r = await criar(m);
  assertEquals(r.body.status, "ja_tem_acesso");
  assertEquals("token" in r.body, false);
  assertEquals(m.vinculos()[0].convite_hash, null);
  assertEquals(m.chamadas.createUser, 0);
});

Deno.test("criar: conta existente que nunca definiu senha recebe link", async () => {
  const m = mundo({ contas: [{ id: "c1", email: "vendas@forn.com", role: "supplier", last_sign_in_at: null }] });
  const r = await criar(m);
  assertEquals(r.body.status, "link");
  assertEquals(m.vinculos()[0].convite_hash, await hashDoToken(r.body.token as string));
});

Deno.test("aceitar: define a senha uma vez so", async () => {
  const m = mundo();
  const token = (await criar(m)).body.token as string;
  const r = await aceitarConvite(m.admin, token, "senha-nova-1", AGORA);
  assertEquals(r, { status: 200, body: { status: "ok", email: "vendas@forn.com" } });
  assertEquals(m.contas[0].password, "senha-nova-1");
  assertEquals(await aceitarConvite(m.admin, token, "outra-senha-2", AGORA), {
    status: 400,
    body: { error: LINK_INVALIDO },
  });
  assertEquals(m.contas[0].password, "senha-nova-1");
});

Deno.test("aceitar: link vencido, desconhecido ou revogado nao define senha", async () => {
  const m = mundo();
  const token = (await criar(m)).body.token as string;
  const depois = new Date(AGORA.getTime() + 8 * 24 * 60 * 60 * 1000);
  assertEquals((await aceitarConvite(m.admin, token, "senha-nova-1", depois)).status, 400);
  assertEquals((await aceitarConvite(m.admin, "t".repeat(43), "senha-nova-1", AGORA)).status, 400);
  m.vinculos()[0].ativo = false;
  assertEquals((await aceitarConvite(m.admin, token, "senha-nova-1", AGORA)).status, 400);
  assertEquals(m.chamadas.updateUser, 0);
});

Deno.test("aceitar: segundo link da mesma conta nao troca a senha", async () => {
  const m = mundo();
  const token = (await criar(m)).body.token as string;
  m.vinculos().push({
    id: "outro",
    user_id: m.contas[0].id,
    email: "vendas@forn.com",
    ativo: true,
    aceito_em: "2027-01-10T00:00:00.000Z",
    convite_hash: null,
  });
  const r = await aceitarConvite(m.admin, token, "senha-nova-1", AGORA);
  assertEquals(r.body.status, "ja_tem_senha");
  assertEquals(m.chamadas.updateUser, 0);
});

Deno.test("conta ligada tambem a outra empresa: o link nao define a senha", async () => {
  // link emitido antes de a outra empresa ligar o mesmo e-mail
  const m = mundo();
  const token = (await criar(m)).body.token as string;
  m.vinculos().push({
    id: "de-fora",
    tenant_id: "outra",
    user_id: m.contas[0].id,
    email: "vendas@forn.com",
    ativo: true,
    aceito_em: null,
    convite_hash: null,
  });
  assertEquals((await aceitarConvite(m.admin, token, "senha-nova-1", AGORA)).body.status, "ja_tem_senha");
  assertEquals(m.chamadas.updateUser, 0);

  // e nao se emite link novo para ela
  const r = await criar(mundo({
    contas: [{ id: "c1", email: "vendas@forn.com", role: "supplier", last_sign_in_at: null }],
    tabelas: {
      fornecedor_usuarios: [{
        id: "de-fora",
        tenant_id: "outra",
        fornecedor_id: "f9",
        user_id: "c1",
        email: "vendas@forn.com",
        ativo: true,
        aceito_em: null,
      }],
    },
  }));
  assertEquals(r.body.status, "ja_tem_acesso");
  assertEquals("token" in r.body, false);
});

Deno.test("criar: falha ao reconvidar mantem revogado o acesso que estava revogado", async () => {
  const m = mundo({
    contas: [{ id: "c1", email: "vendas@forn.com", role: "supplier", last_sign_in_at: null }],
    tabelas: {
      fornecedor_usuarios: [{
        id: "v1",
        tenant_id: "t1",
        fornecedor_id: "f1",
        user_id: "c1",
        email: "vendas@forn.com",
        ativo: false,
        aceito_em: "2027-01-01T00:00:00.000Z",
        convite_hash: null,
      }],
    },
  });
  m.admin.auth.admin.getUserById = () => Promise.resolve({ data: { user: null }, error: null });
  assertEquals((await criar(m)).status, 500);
  assertEquals(m.vinculos()[0].ativo, false);
  assertEquals(m.vinculos()[0].convite_hash, null);
});

Deno.test("aceitar: nunca define senha de conta que nao e' supplier", async () => {
  const m = mundo();
  const token = (await criar(m)).body.token as string;
  m.contas[0].role = "authenticated";
  const r = await aceitarConvite(m.admin, token, "senha-nova-1", AGORA);
  assert(r.status >= 400);
  assertEquals(m.chamadas.updateUser, 0);
});

Deno.test("aceitar: falha do Auth devolve o link para nova tentativa", async () => {
  const m = mundo();
  const token = (await criar(m)).body.token as string;
  m.admin.auth.admin.updateUserById = () =>
    Promise.resolve({ error: { code: "weak_password", message: "weak" } as unknown as null });
  assertEquals((await aceitarConvite(m.admin, token, "12345678", AGORA)).status, 400);
  assertEquals(m.vinculos()[0].convite_hash, await hashDoToken(token));
  assertEquals(m.vinculos()[0].aceito_em, null);
});

Deno.test("revogar: apaga o nunca aceito e desativa o aceito", async () => {
  const m = mundo();
  await criar(m);
  assertEquals((await revogarAcesso(m.admin, COMPRADOR, m.vinculos()[0].id as string)).status, 200);
  assertEquals(m.vinculos().length, 0);

  const n = mundo();
  const token = (await criar(n)).body.token as string;
  await aceitarConvite(n.admin, token, "senha-nova-1", AGORA);
  assertEquals((await revogarAcesso(n.admin, COMPRADOR, n.vinculos()[0].id as string)).status, 200);
  assertEquals(n.vinculos()[0].ativo, false);
  assertEquals(n.tabelas.audit_logs.map((l) => l.action_type), ["create", "block"]);
});

Deno.test("revogar: outra empresa e acesso inexistente sao recusados", async () => {
  const m = mundo({
    tabelas: {
      fornecedor_usuarios: [{ id: "v9", tenant_id: "outra", fornecedor_id: "f9", email: "x@y.com", aceito_em: null }],
    },
  });
  assertEquals((await revogarAcesso(m.admin, COMPRADOR, "v9")).status, 403);
  assertEquals((await revogarAcesso(m.admin, COMPRADOR, "nao-existe")).status, 404);
  assertEquals(m.vinculos().length, 1);
});
