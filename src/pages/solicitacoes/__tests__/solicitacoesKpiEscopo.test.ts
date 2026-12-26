/**
 * QA J1-24: os tres indicadores do topo de /solicitacoes somavam a PAGINA carregada
 * (100 linhas) e eram exibidos como se fossem o total da organizacao -- com 296
 * solicitacoes em producao, o dono lia "Total de Solicitacoes: 100" e um
 * "Volume Estimado" que era fracao do real.
 *
 * A regra mora em `indicadoresDaLista` e a tela so a consome, entao este teste cobre
 * o comportamento de verdade -- nao uma copia da regra.
 */
import { describe, it, expect } from 'vitest';
import { indicadoresDaLista } from '@/lib/solicitacoesHelpers';

const linha = (status: string, valorTotal: number) => ({ status, valorTotal });

describe('indicadoresDaLista — escopo declarado (QA J1-24)', () => {
  it('total vem do servidor, nao do tamanho da pagina', () => {
    const pagina = Array.from({ length: 100 }, () => linha('EM_COTACAO', 10));

    const r = indicadoresDaLista(pagina, 296);

    expect(r.total).toBe(296);
    expect(r.total).not.toBe(100);
  });

  it('pagina parcial declara o escopo do que foi somado na pagina', () => {
    const pagina = Array.from({ length: 100 }, () => linha('EM_COTACAO', 10));

    const r = indicadoresDaLista(pagina, 296);

    expect(r.pending).toBe(100);
    expect(r.value).toBe(1000);
    expect(r.escopoDaPagina).toBe('Somente estas 100 desta página, de 296');
  });

  it('com tudo carregado nao ha escopo para declarar', () => {
    const tudo = [linha('EM_COTACAO', 10), linha('APROVADA', 90)];

    const r = indicadoresDaLista(tudo, 2);

    expect(r.total).toBe(2);
    expect(r.value).toBe(100);
    expect(r.escopoDaPagina).toBeUndefined();
  });

  it('lista vazia nao inventa total nem escopo', () => {
    const r = indicadoresDaLista([], 0);

    expect(r).toEqual({ total: 0, pending: 0, value: 0, escopoDaPagina: undefined });
  });

  it('filtro do servidor que devolve menos de uma pagina nao declara escopo', () => {
    const filtradas = Array.from({ length: 7 }, () => linha('AGUARDANDO_COTACAO', 5));

    const r = indicadoresDaLista(filtradas, 7);

    expect(r.total).toBe(7);
    expect(r.escopoDaPagina).toBeUndefined();
  });

  it('conta como pendente so AGUARDANDO_COTACAO e EM_COTACAO', () => {
    const mix = [
      linha('AGUARDANDO_COTACAO', 1),
      linha('EM_COTACAO', 1),
      linha('APROVADA', 1),
      linha('CONCLUIDA', 1),
    ];

    expect(indicadoresDaLista(mix, 4).pending).toBe(2);
  });

  it('valor nulo nao vira NaN no volume estimado', () => {
    const r = indicadoresDaLista([{ status: 'APROVADA', valorTotal: null }, linha('APROVADA', 50)], 2);

    expect(r.value).toBe(50);
  });
});
