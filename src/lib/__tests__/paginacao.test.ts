import { describe, expect, it } from 'vitest';

import {
  PRIMEIRA_PAGINA,
  TETO_LISTA_SEM_PAGINACAO,
  avisoDeTeto,
  faixaDoBanco,
  mostrarPaginador,
  paginaAnterior,
  proximaPagina,
  temPaginaAnterior,
  temProximaPagina,
  totalDePaginas,
} from '../paginacao';

describe('paginacao — contrato 1-indexado dos hooks de listagem', () => {
  it('a primeira pagina e 1, e e ela que pede a faixa 0..pageSize-1', () => {
    expect(PRIMEIRA_PAGINA).toBe(1);
    expect(faixaDoBanco(1, 100)).toEqual({ from: 0, to: 99 });
  });

  it('REGRESSAO: paginas consecutivas nunca pedem a MESMA faixa', () => {
    // O bug: a tela comecava em 0 e o hook fazia `page || 1`, entao 0 e 1 viravam
    // a mesma consulta. Aqui as faixas tem de andar de pageSize em pageSize.
    const faixas = [1, 2, 3].map((p) => faixaDoBanco(p, 100));
    expect(faixas).toEqual([
      { from: 0, to: 99 },
      { from: 100, to: 199 },
      { from: 200, to: 299 },
    ]);
    expect(new Set(faixas.map((f) => f.from)).size).toBe(3);
  });

  it('REGRESSAO: com 296 linhas e pagina de 100, TODAS as linhas sao alcancaveis', () => {
    // Estado medido em producao em 2026-12-02. Antes, as paginas visitaveis
    // cobriam 0-99, 0-99 e 100-199: as linhas 200-295 nao abriam por clique nenhum.
    const total = 296;
    const tamanho = 100;
    expect(totalDePaginas(tamanho, total)).toBe(3);

    const cobertas = new Set<number>();
    let pagina = PRIMEIRA_PAGINA;
    const vistas: number[] = [];
    for (let guarda = 0; guarda < 50; guarda++) {
      vistas.push(pagina);
      const { from, to } = faixaDoBanco(pagina, tamanho);
      for (let i = from; i <= Math.min(to, total - 1); i++) cobertas.add(i);
      if (!temProximaPagina(pagina, tamanho, total)) break;
      pagina = proximaPagina(pagina, tamanho, total);
    }
    expect(vistas).toEqual([1, 2, 3]);
    expect(cobertas.size).toBe(total);
    expect(cobertas.has(295)).toBe(true);
  });

  it('nao oferece Anterior na primeira pagina nem Proxima na ultima', () => {
    expect(temPaginaAnterior(1)).toBe(false);
    expect(temPaginaAnterior(2)).toBe(true);
    expect(temProximaPagina(3, 100, 296)).toBe(false);
    expect(temProximaPagina(2, 100, 296)).toBe(true);
  });

  it('total exatamente multiplo do tamanho nao cria pagina vazia a mais', () => {
    expect(totalDePaginas(50, 100)).toBe(2);
    expect(temProximaPagina(2, 50, 100)).toBe(false);
  });

  it('paginador fica escondido quando tudo cabe na primeira pagina', () => {
    // Pagamentos e Devolucoes tem 3 linhas em producao: nada de botao inutil.
    expect(mostrarPaginador(1, 50, 3)).toBe(false);
    expect(mostrarPaginador(1, 50, 0)).toBe(false);
    expect(mostrarPaginador(1, 50, 51)).toBe(true);
    expect(mostrarPaginador(2, 50, 51)).toBe(true);
  });

  it('nao passa dos limites ao navegar', () => {
    expect(paginaAnterior(1)).toBe(1);
    expect(paginaAnterior(3)).toBe(2);
    expect(proximaPagina(3, 100, 296)).toBe(3);
    expect(proximaPagina(1, 100, 296)).toBe(2);
  });

  it('entrada invalida cai na primeira pagina em vez de pedir faixa negativa', () => {
    for (const ruim of [0, -5, NaN, 0.4]) {
      expect(faixaDoBanco(ruim, 100)).toEqual({ from: 0, to: 99 });
    }
    expect(faixaDoBanco(1, 0)).toEqual({ from: 0, to: 0 });
    expect(temProximaPagina(1, 100, NaN)).toBe(false);
    expect(totalDePaginas(100, NaN)).toBe(1);
  });
});

describe('avisoDeTeto — listagem sem paginador nao esconde linha em silencio', () => {
  it('nao avisa nada quando tudo veio (caso de producao: 3 de 3)', () => {
    expect(avisoDeTeto(3, 3)).toBeNull();
    expect(avisoDeTeto(0, 0)).toBeNull();
    expect(avisoDeTeto(999, 999)).toBeNull();
  });

  it('avisa quando bateu no teto e sobrou linha no banco', () => {
    const aviso = avisoDeTeto(TETO_LISTA_SEM_PAGINACAO, 1500);
    expect(aviso).toContain('1000');
    expect(aviso).toContain('1500');
    expect(aviso).toContain('filtros');
  });

  it('nao avisa se a lista veio menor que o teto por causa de filtro', () => {
    // 40 linhas de 40 depois do filtro: nada escondido, nada a avisar.
    expect(avisoDeTeto(40, 40)).toBeNull();
    // 40 carregadas mas 900 no banco sem ter batido no teto seria inconsistente;
    // ainda assim nao inventa aviso, porque o recorte foi do filtro.
    expect(avisoDeTeto(40, 900)).toBeNull();
  });

  it('total invalido nao gera aviso', () => {
    expect(avisoDeTeto(TETO_LISTA_SEM_PAGINACAO, NaN)).toBeNull();
  });

  it('o teto e injetavel, para teste e para tela com volume diferente', () => {
    expect(avisoDeTeto(10, 25, 10)).toContain('25');
    expect(avisoDeTeto(9, 25, 10)).toBeNull();
  });
});
