// Regras do convite do portal do fornecedor, sem `Deno.serve` para testar sem rede.
//
// `admin` e' o client com service_role: a RLS nao vale aqui, entao a empresa do chamador e'
// conferida em cada acao. O token do link so existe na resposta; no banco fica o SHA-256.

// deno-lint-ignore no-explicit-any
export type Admin = any;

export interface Chamador {
  id: string;
  email: string | null;
}

export interface Resposta {
  status: number;
  body: Record<string, unknown>;
}

export const VALIDADE_MS = 7 * 24 * 60 * 60 * 1000;
export const LINK_INVALIDO = "Link inválido ou expirado. Peça um novo link ao comprador.";
export const EMAIL_INTERNO =
  "Este e-mail pertence a um usuário interno. Use no convite um e-mail do fornecedor.";

const erro = (status: number, error: string): Resposta => ({ status, body: { error } });
const falha = (onde: string, e?: { message?: string } | null): Resposta => {
  console.error(`portal-fornecedor-convite: ${onde}`, { mensagem: e?.message });
  return erro(500, "Não foi possível concluir a operação. Tente novamente.");
};
/** Recusa do gatilho `guard_fornecedor_usuario_conta` (e-mail ou conta interna). */
const recusaDoGatilho = (e: { message?: string }) => String(e.message ?? "").startsWith("portal:");

export function novoSegredo(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function hashDoToken(token: string): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** `null` = nao deu para verificar (o chamador recusa). */
export async function ehCompras(admin: Admin, userId: string): Promise<boolean | null> {
  for (const papel of ["admin", "coordinator", "buyer"]) {
    const { data, error } = await admin.rpc("has_role", { _user_id: userId, _role: papel });
    if (error) return null;
    if (data === true) return true;
  }
  return false;
}

async function exigirEmpresa(admin: Admin, userId: string, tenantId: string): Promise<Resposta | null> {
  const { data, error } = await admin
    .from("user_tenants")
    .select("tenant_id")
    .eq("user_id", userId)
    .eq("tenant_id", tenantId)
    .limit(1);
  if (error) return falha("user_tenants", error);
  return (data ?? []).length > 0 ? null : erro(403, "Este convite é de outra empresa.");
}

async function auditar(
  admin: Admin,
  chamador: Chamador,
  d: { acao: "create" | "delete" | "block"; descricao: string; tenantId: string; fornecedorId: string; vinculoId: string; email: string },
): Promise<void> {
  const { error } = await admin.from("audit_logs").insert({
    user_id: chamador.id,
    user_email: chamador.email,
    action_type: d.acao,
    entity_type: "fornecedor",
    entity_id: d.fornecedorId,
    entity_description: d.descricao,
    metadata: { origem: "portal-fornecedor-convite", vinculo_id: d.vinculoId, email_convidado: d.email },
    tenant_id: d.tenantId,
  });
  if (error) console.error("portal-fornecedor-convite: falha ao auditar", { vinculo: d.vinculoId, mensagem: error.message });
}

/**
 * A senha da conta so sai do link enquanto nada mais depende dela: com vinculo de outra empresa
 * (ou ja aceito), quem define a senha e' o dono do e-mail, por "Esqueci minha senha".
 */
const outraEmpresa = (vinculos: { tenant_id: string }[], tenantId: string) =>
  vinculos.some((v) => v.tenant_id !== tenantId);

/**
 * Gera o link de acesso do convite. Grava o vinculo ANTES de criar a conta: e' o convite pendente
 * que faz a conta nascer `supplier` (contrato da migration 20270111120000). Conta ja em uso, ou
 * ligada tambem a outra empresa, nao ganha link: ele trocaria a senha dela.
 */
export async function criarConvite(
  admin: Admin,
  chamador: Chamador,
  invitationId: string,
  agora = new Date(),
): Promise<Resposta> {
  const { data: convite, error: e1 } = await admin
    .from("sourcing_invitations")
    .select("id, tenant_id, fornecedor_id, event_id, email_contato")
    .eq("id", invitationId)
    .maybeSingle();
  if (e1) return falha("ler convite", e1);
  if (!convite) return erro(404, "Convite não encontrado.");
  const recusa = await exigirEmpresa(admin, chamador.id, convite.tenant_id);
  if (recusa) return recusa;

  const { data: evento, error: e2 } = await admin
    .from("sourcing_events")
    .select("status, type")
    .eq("id", convite.event_id)
    .eq("tenant_id", convite.tenant_id)
    .maybeSingle();
  if (e2 || !evento) return falha("ler processo", e2);
  if (evento.status === "draft") return erro(409, "Publique o processo antes de gerar o acesso.");
  if (evento.status === "cancelled") return erro(409, "O processo foi cancelado.");
  if (evento.type === "auction") return erro(409, "O portal ainda não atende leilão reverso.");

  const email = String(convite.email_contato ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return erro(409, "O convite não tem um e-mail válido.");

  const { data: atual, error: e3 } = await admin
    .from("fornecedor_usuarios")
    .select("id, tenant_id, ativo")
    .eq("fornecedor_id", convite.fornecedor_id)
    .eq("email", email)
    .maybeSingle();
  if (e3) return falha("ler vinculo", e3);
  if (atual && atual.tenant_id !== convite.tenant_id) {
    return erro(409, "Este e-mail já tem acesso a este fornecedor por outra empresa.");
  }

  const token = novoSegredo();
  const hash = await hashDoToken(token);
  const expira = new Date(agora.getTime() + VALIDADE_MS).toISOString();
  const dados = { ativo: true, convite_hash: hash, convite_expira_em: expira, convidado_por: chamador.id };
  const gravacao = atual
    ? admin.from("fornecedor_usuarios").update(dados).eq("id", atual.id)
    : admin.from("fornecedor_usuarios").insert({
      ...dados,
      tenant_id: convite.tenant_id,
      fornecedor_id: convite.fornecedor_id,
      email,
    });
  const { data: vinculo, error: e4 } = await gravacao.select("id, user_id").single();
  if (e4) return recusaDoGatilho(e4) ? erro(409, EMAIL_INTERNO) : falha("gravar vinculo", e4);

  /** Nada de link pendente sobrando quando a operacao nao termina. */
  const desfazer = async () => {
    const { error } = atual
      ? await admin
        .from("fornecedor_usuarios")
        // Falha nao pode deixar reativado um acesso que estava revogado.
        .update({ ativo: atual.ativo, convite_hash: null, convite_expira_em: null })
        .eq("id", vinculo.id)
      : await admin.from("fornecedor_usuarios").delete().eq("id", vinculo.id);
    if (error) console.error("portal-fornecedor-convite: falha ao desfazer", { vinculo: vinculo.id, mensagem: error.message });
  };

  let userId: string | null = vinculo.user_id;
  let contaNova = false;
  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      email_confirm: true,
      password: novoSegredo(),
      role: "supplier",
    });
    if (error || !data?.user) {
      await desfazer();
      console.error("portal-fornecedor-convite: createUser", { mensagem: error?.message });
      return erro(409, "Não foi possível criar a conta deste e-mail.");
    }
    userId = data.user.id as string;
    contaNova = true;
  }

  const { data: conta, error: e5 } = await admin.auth.admin.getUserById(userId);
  if (e5 || !conta?.user) {
    await desfazer();
    return falha("ler conta", e5);
  }
  if (conta.user.role !== "supplier") {
    // Conta que nao nasceu no papel do portal teria acesso interno: apaga.
    if (contaNova) await admin.auth.admin.deleteUser(userId);
    await desfazer();
    return erro(409, EMAIL_INTERNO);
  }

  const { data: daConta, error: e6 } = await admin
    .from("fornecedor_usuarios")
    .select("tenant_id, aceito_em")
    .eq("user_id", userId);
  if (e6) {
    await desfazer();
    return falha("ler aceites", e6);
  }
  const emUso = (daConta ?? []).some((v: { aceito_em: string | null }) => v.aceito_em) ||
    outraEmpresa(daConta ?? [], convite.tenant_id) || Boolean(conta.user.last_sign_in_at);

  // O gatilho tira o link quando liga o vinculo a uma conta existente; conta que nunca foi usada
  // precisa dele para definir a senha.
  const { error: e7 } = await admin
    .from("fornecedor_usuarios")
    .update(
      emUso
        ? { user_id: userId, convite_hash: null, convite_expira_em: null }
        : { user_id: userId, convite_hash: hash, convite_expira_em: expira },
    )
    .eq("id", vinculo.id);
  if (e7) {
    await desfazer();
    return falha("ligar conta", e7);
  }

  await auditar(admin, chamador, {
    acao: "create",
    descricao: emUso ? "Acesso ao portal liberado para conta existente" : "Link de acesso ao portal gerado",
    tenantId: convite.tenant_id,
    fornecedorId: convite.fornecedor_id,
    vinculoId: vinculo.id,
    email,
  });

  return {
    status: 200,
    body: emUso
      ? { status: "ja_tem_acesso", vinculo_id: vinculo.id, email }
      : { status: "link", vinculo_id: vinculo.id, email, token, expira_em: expira },
  };
}

/** Anonimo: troca o token de uso unico pela senha da conta do portal. */
export async function aceitarConvite(
  admin: Admin,
  token: string,
  senha: string,
  agora = new Date(),
): Promise<Resposta> {
  const hash = await hashDoToken(token);
  const agoraIso = agora.toISOString();
  // Consumo atomico: de dois pedidos com o mesmo link, so um leva a linha.
  const { data: vinculo, error } = await admin
    .from("fornecedor_usuarios")
    .update({ convite_hash: null, aceito_em: agoraIso })
    .eq("convite_hash", hash)
    .eq("ativo", true)
    .gt("convite_expira_em", agoraIso)
    .select("id, tenant_id, user_id, email")
    .maybeSingle();
  if (error) return recusaDoGatilho(error) ? erro(400, LINK_INVALIDO) : falha("consumir link", error);
  if (!vinculo) return erro(400, LINK_INVALIDO);

  const devolver = async () => {
    const { error: e } = await admin
      .from("fornecedor_usuarios")
      .update({ convite_hash: hash, aceito_em: null })
      .eq("id", vinculo.id);
    if (e) console.error("portal-fornecedor-convite: falha ao devolver link", { vinculo: vinculo.id, mensagem: e.message });
  };

  if (!vinculo.user_id) {
    await devolver();
    return erro(400, LINK_INVALIDO);
  }
  const { data: conta, error: e2 } = await admin.auth.admin.getUserById(vinculo.user_id);
  if (e2 || !conta?.user) {
    await devolver();
    return falha("ler conta", e2);
  }
  // Nunca define senha de conta que nao seja do portal.
  if (conta.user.role !== "supplier") return erro(403, LINK_INVALIDO);

  const { data: outros, error: e3 } = await admin
    .from("fornecedor_usuarios")
    .select("tenant_id, aceito_em")
    .eq("user_id", vinculo.user_id)
    .neq("id", vinculo.id);
  if (e3) {
    await devolver();
    return falha("ler aceites", e3);
  }
  // So conta o aceite anterior a este: de dois links aceitos juntos, um ainda define a senha.
  const jaAceito = (outros ?? []).some((v: { aceito_em: string | null }) =>
    v.aceito_em && Date.parse(v.aceito_em) < agora.getTime()
  );
  if (jaAceito || outraEmpresa(outros ?? [], vinculo.tenant_id) || conta.user.last_sign_in_at) {
    return { status: 200, body: { status: "ja_tem_senha", email: vinculo.email } };
  }

  const { error: e4 } = await admin.auth.admin.updateUserById(vinculo.user_id, { password: senha });
  if (e4) {
    await devolver();
    return e4.code === "weak_password"
      ? erro(400, "Senha fraca. Escolha uma senha mais difícil de adivinhar.")
      : falha("definir senha", e4);
  }
  return { status: 200, body: { status: "ok", email: vinculo.email } };
}

/** Vinculo nunca aceito e' apagado; aceito e' desativado. A conta continua `supplier`. */
export async function revogarAcesso(admin: Admin, chamador: Chamador, vinculoId: string): Promise<Resposta> {
  const { data: vinculo, error } = await admin
    .from("fornecedor_usuarios")
    .select("id, tenant_id, fornecedor_id, email, aceito_em")
    .eq("id", vinculoId)
    .maybeSingle();
  if (error) return falha("ler vinculo", error);
  if (!vinculo) return erro(404, "Acesso não encontrado.");
  const recusa = await exigirEmpresa(admin, chamador.id, vinculo.tenant_id);
  if (recusa) return recusa;

  const apagar = !vinculo.aceito_em;
  const { error: e2 } = apagar
    ? await admin.from("fornecedor_usuarios").delete().eq("id", vinculo.id)
    : await admin
      .from("fornecedor_usuarios")
      .update({ ativo: false, convite_hash: null, convite_expira_em: null })
      .eq("id", vinculo.id);
  if (e2) return falha("revogar", e2);

  await auditar(admin, chamador, {
    acao: apagar ? "delete" : "block",
    descricao: "Acesso ao portal revogado",
    tenantId: vinculo.tenant_id,
    fornecedorId: vinculo.fornecedor_id,
    vinculoId: vinculo.id,
    email: vinculo.email,
  });
  return { status: 200, body: { status: "revogado" } };
}
