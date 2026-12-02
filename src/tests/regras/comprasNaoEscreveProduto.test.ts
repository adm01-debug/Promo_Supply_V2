import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Guard da regra do dono em `docs/agentes/catalogo-e-fornecedores.md:19`:
 * o PIM (Promo Gifts V4) "escreve tudo de produto"; compras escreve
 * "**nada** de produto". Os itens 4 e 5 da lista "pare" (:82-84) dizem o
 * mesmo com outras palavras.
 *
 * A regra existia so em documento: nao havia policy, trigger nem passo de CI
 * que a sustentasse, e a tela /catalogo-produtos gravava `preco_custo` e
 * `codigo_no_fornecedor` em `produto_fornecedores` (e apagava o vinculo).
 * Este teste e o guard: le o proprio codigo-fonte e reprova qualquer escrita
 * do front nas tabelas de catalogo.
 *
 * Nao e teste de comportamento, e analise estatica -- de proposito: o defeito
 * nao aparece em runtime (a escrita FUNCIONA, e justamente o problema).
 */

const RAIZ = join(process.cwd(), 'src');

/** Tabelas de catalogo: donas no PIM, em extincao aqui (mesmo documento, :77). */
const TABELAS_DE_CATALOGO = [
  'produtos',
  'produto_fornecedores',
  'xbz_produtos',
  'xbz_cores',
  'xbz_produto_fiscal',
];

const ESCRITAS = ['insert', 'update', 'upsert', 'delete'];

function arquivosDeCodigo(dir: string): string[] {
  const achados: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === '__tests__' || nome === 'node_modules') continue;
      achados.push(...arquivosDeCodigo(caminho));
      continue;
    }
    if (!/\.(ts|tsx)$/.test(nome)) continue;
    if (/\.test\.(ts|tsx)$/.test(nome)) continue;
    // Gerado pelo types-sync: declara o schema inteiro, nao escreve nada.
    if (caminho.endsWith(join('integrations', 'supabase', 'types.ts'))) continue;
    achados.push(caminho);
  }
  return achados;
}

/**
 * `from("<tabela>")` e, na mesma cadeia, um metodo de escrita. A janela de 400
 * caracteres cobre a cadeia encadeada em varias linhas sem atravessar para a
 * proxima chamada do arquivo.
 */
function escritasNoArquivo(conteudo: string): { tabela: string; metodo: string }[] {
  const achados: { tabela: string; metodo: string }[] = [];
  for (const tabela of TABELAS_DE_CATALOGO) {
    const re = new RegExp(`from\\(\\s*["'\`]${tabela}["'\`]\\s*\\)`, 'g');
    let m: RegExpExecArray | null;
    while ((m = re.exec(conteudo)) !== null) {
      const janela = conteudo.slice(m.index, m.index + 400);
      for (const metodo of ESCRITAS) {
        if (new RegExp(`\\.\\s*${metodo}\\s*\\(`).test(janela)) {
          achados.push({ tabela, metodo });
        }
      }
    }
  }
  return achados;
}

describe('compras nao escreve dado de produto', () => {
  it('nenhum arquivo de src/ grava em tabela de catalogo', () => {
    const violacoes: string[] = [];
    for (const caminho of arquivosDeCodigo(RAIZ)) {
      for (const { tabela, metodo } of escritasNoArquivo(readFileSync(caminho, 'utf8'))) {
        violacoes.push(`${relative(process.cwd(), caminho)} -> .${metodo}() em ${tabela}`);
      }
    }
    expect(
      violacoes,
      'docs/agentes/catalogo-e-fornecedores.md:19 — compras escreve NADA de produto. ' +
        'Produto, custo, preco e estoque nascem no Promo Gifts V4 (PIM) e chegam aqui por ' +
        'leitura via edge external-db-bridge. Se a tela precisa do dado, LEIA do PIM; ' +
        'se precisa congelar o que foi comprado, grave no item do pedido.',
    ).toEqual([]);
  });

  it('o detector funciona (nao passa vazio por engano)', () => {
    const exemplo = 'await supabase.from("produto_fornecedores")\n  .insert({ preco_custo: 1 });';
    expect(escritasNoArquivo(exemplo)).toEqual([{ tabela: 'produto_fornecedores', metodo: 'insert' }]);
    const leitura = 'await supabase.from("produtos").select("*").eq("id", id);';
    expect(escritasNoArquivo(leitura)).toEqual([]);
  });
});
