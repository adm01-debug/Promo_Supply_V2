/**
 * Prova que o client Supabase do front carimba `x-request-id` em toda chamada
 * e que o valor muda a cada requisicao (um `global.headers` fixo nao serviria:
 * todas as chamadas da aba chegariam na edge com o mesmo id).
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchComRequestId } from '../client';
import { getSessionId } from '@/lib/requestId';

const HEADER = 'x-request-id';

const capturar = (chamada: [unknown, RequestInit | undefined]): string | null =>
  new Headers(chamada[1]?.headers).get(HEADER);

describe('fetchComRequestId', () => {
  let fetchStub: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    fetchStub = vi.fn(async () => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', fetchStub);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('manda x-request-id em toda chamada', async () => {
    await fetchComRequestId('https://exemplo.supabase.co/rest/v1/pedidos');

    expect(fetchStub).toHaveBeenCalledTimes(1);
    const id = capturar(fetchStub.mock.calls[0] as [unknown, RequestInit | undefined]);
    expect(id).toBeTruthy();
    expect(id!.startsWith(`${getSessionId()}-`)).toBe(true);
  });

  it('gera um id diferente por requisicao, com o mesmo prefixo de sessao', async () => {
    await fetchComRequestId('https://exemplo.supabase.co/rest/v1/a');
    await fetchComRequestId('https://exemplo.supabase.co/rest/v1/b');

    const primeiro = capturar(fetchStub.mock.calls[0] as [unknown, RequestInit | undefined]);
    const segundo = capturar(fetchStub.mock.calls[1] as [unknown, RequestInit | undefined]);

    expect(primeiro).not.toBe(segundo);
    expect(primeiro!.split('-').slice(0, -1).join('-')).toBe(getSessionId());
    expect(segundo!.split('-').slice(0, -1).join('-')).toBe(getSessionId());
  });

  it('preserva os headers do caller e um x-request-id ja definido', async () => {
    await fetchComRequestId('https://exemplo.supabase.co/functions/v1/telemetry', {
      method: 'POST',
      headers: { Authorization: 'Bearer token-de-teste', [HEADER]: 'id-do-caller' },
    });

    const enviados = new Headers(
      (fetchStub.mock.calls[0] as [unknown, RequestInit])[1].headers,
    );
    expect(enviados.get(HEADER)).toBe('id-do-caller');
    expect(enviados.get('Authorization')).toBe('Bearer token-de-teste');
  });
});
