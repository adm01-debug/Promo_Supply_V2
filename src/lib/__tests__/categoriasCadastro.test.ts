import { describe, expect, it } from 'vitest';
import {
  TABELAS_COM_CATEGORIA,
  diffVinculos,
  mensagemExclusaoBloqueada,
  validarNomeCategoria,
} from '../categoriasCadastro';

describe('diffVinculos', () => {
  it('separa o que entra e o que sai', () => {
    expect(diffVinculos(['a', 'b'], ['b', 'c'])).toEqual({ adicionar: ['c'], remover: ['a'] });
  });

  it('nao mexe em nada quando o conjunto e o mesmo (mesmo em outra ordem)', () => {
    expect(diffVinculos(['a', 'b'], ['b', 'a'])).toEqual({ adicionar: [], remover: [] });
  });

  it('desmarcar tudo remove tudo; marcar em fornecedor sem vinculo so adiciona', () => {
    expect(diffVinculos(['a', 'b'], [])).toEqual({ adicionar: [], remover: ['a', 'b'] });
    expect(diffVinculos([], ['a'])).toEqual({ adicionar: ['a'], remover: [] });
  });

  it('ignora ids repetidos na selecao', () => {
    expect(diffVinculos([], ['a', 'a'])).toEqual({ adicionar: ['a'], remover: [] });
  });
});

describe('validarNomeCategoria', () => {
  const existentes = [
    { id: '1', nome: 'Embalagens' },
    { id: '2', nome: 'Têxtil' },
  ];

  it('recusa nome curto demais ou so com espacos', () => {
    expect(validarNomeCategoria('  ', existentes)).toMatch(/pelo menos 2/);
    expect(validarNomeCategoria('A', existentes)).toMatch(/pelo menos 2/);
  });

  it('recusa nome acima de 80 caracteres', () => {
    expect(validarNomeCategoria('x'.repeat(81), existentes)).toMatch(/80/);
  });

  it('recusa duplicado ignorando caixa, acento e espacos extras', () => {
    expect(validarNomeCategoria('  textil ', existentes)).toMatch(/Já existe/);
    expect(validarNomeCategoria('EMBALAGENS', existentes)).toMatch(/Já existe/);
  });

  it('aceita renomear a propria categoria para o mesmo nome com outra caixa', () => {
    expect(validarNomeCategoria('embalagens', existentes, '1')).toBeNull();
  });

  it('aceita nome novo', () => {
    expect(validarNomeCategoria('Brindes ecológicos', existentes)).toBeNull();
  });
});

describe('exclusao de categoria', () => {
  it('a guarda cobre as tabelas em ON DELETE CASCADE (vinculo e estrategia)', () => {
    const tabelas = TABELAS_COM_CATEGORIA.map((t) => t.tabela);
    expect(tabelas).toContain('fornecedor_categorias');
    expect(tabelas).toContain('category_strategies');
  });

  it('a mensagem lista so o que esta em uso e manda arquivar', () => {
    const msg = mensagemExclusaoBloqueada([
      { rotulo: 'solicitação(ões)', total: 3 },
      { rotulo: 'produto(s)', total: 0 },
    ]);
    expect(msg).toContain('3 solicitação(ões)');
    expect(msg).not.toContain('produto(s)');
    expect(msg).toMatch(/Arquive/);
  });
});
