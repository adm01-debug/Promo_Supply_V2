import { describe, expect, it } from 'vitest';
import {
  intervaloInvertido,
  limitesDoIntervalo,
  operacaoDestrutiva,
  resumoScimLog,
  rotuloOperacao,
  rotuloStatus,
  type ScimLogRow,
} from '../scimProvisioningLog';

const linha = (p: Partial<ScimLogRow>): ScimLogRow => ({
  id: p.id ?? crypto.randomUUID(),
  operation: p.operation ?? 'create',
  target_email: p.target_email ?? 'ana@empresa.com',
  status: p.status ?? 'success',
  error_message: p.error_message ?? null,
  payload: p.payload ?? null,
  created_at: p.created_at ?? '2026-12-07T12:00:00.000Z',
});

describe('rotulos', () => {
  it('traduz as operacoes que a edge grava e mostra o resto cru', () => {
    expect(rotuloOperacao('deactivate')).toBe('Desativação de usuário');
    expect(rotuloOperacao('delete')).toBe('Exclusão de usuário');
    expect(rotuloOperacao('sync_groups')).toBe('sync_groups');
    expect(rotuloOperacao(null)).toBe('desconhecida');
  });
  it('traduz status e nao chama desconhecido de sucesso', () => {
    expect(rotuloStatus('success')).toBe('Sucesso');
    expect(rotuloStatus('error')).toBe('Erro');
    expect(rotuloStatus('pending')).toBe('pending');
    expect(rotuloStatus(undefined)).toBe('desconhecido');
  });
});

describe('operacaoDestrutiva', () => {
  it('destaca exclusao e desativacao', () => {
    expect(operacaoDestrutiva('delete')).toBe(true);
    expect(operacaoDestrutiva('deactivate')).toBe(true);
    expect(operacaoDestrutiva('create')).toBe(false);
    expect(operacaoDestrutiva('activate')).toBe(false);
  });
});

describe('limitesDoIntervalo', () => {
  it('cobre o dia local inteiro, do primeiro ao ultimo milissegundo', () => {
    const { desde, ateIso } = limitesDoIntervalo('2026-12-01', '2026-12-07');
    expect(new Date(desde as string).getTime()).toBe(new Date(2026, 11, 1, 0, 0, 0, 0).getTime());
    expect(new Date(ateIso as string).getTime()).toBe(new Date(2026, 11, 7, 23, 59, 59, 999).getTime());
  });
  it('data vazia ou malformada nao filtra', () => {
    expect(limitesDoIntervalo('', '')).toEqual({ desde: null, ateIso: null });
    expect(limitesDoIntervalo('07/12/2026', 'x')).toEqual({ desde: null, ateIso: null });
  });
  it('aceita so um dos lados', () => {
    const { desde, ateIso } = limitesDoIntervalo('2026-12-01', '');
    expect(desde).not.toBeNull();
    expect(ateIso).toBeNull();
  });
});

describe('intervaloInvertido', () => {
  it('detecta data inicial depois da final', () => {
    expect(intervaloInvertido('2026-12-08', '2026-12-07')).toBe(true);
  });
  it('mesmo dia e lado aberto sao validos', () => {
    expect(intervaloInvertido('2026-12-07', '2026-12-07')).toBe(false);
    expect(intervaloInvertido('2026-12-07', '')).toBe(false);
    expect(intervaloInvertido('', '')).toBe(false);
  });
});

describe('resumoScimLog', () => {
  it('conta sucesso, erro e so as destrutivas que concluiram', () => {
    const r = resumoScimLog([
      linha({ operation: 'create' }),
      linha({ operation: 'delete' }),
      linha({ operation: 'deactivate', status: 'error', error_message: 'user not found' }),
      linha({ operation: 'update', status: 'error' }),
    ]);
    expect(r).toEqual({ total: 4, sucesso: 2, erro: 2, destrutivas: 1 });
  });
  it('lista vazia zera tudo', () => {
    expect(resumoScimLog([])).toEqual({ total: 0, sucesso: 0, erro: 0, destrutivas: 0 });
  });
});
