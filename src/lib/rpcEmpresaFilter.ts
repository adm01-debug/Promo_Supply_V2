/**
 * QA-014: chama uma RPC de KPI passando o recorte por empresa, tolerando o
 * estado em que a migration ainda não foi aplicada.
 *
 * Por que isso existe: as seis RPCs de indicador ganharam
 * `p_empresa_ids uuid[] DEFAULT NULL` na migration
 * `20261201220000_kpis_recortam_por_empresa.sql`. A ordem obrigatória do repo é
 * "arquivo → PR → merge → deploy do código → apply" (AGENTS.md, seção Banco), e
 * o apply em produção é manual e aprovado pelo dono. Entre o deploy do front e o
 * apply existe uma janela em que a função em produção **não tem** o parâmetro:
 * nessa janela o PostgREST responde `PGRST202` ("Could not find the function …
 * in the schema cache") e o painel inteiro quebraria.
 *
 * Então: tenta com o recorte; se e somente se a resposta for esse erro de
 * assinatura, repete sem o parâmetro. Nessa segunda tentativa o número volta a
 * ser o do grupo inteiro — igual ao de hoje, que é o defeito — e o chamador
 * recebe `recorteAplicado: false` para poder avisar na tela em vez de mentir.
 *
 * Qualquer outro erro (permissão, rede, 42501) sobe sem retry: silenciar isso
 * esconderia falha real atrás de um número plausível.
 */

/** Código do PostgREST para "função com essa assinatura não existe". */
export const ERRO_ASSINATURA_RPC = "PGRST202";

export interface RespostaRpc<T> {
  data: T | null;
  error: { code?: string; message?: string } | null;
}

export interface ResultadoRpcEmpresa<T> {
  data: T | null;
  error: { code?: string; message?: string } | null;
  /** `false` quando a chamada caiu no formato antigo, sem o recorte por empresa. */
  recorteAplicado: boolean;
}

/**
 * `true` quando o erro é de assinatura ausente (migration não aplicada), caso em
 * que vale repetir sem o parâmetro novo.
 */
export const eErroDeAssinatura = (error: { code?: string; message?: string } | null): boolean => {
  if (!error) return false;
  if (error.code === ERRO_ASSINATURA_RPC) return true;
  const msg = (error.message ?? "").toLowerCase();
  // O PostgREST mudou o texto entre versões; o código é o sinal principal, a
  // mensagem é a rede de segurança.
  return (
    msg.includes("could not find the function") ||
    msg.includes("does not exist") ||
    msg.includes("could not choose the best candidate function")
  );
};

/**
 * Normaliza a lista de empresas: `undefined` quando não há recorte a aplicar.
 * Lista vazia também vira `undefined` — mandar `{}` ao Postgres faria
 * `tenant_id = ANY('{}')` e devolveria zero em tudo.
 */
export const normalizarEmpresaIds = (
  empresaIds: readonly string[] | null | undefined,
): string[] | undefined => (empresaIds && empresaIds.length > 0 ? [...empresaIds] : undefined);

/**
 * Executa `chamar(params)`, incluindo `p_empresa_ids` quando houver recorte.
 *
 * `chamar` recebe o objeto de parâmetros final e devolve a resposta do Supabase.
 */
export async function chamarRpcComEmpresas<T, P extends Record<string, unknown>>(
  chamar: (params: P & { p_empresa_ids?: string[] }) => Promise<RespostaRpc<T>>,
  params: P,
  empresaIds: readonly string[] | null | undefined,
): Promise<ResultadoRpcEmpresa<T>> {
  const recorte = normalizarEmpresaIds(empresaIds);
  if (!recorte) {
    const resposta = await chamar(params);
    // Sem empresa selecionada, "grupo inteiro" é o resultado correto.
    return { ...resposta, recorteAplicado: true };
  }

  const comRecorte = await chamar({ ...params, p_empresa_ids: recorte });
  if (!comRecorte.error) return { ...comRecorte, recorteAplicado: true };
  if (!eErroDeAssinatura(comRecorte.error)) return { ...comRecorte, recorteAplicado: true };

  const semRecorte = await chamar(params);
  return { ...semRecorte, recorteAplicado: false };
}
