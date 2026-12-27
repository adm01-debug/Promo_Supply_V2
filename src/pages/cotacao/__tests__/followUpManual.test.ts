import { describe, expect, it } from 'vitest';
import {
  FOLLOW_UP_DEDUPE_HOURS,
  mensagemFollowUpManual,
  podeDispararFollowUp,
  dispararFollowUpManual,
} from '../followUpManual';

const AGORA = Date.parse('2026-03-10T12:00:00.000Z');

describe('podeDispararFollowUp', () => {
  it('exige cotacao registrada', () => {
    expect(podeDispararFollowUp(null).pode).toBe(false);
    expect(podeDispararFollowUp(undefined).pode).toBe(false);
  });

  it('libera cotacao pendente sem follow-up e usa o numero como referencia', () => {
    const decisao = podeDispararFollowUp({ id: 'c1', numero: 'COT-77', status: 'pendente' }, AGORA);
    expect(decisao).toEqual({ pode: true, numeroRef: 'COT-77' });
  });

  it('sem numero usa o id como referencia', () => {
    const decisao = podeDispararFollowUp({ id: 'uuid-1', numero: '  ', status: 'pendente' }, AGORA);
    expect(decisao.pode).toBe(true);
    if (decisao.pode) expect(decisao.numeroRef).toBe('uuid-1');
  });

  it('bloqueia cotacao ja respondida', () => {
    const decisao = podeDispararFollowUp({ id: 'c1', numero: 'COT-1', status: 'aprovada' }, AGORA);
    expect(decisao.pode).toBe(false);
    if (!decisao.pode) expect(decisao.motivo).toContain('ja foi respondida');
  });

  it('respeita a janela de dedupe e informa quanto falta', () => {
    const decisao = podeDispararFollowUp(
      { id: 'c1', numero: 'COT-1', status: 'pendente', last_follow_up_at: '2026-03-10T10:00:00.000Z' },
      AGORA,
    );
    expect(decisao.pode).toBe(false);
    if (!decisao.pode) expect(decisao.motivo).toContain(`${FOLLOW_UP_DEDUPE_HOURS - 2}h`);
  });

  it('libera quando o ultimo follow-up saiu antes da janela', () => {
    const decisao = podeDispararFollowUp(
      { id: 'c1', numero: 'COT-1', status: 'pendente', last_follow_up_at: '2026-03-09T06:00:00.000Z' },
      AGORA,
    );
    expect(decisao.pode).toBe(true);
  });

  it('data de follow-up invalida nao bloqueia para sempre', () => {
    const decisao = podeDispararFollowUp(
      { id: 'c1', numero: 'COT-1', status: 'pendente', last_follow_up_at: 'nao-e-data' },
      AGORA,
    );
    expect(decisao.pode).toBe(true);
  });
});

describe('mensagemFollowUpManual', () => {
  it('usa marcador de numero delimitado', () => {
    expect(mensagemFollowUpManual('COT-12', 'Caneca')).toBe(
      'Follow-up manual: a cotacao #COT-12 do item "Caneca" segue sem resposta. Entre em contato com o fornecedor.',
    );
  });

  it('sem titulo cai em item generico', () => {
    expect(mensagemFollowUpManual('COT-1', null)).toContain('do item "item"');
  });
});

describe('dispararFollowUpManual', () => {
  it('sucesso devolve o carimbo devolvido pelo servidor', async () => {
    const r = await dispararFollowUpManual(
      async () => ({ data: { ok: true, last_follow_up_at: '2026-03-10T12:00:00.000Z' }, error: null }),
      'c1',
    );
    expect(r).toEqual({ ok: true, ultimoFollowUpEm: '2026-03-10T12:00:00.000Z' });
  });

  it('erro de invocacao vira motivo legivel', async () => {
    const r = await dispararFollowUpManual(async () => ({ data: null, error: { message: 'FunctionsHttpError' } }), 'c1');
    expect(r).toEqual({ ok: false, motivo: 'FunctionsHttpError' });
  });

  it('recusa do servidor propaga o motivo', async () => {
    const r = await dispararFollowUpManual(
      async () => ({ data: { ok: false, motivo: 'Ja existe follow-up desta cotacao nas ultimas 24h.' }, error: null }),
      'c1',
    );
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.motivo).toContain('24h');
  });

  it('naoEnviado nunca vira sucesso', async () => {
    const r = await dispararFollowUpManual(
      async () => ({ data: { ok: false, naoEnviado: true, motivo: 'Cotacao sem solicitante definido.' }, error: null }),
      'c1',
    );
    expect(r).toEqual({ ok: false, motivo: 'Cotacao sem solicitante definido.' });
  });

  it('falha de rede nao lanca e devolve motivo', async () => {
    const r = await dispararFollowUpManual(async () => { throw new Error('offline'); }, 'c1');
    expect(r).toEqual({ ok: false, motivo: 'offline' });
  });
});
