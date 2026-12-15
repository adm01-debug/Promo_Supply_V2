// Portao do `eventos-despachante`: quem pode mandar despachar.
//
// Tres provas legitimas, um unico segredo no handler do kit:
//   * cron externo com `x-cron-secret` = `PROMO_EVENTOS_CRON_SECRET` (designio do
//     Finance para o mesmo despachante, RB-004);
//   * `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`;
//   * token conferido no proprio banco pela RPC `eventos_despachante_autorizado`,
//     que compara com os segredos do Vault (`promo_eventos_cron`,
//     `edge_invoke_service_key`).
//
// A terceira prova existe porque o valor do Vault nao aparece na env da edge:
// `public._invoke_edge_function` manda o `edge_invoke_service_key`, que pode nao ser
// igual a `SUPABASE_SERVICE_ROLE_KEY` (anon key, chave rotacionada, sb_secret_*).
// Sem ela, o cron do banco tomaria 401 a cada minuto e nada esvaziaria a outbox.
//
// O handler do kit compara um unico valor em `x-cron-secret`. Este portao normaliza
// todas as origens para esse header e devolve `null` no resto: sem portao,
// `verify_jwt = false` deixaria qualquer um esvaziar a outbox.
const TEMPO_IGUAL = (a: string, b: string): boolean => {
  if (a.length !== b.length) return false;
  let diferenca = 0;
  for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diferenca === 0;
};

const portador = (req: Request): string => {
  const cabecalho = req.headers.get('authorization') ?? '';
  const [tipo, valor] = cabecalho.split(' ');
  return tipo?.toLowerCase() === 'bearer' ? (valor ?? '').trim() : '';
};

/** Segredo usado quando a unica prova e a conferencia no banco. */
export const SEGREDO_NORMALIZADO = 'conferido_no_banco:promo_eventos_cron';

export interface PortaoDoDespachante {
  /** Segredo que o handler do kit espera em `x-cron-secret`. */
  segredoCron: string;
  /** `null` = recusado; caso contrario, a requisicao ja com o header certo. */
  autorizar(req: Request): Promise<Request | null>;
}

export function criarPortaoDoDespachante(opts: {
  segredoDoCron?: string | undefined;
  chaveDeServico?: string | undefined;
  /** Confere o token contra os segredos no Vault (RPC), sem depender da env. */
  conferirNoBanco?: ((token: string) => Promise<boolean>) | undefined;
}): PortaoDoDespachante | null {
  const doCron = (opts.segredoDoCron ?? '').trim();
  const daServico = (opts.chaveDeServico ?? '').trim();
  const conferirNoBanco = opts.conferirNoBanco;
  if (!doCron && !daServico && !conferirNoBanco) return null;
  const segredoCron = doCron || daServico || SEGREDO_NORMALIZADO;

  return {
    segredoCron,
    async autorizar(req) {
      const enviado = (req.headers.get('x-cron-secret') ?? '').trim();
      const bearer = portador(req);
      let autorizado = (doCron !== '' && TEMPO_IGUAL(enviado, doCron))
        || (daServico !== '' && TEMPO_IGUAL(bearer, daServico));

      if (!autorizado && conferirNoBanco) {
        const candidato = enviado || bearer;
        if (candidato.length >= 16) {
          autorizado = await conferirNoBanco(candidato).catch(() => false);
        }
      }
      if (!autorizado) return null;

      const copia = new Request(req.url, req);
      copia.headers.set('x-cron-secret', segredoCron);
      return copia;
    },
  };
}