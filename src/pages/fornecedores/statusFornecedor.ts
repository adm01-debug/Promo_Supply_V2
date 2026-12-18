/**
 * Status do fornecedor: regras puras da tela.
 *
 * O CHECK da tabela e
 * `fornecedores_status_check: status = ANY (ARRAY['ativo','inativo','bloqueado','pendente'])`,
 * e a coluna ja chega adaptada em `LegacyFornecedor.status`
 * (`src/pages/fornecedores/fornecedorHelpers.ts:31`). A tela, porem, tratava o
 * status como binario: o menu da linha so escolhia entre 'ativo' e 'inativo'
 * (`Fornecedores.tsx:128`), entao um fornecedor BLOQUEADO virava 'ativo' num
 * clique, sem aviso, e nao havia como bloquear nem marcar como pendente.
 *
 * Quem some da compra quando nao esta 'ativo': lista de convite de RFx
 * (`src/hooks/useSourcingWorkflow.ts`), ranking, comparador de precos, alertas e
 * insights do painel — todos filtram `.eq('status','ativo')`.
 */

export const STATUS_FORNECEDOR = ['ativo', 'inativo', 'bloqueado', 'pendente'] as const;

export type StatusFornecedor = (typeof STATUS_FORNECEDOR)[number];

export const ROTULO_STATUS_FORNECEDOR: Record<StatusFornecedor, string> = {
  ativo: 'Ativo',
  inativo: 'Inativo',
  bloqueado: 'Bloqueado',
  pendente: 'Pendente',
};

/** Classe do badge por status; mesma linguagem visual dos outros badges da tela. */
export const CLASSE_STATUS_FORNECEDOR: Record<StatusFornecedor, string> = {
  ativo: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  inativo: 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20',
  bloqueado: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
  pendente: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
};

/** O que cada item do menu faz, na voz de quem clica. */
export const ACAO_PARA_STATUS: Record<StatusFornecedor, string> = {
  ativo: 'Ativar fornecedor',
  inativo: 'Desativar fornecedor',
  bloqueado: 'Bloquear fornecedor',
  pendente: 'Marcar como pendente',
};

export function ehStatusFornecedor(valor: unknown): valor is StatusFornecedor {
  return typeof valor === 'string' && (STATUS_FORNECEDOR as readonly string[]).includes(valor);
}

export function rotuloStatusFornecedor(status?: string | null): string {
  if (ehStatusFornecedor(status)) return ROTULO_STATUS_FORNECEDOR[status];
  return status ? String(status) : ROTULO_STATUS_FORNECEDOR.pendente;
}

/** Destinos que o menu oferece: todos menos o status atual. */
export function destinosDeStatus(atual?: string | null): StatusFornecedor[] {
  return STATUS_FORNECEDOR.filter((s) => s !== atual);
}

/**
 * Sair de 'bloqueado' e decisao de negocio, nao clique de lista: bloqueio existe
 * para impedir compra daquele fornecedor, e desbloquear sem confirmar foi
 * justamente o que a tela fazia antes.
 */
export function exigeConfirmacao(atual: string | null | undefined, destino: StatusFornecedor): boolean {
  return atual === 'bloqueado' && destino !== 'bloqueado';
}

/** Texto do aviso ao tirar o bloqueio, com o nome do fornecedor. */
export function avisoDeDesbloqueio(nome: string, destino: StatusFornecedor): string {
  return `${nome} está bloqueado. Ao mudar para "${ROTULO_STATUS_FORNECEDOR[destino]}" ele volta a aparecer nas cotações, nos convites de RFx e no ranking de fornecedores.`;
}

/** Sentinela do filtro de status na tela; nao e valor do CHECK. */
export const STATUS_FILTRO_TODOS = 'todos';

/** Valor a mandar ao hook: `undefined` quando o filtro esta em "todos". */
export function statusParaConsulta(filtro: string): string | undefined {
  return filtro === STATUS_FILTRO_TODOS ? undefined : filtro;
}
