// Regras puras do cadastro de categorias e do vinculo fornecedor x categoria.
// Ficam fora do hook para serem testadas sem banco.

export interface DiffVinculos {
  adicionar: string[];
  remover: string[];
}

/** Diferenca entre o que o banco ja tem e o que o usuario marcou. */
export function diffVinculos(atuais: readonly string[], desejadas: readonly string[]): DiffVinculos {
  const atual = new Set(atuais);
  const desejada = new Set(desejadas);
  return {
    adicionar: [...desejada].filter((id) => !atual.has(id)),
    remover: [...atual].filter((id) => !desejada.has(id)),
  };
}

const semAcento = (texto: string) => texto.normalize('NFD').replace(/[̀-ͯ]/g, '');

export function normalizarNomeCategoria(nome: string): string {
  return semAcento(nome).trim().replace(/\s+/g, ' ').toLowerCase();
}

/** Devolve a mensagem de erro do nome, ou null quando ele pode ser gravado. */
export function validarNomeCategoria(
  nome: string,
  existentes: ReadonlyArray<{ id: string; nome: string }>,
  idEmEdicao?: string,
): string | null {
  const normalizado = normalizarNomeCategoria(nome);
  if (normalizado.length < 2) return 'Informe um nome com pelo menos 2 letras.';
  if (nome.trim().length > 80) return 'O nome pode ter no máximo 80 caracteres.';
  const repetido = existentes.some(
    (c) => c.id !== idEmEdicao && normalizarNomeCategoria(c.nome) === normalizado,
  );
  return repetido ? 'Já existe uma categoria com esse nome.' : null;
}

/** Tabelas que apontam para `categorias` e impedem (ou apagariam junto) a exclusao. */
export const TABELAS_COM_CATEGORIA = [
  { tabela: 'fornecedor_categorias', coluna: 'categoria_id', rotulo: 'vínculo(s) com fornecedor' },
  { tabela: 'category_strategies', coluna: 'categoria_id', rotulo: 'estratégia(s) de categoria' },
  { tabela: 'approval_rules', coluna: 'categoria_id', rotulo: 'regra(s) de aprovação' },
  { tabela: 'approval_workflows', coluna: 'categoria_id', rotulo: 'fluxo(s) de aprovação' },
  { tabela: 'solicitacoes', coluna: 'categoria_id', rotulo: 'solicitação(ões)' },
  { tabela: 'sourcing_events', coluna: 'category_id', rotulo: 'cotação(ões)/RFx' },
  { tabela: 'sourcing_projects', coluna: 'category_id', rotulo: 'projeto(s) de sourcing' },
  { tabela: 'produtos', coluna: 'categoria_id', rotulo: 'produto(s)' },
] as const;

export function mensagemExclusaoBloqueada(usos: ReadonlyArray<{ rotulo: string; total: number }>): string {
  const lista = usos
    .filter((u) => u.total > 0)
    .map((u) => `${u.total} ${u.rotulo}`)
    .join(', ');
  return `Categoria em uso (${lista}). Arquive em vez de excluir: ela some das listas novas e o histórico fica intacto.`;
}
