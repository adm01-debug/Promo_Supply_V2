/**
 * Roteador da `eventos-inbox`: uma URL, mais de um tipo de evento.
 *
 * Por que existe: o destino `supply` do Estoki e o do Finance apontam para esta mesma edge
 * (`/functions/v1/eventos-inbox`), e cada tipo tem seu proprio efeito de negocio. Antes so
 * `pagamento.efetuado` era aceito e todo o resto respondia 422, o que fazia o despachante do
 * Estoki desistir do `triagem.ok`.
 *
 * O corpo e lido uma vez e reconstruido byte a byte para o handler do tipo — a assinatura
 * HMAC e sobre `<x-timestamp>.<corpo cru>`, entao o handler continua conferindo a mesma
 * assinatura que o remetente mandou.
 *
 * Tipo sem efeito de negocio proprio aqui cai no `generico` (o recebedor do kit, que grava
 * em `evento_inbox` sem duplicar). So quando NAO ha generico o tipo sem receptor responde
 * 422 `tipo_nao_suportado`, e so depois de assinar.
 */
import { json, lerPostAssinado } from '../_shared/promo-tarefas/http.ts';

export type HandlerDeEvento = (req: Request) => Promise<Response>;

/** Tipo do corpo, lido sem confiar no JSON: serve so para escolher o handler. */
export function tipoDoCorpo(texto: string): string | null {
  try {
    const corpo = JSON.parse(texto);
    const tipo = corpo?.tipo;
    return typeof tipo === 'string' && tipo ? tipo : null;
  } catch {
    return null;
  }
}

/** Os mesmos cabecalhos, sem os que o novo Request recalcula (tamanho e host). */
export function semTamanho(cabecalhos: Headers): Headers {
  const copia = new Headers(cabecalhos);
  copia.delete('content-length');
  copia.delete('host');
  return copia;
}

export function criarRoteadorDeEventos(opts: {
  handlers: Record<string, HandlerDeEvento>;
  /** Recebedor generico do kit: grava o evento que nao tem efeito proprio e responde 2xx. */
  generico?: HandlerDeEvento;
  segredos: string[];
  agoraMs?: () => number;
}): HandlerDeEvento {
  return async (req) => {
    if (req.method !== 'POST') return json({ erro: 'metodo_nao_permitido' }, 405);
    const texto = await req.text();
    const nova = new Request(req.url, { method: 'POST', headers: semTamanho(req.headers), body: texto });
    const tipo = tipoDoCorpo(texto);
    const handler = tipo ? opts.handlers[tipo] : undefined;
    if (handler) return handler(nova);
    if (opts.generico) return opts.generico(nova);

    const lido = await lerPostAssinado(nova, opts.segredos, opts.agoraMs?.());
    if ('resposta' in lido) return lido.resposta;
    return json({ erro: 'tipo_nao_suportado', tipo: lido.corpo.tipo }, 422);
  };
}