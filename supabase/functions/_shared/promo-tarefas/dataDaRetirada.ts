/**
 * Retirada de acesso não espera por data malformada (0.23.4).
 *
 * `acesso.revogar`, `colaborador.desligado` e a ficha que tira alguém (status desligado ou
 * `ativo: false`) valem mesmo com a data ilegível, a do próprio aviso ou a de dentro dele: entra a
 * hora de chegada no lugar, e o que veio fica em `dados._datas_corrigidas` e no log. Recusar
 * deixaria a pessoa com o acesso até alguém ver a fila do remetente.
 *
 * Só depois da assinatura conferida. Os demais avisos seguem recusados com data ruim.
 */
const ISO = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?\s?(?:Z|[+-](\d{2})(?::?(\d{2}))?)?)?$/;

/** Data ou data e hora ISO 8601 que existe no calendário: o que JavaScript e Postgres leem igual. */
export function dataLegivel(v: unknown): v is string {
  const m = typeof v === 'string' ? ISO.exec(v) : null;
  if (!m) return false;
  const [ano, mes, dia, hora, min, seg, fusoH, fusoM] = m.slice(1).map((n) => Number(n ?? 0));
  return ano > 0 && mes >= 1 && mes <= 12 && dia >= 1 && dia <= new Date(Date.UTC(2000 + (ano % 400), mes, 0)).getUTCDate()
    && hora <= 23 && min <= 59 && seg <= 59 && fusoH <= 14 && fusoM <= 59;
}

type Objeto = Record<string, unknown>;
const objeto = (v: unknown): Objeto | null => (v && typeof v === 'object' && !Array.isArray(v) ? v as Objeto : null);
const texto = (v: unknown) => String(v ?? '').trim().toLowerCase();

/** O aviso tira o acesso de alguém? */
export function ehRetirada(tipo: unknown, dados: unknown): boolean {
  if (tipo === 'acesso.revogar' || tipo === 'colaborador.desligado') return true;
  const d = objeto(dados);
  return typeof tipo === 'string' && tipo.startsWith('colaborador.') && !!d && (texto(d.status) === 'desligado' || texto(d.ativo) === 'false');
}

/**
 * O corpo com as datas ilegíveis trocadas pela hora de chegada, ou o próprio corpo quando não há o
 * que trocar. `exigirHora`: o envelope v2 recusa aviso sem `ocorrido_em`; aí a falta também é coberta.
 */
export function corrigirDatasDaRetirada(corpo: Objeto, opts: { agoraMs?: number; exigirHora?: boolean } = {}): { corpo: Objeto; corrigidas: Record<string, string> } {
  const corrigidas: Record<string, string> = {};
  if (!ehRetirada(corpo.tipo, corpo.dados)) return { corpo, corrigidas };
  const agora = new Date(opts.agoraMs ?? Date.now()).toISOString();
  const guardar = (campo: string, v: unknown) => {
    corrigidas[campo] = v === undefined ? '(ausente)' : JSON.stringify(v).slice(0, 80);
  };
  const novo: Objeto = { ...corpo };
  const falta = corpo.ocorrido_em === undefined || corpo.ocorrido_em === null;
  if (falta ? opts.exigirHora : !dataLegivel(corpo.ocorrido_em)) {
    guardar('ocorrido_em', corpo.ocorrido_em);
    novo.ocorrido_em = agora;
  }
  const dados = objeto(corpo.dados);
  if (dados) {
    const d: Objeto = { ...dados };
    if (corpo.tipo === 'acesso.revogar') {
      const v = objeto(dados.vigencia);
      const vigencia: Objeto = { ...v };
      if (!v || !dataLegivel(v.inicio)) {
        guardar('dados.vigencia.inicio', v ? v.inicio : dados.vigencia);
        vigencia.inicio = agora;
      }
      // O fim não muda uma retirada: ilegível, sai.
      if (v && v.fim !== undefined && v.fim !== null && !dataLegivel(v.fim)) {
        guardar('dados.vigencia.fim', v.fim);
        delete vigencia.fim;
      }
      d.vigencia = vigencia;
    } else if (!dataLegivel(dados.atualizado_em)) {
      guardar('dados.atualizado_em', dados.atualizado_em);
      d.atualizado_em = agora;
    }
    if (Object.keys(corrigidas).length) novo.dados = { ...d, _datas_corrigidas: corrigidas };
  }
  return Object.keys(corrigidas).length ? { corpo: novo, corrigidas } : { corpo, corrigidas };
}
