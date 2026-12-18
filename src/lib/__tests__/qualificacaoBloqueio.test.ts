import { describe, it, expect } from 'vitest';
import {
  DESBLOQUEIO,
  estaBloqueado,
  montarBloqueio,
  normalizarMotivoBloqueio,
  MOTIVO_BLOQUEIO_MAX,
} from '@/lib/qualificacaoBloqueio';

describe('qualificacaoBloqueio', () => {
  it('exige motivo: vazio, so espacos ou curto demais sao recusados', () => {
    expect(normalizarMotivoBloqueio('')).toBeNull();
    expect(normalizarMotivoBloqueio('     ')).toBeNull();
    expect(normalizarMotivoBloqueio(' abc ')).toBeNull();
    expect(normalizarMotivoBloqueio('x'.repeat(MOTIVO_BLOQUEIO_MAX + 1))).toBeNull();
  });

  it('apara o motivo valido', () => {
    expect(normalizarMotivoBloqueio('  Certidao falsa  ')).toBe('Certidao falsa');
  });

  it('monta o bloqueio com motivo, data (agora) e usuario', () => {
    const agora = new Date('2026-12-07T13:00:00.000Z');
    expect(montarBloqueio(' Documento fraudado ', 'user-1', agora)).toEqual({
      blocked_reason: 'Documento fraudado',
      blocked_at: '2026-12-07T13:00:00.000Z',
      blocked_by: 'user-1',
    });
  });

  it('nao monta bloqueio sem motivo', () => {
    expect(() => montarBloqueio('  ', 'user-1')).toThrow('motivo');
  });

  it('desbloqueio zera os tres campos e estaBloqueado reflete a data', () => {
    expect(DESBLOQUEIO).toEqual({ blocked_reason: null, blocked_at: null, blocked_by: null });
    expect(estaBloqueado({ blocked_at: null })).toBe(false);
    expect(estaBloqueado({ blocked_at: '2026-12-07T13:00:00.000Z' })).toBe(true);
  });
});
