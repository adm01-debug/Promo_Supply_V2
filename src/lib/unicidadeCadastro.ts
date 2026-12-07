// `fornecedores.cnpj`, `fornecedores.codigo` e `cost_centers.code` sao unicos POR EMPRESA
// no banco (indices `uq_fornecedores_tenant_cnpj`, `uq_fornecedores_tenant_codigo` e
// `uq_cost_centers_tenant_code`, todos `(tenant_id, coluna)`; as constraints globais
// `*_key` foram removidas pela migration 20261126180000). A RLS destas tabelas, porem,
// e por GRUPO: a tela enxerga o registro das outras empresas do grupo. Por isso a
// pre-checagem tem de filtrar a empresa, senao acusa duplicado que o banco aceita.
// Aqui ficam (a) a normalizacao usada na pre-checagem e (b) a traducao do 23505 em
// frase de negocio.

export function somenteDigitos(valor: string | null | undefined): string {
  return (valor ?? '').replace(/\D/g, '');
}

interface ErroBanco {
  code?: string;
  message?: string;
  details?: string;
}

function lerErro(error: unknown): ErroBanco {
  if (error instanceof Error) return { message: error.message };
  if (error && typeof error === 'object') {
    const e = error as ErroBanco;
    return { code: e.code, message: e.message, details: e.details };
  }
  return {};
}

function textoDoErro(error: unknown): string {
  const e = lerErro(error);
  return `${e.message ?? ''} ${e.details ?? ''}`;
}

export const MENSAGEM_CHAVE_DUPLICADA =
  'Este valor já existe em outro registro desta empresa. Cada valor só pode ser cadastrado uma vez por empresa: informe outro.';

/**
 * QA J9-04: o texto antigo dizia "Cada CNPJ so pode existir uma vez no sistema",
 * o que nao e verdade: o indice unico e `uq_fornecedores_tenant_cnpj
 * (tenant_id, cnpj)`, por EMPRESA. A frase mandava o usuario desistir de um
 * cadastro que o banco aceita.
 *
 * A razao social so entra na mensagem quando o duplicado e da PROPRIA empresa --
 * quem chama faz o recorte por `tenant_id`. Sem nome, a mensagem nao insinua de
 * quem e o cadastro.
 */
export function mensagemCnpjJaCadastrado(razaoSocial?: string | null): string {
  const nome = (razaoSocial ?? '').trim();
  return nome
    ? `O CNPJ informado já está no fornecedor "${nome}" desta empresa.`
    : 'O CNPJ informado já está cadastrado em outro fornecedor desta empresa.';
}

export function mensagemCodigoFornecedorJaCadastrado(): string {
  return 'Não foi possível gerar um código único para o fornecedor: o código gerado já existe. Tente cadastrar novamente.';
}

export function mensagemCodigoCentroCustoJaCadastrado(codigo: string, nome?: string | null): string {
  const nomeLimpo = (nome ?? '').trim();
  return nomeLimpo
    ? `O código "${codigo}" já é usado pelo centro de custo "${nomeLimpo}" desta empresa. O código só pode existir uma vez por empresa: escolha outro.`
    : `O código "${codigo}" já é usado por outro centro de custo desta empresa. O código só pode existir uma vez por empresa: escolha outro.`;
}

export function mensagemDuplicidadeFornecedor(error: unknown): string | null {
  if (lerErro(error).code !== '23505') return null;
  const texto = textoDoErro(error);
  if (texto.includes('uq_fornecedores_tenant_cnpj') || /\bcnpj\)=/.test(texto)) {
    return mensagemCnpjJaCadastrado();
  }
  if (texto.includes('uq_fornecedores_tenant_codigo') || /\bcodigo\)=/.test(texto)) {
    return mensagemCodigoFornecedorJaCadastrado();
  }
  return MENSAGEM_CHAVE_DUPLICADA;
}

export function mensagemDuplicidadeCentroCusto(error: unknown, codigo: string): string | null {
  if (lerErro(error).code !== '23505') return null;
  const texto = textoDoErro(error);
  if (texto.includes('uq_cost_centers_tenant_code') || texto.includes('cost_centers_code_key') || /\bcode\)=/.test(texto)) {
    return mensagemCodigoCentroCustoJaCadastrado(codigo);
  }
  return MENSAGEM_CHAVE_DUPLICADA;
}

const TABELAS_QUE_USAM_CENTRO_CUSTO: Record<string, string> = {
  solicitacoes: 'solicitações',
  pagamentos: 'pagamentos',
  department_budgets: 'orçamentos de departamento',
  approval_rules: 'regras de aprovação',
  approval_hierarchy: 'hierarquia de aprovação',
};

/**
 * IDX-06: `cost_centers` e referenciado com NO ACTION por solicitacoes,
 * pagamentos, department_budgets, approval_rules e approval_hierarchy (e por
 * `parent_id`, de si mesmo). Excluir um centro em uso volta 23503 com o texto
 * cru do Postgres; aqui vira orientacao para o comprador.
 */
export function mensagemExclusaoCentroCusto(error: unknown): string | null {
  if (lerErro(error).code !== '23503') return null;
  const tabelas = [...textoDoErro(error).matchAll(/table "([^"]+)"/g)].map((m) => m[1]);
  const tabela = tabelas.find((t) => t !== 'cost_centers');
  if (!tabela && tabelas.includes('cost_centers')) {
    return 'Este centro de custo é o pai de outros centros de custo. Mude ou remova o vínculo dos filhos antes de excluir, ou desative este centro.';
  }
  const uso = tabela ? TABELAS_QUE_USAM_CENTRO_CUSTO[tabela] ?? `registros de "${tabela}"` : 'outros registros';
  return `Este centro de custo não pode ser excluído porque está em uso por ${uso}. Desative-o (Editar > Ativo) em vez de excluir.`;
}