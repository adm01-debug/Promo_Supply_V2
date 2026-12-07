/**
 * Trilha de provisionamento SCIM (public.scim_provisioning_log).
 *
 * O IdP cria, desativa e apaga usuarios por aqui; sem esta linha nenhum admin
 * enxerga o que aconteceu (tela /admin/scim-log). A trilha e' melhor-esforco:
 * falhar ao gravar NUNCA pode desfazer nem mudar a resposta do provisionamento.
 */
import { timingSafeEqualStr } from "../_shared/security.ts";

export type ScimOperacao = "create" | "update" | "deactivate" | "activate" | "delete";

export interface ScimLogEntrada {
  tenant_id: string;
  operation: ScimOperacao;
  target_email: string | null;
  status: "success" | "error";
  error_message: string | null;
  payload: Record<string, unknown> | null;
}

/**
 * Empresa dona do token recebido, pelo hash em sso_configurations. O token
 * global legado (SCIM_BEARER_TOKEN) nao pertence a nenhuma empresa: devolve
 * null e a linha nao e' gravada (tenant_id e' NOT NULL).
 */
export function tenantDoToken(
  configs: ReadonlyArray<{ tenant_id?: unknown; scim_token_hash?: unknown }>,
  tokenHash: string,
): string | null {
  const achada = configs.find(
    (c) =>
      typeof c.scim_token_hash === "string" && c.scim_token_hash.length > 0 &&
      timingSafeEqualStr(c.scim_token_hash, tokenHash),
  );
  return typeof achada?.tenant_id === "string" && achada.tenant_id.length > 0 ? achada.tenant_id : null;
}

/** PATCH: `active` explicito vira desativacao/reativacao; o resto e' atualizacao. */
export function operacaoDoPatch(activeUpdate: boolean | undefined): ScimOperacao {
  if (activeUpdate === undefined) return "update";
  return activeUpdate ? "activate" : "deactivate";
}

/** Mensagem curta e sem quebra: cabe numa coluna de tela e nao vaza objeto. */
export function mensagemDeErro(error: unknown): string {
  const msg = error instanceof Error ? error.message : typeof error === "string" ? error : "erro desconhecido";
  return msg.slice(0, 500);
}

export interface ScimLogEscritor {
  from(tabela: string): {
    insert(valor: ScimLogEntrada): PromiseLike<{ error: { message: string } | null }>;
  };
}

/** Grava a linha; qualquer falha vira console.error e nunca propaga. */
export async function registrarProvisionamento(
  cliente: ScimLogEscritor,
  entrada: ScimLogEntrada | null,
): Promise<void> {
  if (!entrada) return;
  try {
    const { error } = await cliente.from("scim_provisioning_log").insert(entrada);
    if (error) console.error("SCIM log: falha ao gravar trilha:", error.message);
  } catch (e) {
    console.error("SCIM log: falha ao gravar trilha:", e);
  }
}
