import { describe, it, expect } from 'vitest';
import { saudeDasConexoes } from '../erpSaudeConexoes';

const AGORA = new Date('2026-12-07T12:00:00Z').getTime();
const horasAtras = (h: number) => new Date(AGORA - h * 3_600_000).toISOString();

describe('saudeDasConexoes', () => {
  it('devolve lista vazia quando nao ha conexao', () => {
    expect(saudeDasConexoes(undefined, AGORA)).toEqual([]);
    expect(saudeDasConexoes(null, AGORA)).toEqual([]);
  });

  it('conexao desligada fica down, mesmo com sync recente', () => {
    const r = saudeDasConexoes([{ erp_type: 'omie', is_active: false, last_sync_at: horasAtras(1) }], AGORA);
    expect(r).toEqual([{ name: 'OMIE', status: 'down' }]);
  });

  it('conexao ligada que nunca sincronizou fica degradada', () => {
    const r = saudeDasConexoes([{ erp_type: 'bling', is_active: true, last_sync_at: null }], AGORA);
    expect(r[0].status).toBe('degraded');
  });

  it('conexao ligada com sync nas ultimas 24h fica saudavel', () => {
    const r = saudeDasConexoes([{ erp_type: 'tiny', is_active: true, last_sync_at: horasAtras(5) }], AGORA);
    expect(r[0].status).toBe('healthy');
  });

  it('conexao ligada sem sync ha mais de 24h fica degradada', () => {
    const r = saudeDasConexoes([{ erp_type: 'tiny', is_active: true, last_sync_at: horasAtras(25) }], AGORA);
    expect(r[0].status).toBe('degraded');
  });

  it('24h exatas ainda conta como saudavel (corte e > 24)', () => {
    const r = saudeDasConexoes([{ erp_type: 'tiny', is_active: true, last_sync_at: horasAtras(24) }], AGORA);
    expect(r[0].status).toBe('healthy');
  });

  it('preserva a ordem e troca underline por espaco no rotulo', () => {
    const r = saudeDasConexoes(
      [
        { erp_type: 'sankhya_om', is_active: true, last_sync_at: horasAtras(1) },
        { erp_type: 'bling', is_active: false, last_sync_at: null },
      ],
      AGORA,
    );
    expect(r.map((c) => c.name)).toEqual(['SANKHYA OM', 'BLING']);
  });
});