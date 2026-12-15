// Portao do `eventos-despachante`: quem pode mandar despachar.
//
// Duas origens legitimas, um segredo so no handler do kit:
//   * o cron do banco chama via `public._invoke_edge_function`, que manda
//     `Authorization: Bearer <edge_invoke_service_key do Vault>` (mesmo caminho
//     dos outros 20 jobs deste projeto);
//   * um cron externo pode mandar `x-cron-secret` com o valor de
//     `PROMO_EVENTOS_CRON_SECRET` (o desenho do Finance, RB-004).
//
// O handler do kit compara um unico valor em `x-cron-secret`. Este portao
// normaliza as duas origens para esse header e devolve `null` no resto: sem
// portao, `verify_jwt = false` deixaria qualquer um esvaziar a outbox.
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

export interface PortaoDoDespachante {
  /** Segredo que o handler do kit espera em `x-cron-secret`. */
  segredoCron: string;
  /** `null` = recusado; caso contrario, a requisicao ja com o header certo. */
  autorizar(req: Request): Request | null;
}

export function criarPortaoDoDespachante(opts: {
  segredoDoCron: string | undefined;
  chaveDeServico: string | undefined;
}): PortaoDoDespachante | null {
  const doCron = (opts.segredoDoCron ?? '').trim();
  const daServico = (opts.chaveDeServico ?? '').trim();
  const segredoCron = doCron || daServico;
  if (!segredoCron) return null;

  return {
    segredoCron,
    autorizar(req) {
      const enviado = (req.headers.get('x-cron-secret') ?? '').trim();
      const autorizado = (doCron !== '' && TEMPO_IGUAL(enviado, doCron))
        || (daServico !== '' && TEMPO_IGUAL(portador(req), daServico));
      if (!autorizado) return null;
      const copia = new Request(req.url, req);
      copia.headers.set('x-cron-secret', segredoCron);
      return copia;
    },
  };
}