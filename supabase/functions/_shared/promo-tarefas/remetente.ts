/**
 * Quem mandou? (0.23.3) A chave identifica o sistema, e cada sistema só manda o que publica.
 *
 * Até a 0.23.2 a porta tinha uma lista de chaves e não sabia de quem era cada uma: qualquer
 * sistema da malha com a chave podia mandar `acesso.provisionar` e criar um administrador.
 *
 * Cada remetente tem a própria variável na porta, com a chave (ou as chaves, na troca):
 *
 *   PROMO_EVENTOS_DE_DP       = <chave do Departamento Pessoal>
 *   PROMO_EVENTOS_DE_ESTOKI   = {"ativa":"...","proxima":"..."}
 *
 * O nome depois de `DE_` é o do registro de contratos (`sistemas`, em contratos/registro.json).
 * Acrescentar um remetente não mexe na chave dos outros. O campo `origem` do envelope não vale
 * como prova: é texto que o remetente escreve.
 *
 * A lista antiga (PROMO_EVENTOS_WEBHOOK_SECRETS, PROMO_TAREFAS_WEBHOOK_SECRETS) segue valendo
 * na transição, para o que não dá poder a ninguém. PROMO_EVENTOS_REMETENTE=exigir desliga isso.
 */
import { REGISTRO, type Registro } from './contratos.gerado.ts';
import { lerSegredos } from './assinatura.ts';
import { lerChaves, todasAsChaves } from './envelope.ts';
import { json } from './http.ts';

/** Nome do sistema (como em `sistemas` do registro) → as chaves dele. */
export type ChavesPorRemetente = Record<string, string[]>;

const VARIAVEL = /^PROMO_EVENTOS_DE_([A-Z0-9_]+)$/;

/**
 * Lê todas as `PROMO_EVENTOS_DE_*` do ambiente (`Deno.env.toObject()`). Chave que está em qualquer das
 * duas listas comuns não é de ninguém: fica de fora nas duas portas, mesmo quando a porta só usa uma.
 */
export function lerRemetentes(ambiente: Record<string, string | undefined>): ChavesPorRemetente {
  const saida: ChavesPorRemetente = {};
  const comuns = new Set(['PROMO_EVENTOS_WEBHOOK_SECRETS', 'PROMO_TAREFAS_WEBHOOK_SECRETS']
    .flatMap((v) => [...todasAsChaves(lerChaves(ambiente[v])), ...lerSegredos(ambiente[v])]));
  for (const [nome, valor] of Object.entries(ambiente)) {
    const m = VARIAVEL.exec(nome);
    if (!m) continue;
    const chaves = todasAsChaves(lerChaves(valor)).filter((c) => !comuns.has(c));
    if (chaves.length) saida[m[1].toLowerCase()] = chaves;
  }
  return saida;
}

export type ModoRemetente = 'transicao' | 'exigir';

/** PROMO_EVENTOS_REMETENTE: `exigir` só aceita remetente identificado; qualquer outra coisa = transição. */
export function lerModoRemetente(valor: string | undefined | null): ModoRemetente {
  return valor === 'exigir' ? 'exigir' : 'transicao';
}

function recusa(codigo: string, mensagem: string): Response {
  return json({ erro: codigo, codigo, mensagem }, 403);
}

/** `null` = pode seguir. `remetente` nulo = assinou com a chave comum: não se sabe quem é. */
export function conferirRemetente(opts: {
  remetente: string | null;
  tipo: string;
  /** `origem` do envelope: texto de quem manda. Não prova nada, mas não pode dizer que é outro (0.23.4). */
  origem?: string | null;
  modo?: ModoRemetente;
  registro?: Registro;
}): Response | null {
  const registro = opts.registro ?? REGISTRO;
  const contratos = registro.eventos.filter((e) => e.tipo === opts.tipo);
  if (!opts.remetente) {
    if (opts.modo === 'exigir' || contratos.some((e) => e.so_identificado)) {
      return recusa('remetente_nao_identificado', 'este aviso só entra com a chave própria do sistema que o publica');
    }
    return null;
  }
  const sistema = registro.sistemas?.[opts.remetente];
  if (!sistema) return recusa('remetente_desconhecido', `"${opts.remetente}" não está em sistemas, no registro de contratos`);
  // Tipo fora do registro segue: quem decide sobre ele é o modo do contrato (`exigir` recusa).
  // "promo-tarefas (...)" no dono = qualquer sistema que tem o kit pode publicar.
  const publica = contratos.length === 0
    || contratos.some((e) => e.dono.startsWith('promo-tarefas') || e.dono.includes(sistema));
  if (!publica) return recusa('tipo_de_outro_sistema', `${sistema} não publica ${opts.tipo}`);
  // Só nome curto de OUTRO sistema é recusado: nome livre ("promo-supply", "erp") continua passando.
  const dito = (opts.origem ?? '').trim().toLowerCase();
  if (dito !== opts.remetente && registro.sistemas?.[dito]) {
    return recusa('origem_nao_confere', `a chave é de "${opts.remetente}" e o aviso diz que veio de "${dito}"`);
  }
  return null;
}
