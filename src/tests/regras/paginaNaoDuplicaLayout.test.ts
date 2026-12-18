import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';

// Guarda da PR #651: `CatalogoXbz` renderizava <MainLayout> dentro de uma rota que
// ja' vem envolvida por ele (src/features/layout/components/Shell.tsx:14), e a tela
// aparecia com duas barras de navegacao, uma dentro da outra.
//
// A regra vale para TODAS as paginas, nao so para aquela: o layout e' do Shell.
// Pagina que renderiza MainLayout duplica a navegacao por construcao.

const PAGINAS = join(process.cwd(), 'src/pages');

function arquivosTsx(dir: string): string[] {
  const saida: string[] = [];
  for (const nome of readdirSync(dir)) {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) {
      if (nome === '__tests__') continue;
      saida.push(...arquivosTsx(caminho));
    } else if (nome.endsWith('.tsx')) {
      saida.push(caminho);
    }
  }
  return saida;
}

describe('nenhuma pagina renderiza MainLayout (o Shell ja renderiza)', () => {
  it('o Shell continua sendo o unico lugar que renderiza o layout', () => {
    const shell = readFileSync(
      join(process.cwd(), 'src/features/layout/components/Shell.tsx'),
      'utf-8',
    );

    expect(shell).toContain('<MainLayout>');
  });

  it('nenhum arquivo de src/pages abre a tag <MainLayout', () => {
    const culpados = arquivosTsx(PAGINAS).filter((caminho) =>
      /<MainLayout[\s>]/.test(readFileSync(caminho, 'utf-8')),
    );

    expect(culpados.map((c) => c.replace(process.cwd() + '/', ''))).toEqual([]);
  });
});
