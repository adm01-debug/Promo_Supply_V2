import { describe, it, expect } from 'vitest';
import {
  mascararSegredoXml, resumirSessoes, rotuloSessao, severidadeSessao, type SessaoPunchOutRow,
} from '../punchoutSessions';

const s = (p: Partial<SessaoPunchOutRow>): SessaoPunchOutRow => ({
  id: p.id ?? crypto.randomUUID(),
  status: p.status ?? 'opened',
  created_at: p.created_at ?? '2026-12-01T10:00:00Z',
  closed_at: p.closed_at ?? null,
  created_solicitacao_id: p.created_solicitacao_id ?? null,
});

describe('rotuloSessao / severidadeSessao', () => {
  it('rotula os 4 status do CHECK da tabela', () => {
    expect(rotuloSessao('opened')).toBe('Aberta');
    expect(rotuloSessao('completed')).toBe('Concluída');
    expect(rotuloSessao('cancelled')).toBe('Cancelada');
    expect(rotuloSessao('error')).toBe('Erro');
  });
  it('status desconhecido aparece como veio e nunca vira sucesso', () => {
    expect(rotuloSessao('timeout')).toBe('timeout');
    expect(severidadeSessao('timeout')).toBe('neutra');
    expect(rotuloSessao(null)).toBe('desconhecido');
  });
  it('classifica severidade', () => {
    expect(severidadeSessao('completed')).toBe('ok');
    expect(severidadeSessao('error')).toBe('falha');
    expect(severidadeSessao('opened')).toBe('aberta');
  });
});

describe('resumirSessoes', () => {
  it('conta por status e as que geraram solicitação', () => {
    const r = resumirSessoes([
      s({ status: 'opened' }),
      s({ status: 'completed', created_solicitacao_id: 'sol-1' }),
      s({ status: 'completed', created_solicitacao_id: 'sol-2' }),
      s({ status: 'cancelled' }),
      s({ status: 'error' }),
    ]);
    expect(r).toEqual({ total: 5, abertas: 1, concluidas: 2, canceladas: 1, erros: 1, comSolicitacao: 2 });
  });
  it('lista vazia zera tudo', () => {
    expect(resumirSessoes([]).total).toBe(0);
  });
});

describe('mascararSegredoXml', () => {
  it('oculta o nó SharedSecret', () => {
    const out = mascararSegredoXml('<A><SharedSecret>abc123</SharedSecret></A>');
    expect(out).not.toContain('abc123');
    expect(out).toContain('<SharedSecret>***</SharedSecret>');
  });
  it('oculta a credencial domain="SharedSecret" e preserva as demais', () => {
    const xml = '<Credential domain="SharedSecret"><Identity>s3gredo</Identity></Credential><Credential domain="NetworkID"><Identity>DUNS1</Identity></Credential>';
    const out = mascararSegredoXml(xml);
    expect(out).not.toContain('s3gredo');
    expect(out).toContain('DUNS1');
  });
  it('vazio devolve string vazia', () => {
    expect(mascararSegredoXml(null)).toBe('');
  });
});
