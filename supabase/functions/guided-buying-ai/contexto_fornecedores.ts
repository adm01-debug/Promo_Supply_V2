// Contexto de fornecedores do Assistente de Compras. A relação fornecedor x categoria
// vive em `fornecedor_categorias` (FK para `categorias`); `fornecedores` não tem coluna
// de categorias.
export const SELECT_FORNECEDORES_CONTEXTO =
  "razao_social, nome_fantasia, fornecedor_categorias(categorias(nome))";

type LinhaFornecedor = {
  razao_social?: string | null;
  nome_fantasia?: string | null;
  fornecedor_categorias?: Array<{ categorias?: { nome?: string | null } | null }> | null;
};

export function montarContextoFornecedores(linhas: LinhaFornecedor[] | null | undefined) {
  return (linhas ?? []).map((f) => ({
    razao_social: f.razao_social ?? null,
    nome_fantasia: f.nome_fantasia ?? null,
    categorias: (f.fornecedor_categorias ?? [])
      .map((vinculo) => vinculo.categorias?.nome)
      .filter((nome): nome is string => typeof nome === "string" && nome.length > 0),
  }));
}
