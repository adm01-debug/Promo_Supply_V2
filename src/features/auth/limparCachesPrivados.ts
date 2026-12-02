/**
 * Etapa 019 (camada 2): apaga do service worker os caches que guardam dado
 * privado do usuário que está saindo.
 *
 * Por que existe: `vite.config.ts:96-99` já passou as respostas de `/rest/` para
 * `NetworkOnly`, então dado de tabela não é mais gravado. Mas `vite.config.ts:101-105`
 * mantém `/storage/` em `CacheFirst` no cache `supabase-storage-cache` — e é ali
 * que ficam nota fiscal, contrato e comprovante baixados. Em navegador
 * compartilhado, esses arquivos continuavam legíveis para o próximo usuário.
 *
 * O `signOut` voluntário já limpava. Faltavam as duas saídas INVOLUNTÁRIAS:
 * sessão expirada/revogada (`SIGNED_OUT` sem logout do usuário) e logout feito
 * em outra aba (`handleStorageLogout`) — justamente os casos em que o usuário
 * não está olhando a tela.
 *
 * Fica num módulo próprio, fora do componente, para poder ser chamado dentro do
 * `useEffect` de `onAuthStateChange` sem entrar na lista de dependências (e para
 * ser testável sem montar o provider).
 */

/**
 * Caches que NÃO são apagados, de propósito:
 * - `static-assets-cache`, `google-fonts-*`: assets públicos, iguais para todos.
 * - `pages-cache`: é o shell da SPA (um `index.html` só), não tem dado de usuário.
 * Apagar esses dois só deixaria o próximo acesso mais lento, sem ganho de privacidade.
 */
const PREFIXO_PRIVADO = 'supabase-';

/**
 * @param cacheStorage injetável para teste; por padrão usa o do navegador.
 * @returns nomes dos caches efetivamente apagados (vazio se a API não existe ou falhou).
 */
export async function limparCachesPrivados(
  cacheStorage?: CacheStorage,
): Promise<string[]> {
  const caches =
    cacheStorage ?? (typeof window !== 'undefined' && 'caches' in window ? window.caches : undefined);
  if (!caches) return [];

  try {
    const nomes = await caches.keys();
    const privados = nomes.filter((n) => n.startsWith(PREFIXO_PRIVADO));
    const resultados = await Promise.all(
      privados.map(async (n) => {
        try {
          return (await caches.delete(n)) ? n : null;
        } catch {
          // Um cache que não apaga não pode impedir os outros de apagar.
          return null;
        }
      }),
    );
    return resultados.filter((n): n is string => n !== null);
  } catch {
    // Nunca bloquear a saída do usuário por causa da API de cache.
    return [];
  }
}
