import { describe, it, expect } from 'vitest';
import {
  filtrarEventos, fonteBase, resumoPorFonte, severidadeEvento, type WebhookEventRow,
} from '../webhookEvents';

/**
 * Linhas copiadas de producao (webhook_events em 06/12/2026): 285
 * `receive-os-sync` processed, 2 `punchout` failed, 1 `punchout-setup` failed e
 * 1 `fiscal-orchestrator:<uuid>` processed.
 */
const ev = (p: Partial<WebhookEventRow>): WebhookEventRow => ({
  id: p.id ?? crypto.randomUUID(),
  source: p.source ?? 'receive-os-sync',
  status: p.status ?? 'processed',
  error_message: p.error_message ?? null,
  idempotency_key: p.idempotency_key ?? null,
  created_at: p.created_at ?? '2026-11-26T20:29:02.960Z',
});

describe('fonteBase', () => {
  it('corta o identificador que a fiscal embute no source', () => {
    expect(fonteBase('fiscal-orchestrator:c06b7cb1-3211-451b-969d-9dd4b3a18533'))
      .toBe('fiscal-orchestrator');
  });
  it('mantem o source simples e nomeia o ausente', () => {
    expect(fonteBase('punchout')).toBe('punchout');
    expect(fonteBase(null)).toBe('desconhecida');
  });
});

describe('severidadeEvento', () => {
  it('classifica os status vistos em producao', () => {
    expect(severidadeEvento('processed')).toBe('ok');
    expect(severidadeEvento('failed')).toBe('falha');
  });
  it('status desconhecido nao vira sucesso', () => {
    expect(severidadeEvento('pending')).toBe('pendente');
    expect(severidadeEvento(null)).toBe('pendente');
  });
});

describe('resumoPorFonte', () => {
  const eventos = [
    ev({ source: 'receive-os-sync', created_at: '2026-11-26T20:29:02.960Z' }),
    ev({ source: 'receive-os-sync', created_at: '2026-11-25T10:00:00.000Z' }),
    ev({ source: 'punchout', status: 'failed', error_message: 'shared_secret invalido', created_at: '2026-11-23T19:50:04.127Z' }),
    ev({ source: 'punchout', status: 'failed', error_message: 'cXML sem PunchOutSetupRequest', created_at: '2026-11-22T10:00:00.000Z' }),
    ev({ source: 'fiscal-orchestrator:c06b7cb1', created_at: '2026-11-17T16:08:25.503Z' }),
  ];

  it('poe a fonte com falha na frente, mesmo com menos chamadas', () => {
    const r = resumoPorFonte(eventos);
    expect(r[0]).toMatchObject({ fonte: 'punchout', total: 2, falhas: 2 });
    expect(r.map((x) => x.fonte)).toEqual(['punchout', 'receive-os-sync', 'fiscal-orchestrator']);
  });

  it('guarda a data mais recente e a mensagem da falha mais recente', () => {
    const punchout = resumoPorFonte(eventos)[0];
    expect(punchout.ultimo).toBe('2026-11-23T19:50:04.127Z');
    expect(punchout.ultimoErro).toBe('shared_secret invalido');
  });

  it('fonte sem falha reporta zero e nenhum erro', () => {
    const os = resumoPorFonte(eventos).find((f) => f.fonte === 'receive-os-sync');
    expect(os).toMatchObject({ total: 2, falhas: 0, pendentes: 0, ultimoErro: null });
  });

  it('sem evento nao inventa fonte', () => {
    expect(resumoPorFonte([])).toEqual([]);
  });
});

describe('filtrarEventos', () => {
  const eventos = [ev({}), ev({ status: 'failed' }), ev({ status: 'pending' })];
  it('separa falhas e pendentes', () => {
    expect(filtrarEventos(eventos, 'falha')).toHaveLength(1);
    expect(filtrarEventos(eventos, 'pendente')).toHaveLength(1);
    expect(filtrarEventos(eventos, 'todos')).toHaveLength(3);
  });
});
