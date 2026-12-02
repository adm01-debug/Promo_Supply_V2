import { describe, expect, it, vi } from 'vitest';

import { limparCachesPrivados } from '../limparCachesPrivados';

/** CacheStorage mínimo: só o que a função usa (`keys` e `delete`). */
function fakeCacheStorage(nomes: string[], opts: { falhaEm?: string[]; keysEstoura?: boolean } = {}) {
  const apagados: string[] = [];
  const api = {
    keys: vi.fn(async () => {
      if (opts.keysEstoura) throw new Error('caches indisponivel');
      return nomes;
    }),
    delete: vi.fn(async (n: string) => {
      if (opts.falhaEm?.includes(n)) throw new Error('falhou ao apagar ' + n);
      apagados.push(n);
      return true;
    }),
  };
  return { api: api as unknown as CacheStorage, apagados, spy: api };
}

// Nomes reais declarados em vite.config.ts (83-148).
const NOMES_REAIS = [
  'static-assets-cache',
  'supabase-storage-cache',
  'google-fonts-stylesheets',
  'google-fonts-webfonts',
  'pages-cache',
];

describe('limparCachesPrivados (etapa 019)', () => {
  it('apaga supabase-storage-cache, onde ficam nota fiscal e contrato baixados', async () => {
    const { api, apagados } = fakeCacheStorage(NOMES_REAIS);
    const r = await limparCachesPrivados(api);
    expect(r).toEqual(['supabase-storage-cache']);
    expect(apagados).toEqual(['supabase-storage-cache']);
  });

  it('nao apaga asset publico nem o shell da SPA (apagar so deixaria o app lento)', async () => {
    const { api, apagados } = fakeCacheStorage(NOMES_REAIS);
    await limparCachesPrivados(api);
    for (const publico of ['static-assets-cache', 'google-fonts-stylesheets', 'google-fonts-webfonts', 'pages-cache']) {
      expect(apagados).not.toContain(publico);
    }
  });

  it('apaga tambem o supabase-rest-cache legado de dispositivos antigos', async () => {
    // Antes de vite.config.ts:96-99 virar NetworkOnly, respostas de /rest/ ficavam
    // gravadas. O cache continua no navegador de quem usou o app naquela versao.
    const { api, apagados } = fakeCacheStorage(['supabase-rest-cache', 'supabase-storage-cache', 'pages-cache']);
    await limparCachesPrivados(api);
    expect(apagados.sort()).toEqual(['supabase-rest-cache', 'supabase-storage-cache']);
  });

  it('um cache que nao apaga nao impede os outros de apagar', async () => {
    const { api, apagados } = fakeCacheStorage(
      ['supabase-storage-cache', 'supabase-rest-cache'],
      { falhaEm: ['supabase-storage-cache'] },
    );
    const r = await limparCachesPrivados(api);
    expect(apagados).toEqual(['supabase-rest-cache']);
    expect(r).toEqual(['supabase-rest-cache']);
  });

  it('API de cache indisponivel nao estoura — nao pode travar a saida do usuario', async () => {
    const { api } = fakeCacheStorage([], { keysEstoura: true });
    await expect(limparCachesPrivados(api)).resolves.toEqual([]);
  });

  it('navegador sem a API caches devolve lista vazia, sem acessar nada', async () => {
    await expect(limparCachesPrivados(undefined as unknown as CacheStorage)).resolves.toEqual([]);
  });

  it('nada para apagar devolve vazio sem chamar delete', async () => {
    const { api, spy } = fakeCacheStorage(['static-assets-cache']);
    await expect(limparCachesPrivados(api)).resolves.toEqual([]);
    expect(spy.delete).not.toHaveBeenCalled();
  });
});
