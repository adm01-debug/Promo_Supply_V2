/**
 * E369 — a Matriz de Alcada aceitava regra que nao consegue aprovar nada.
 *
 * Em producao as 3 faixas estavam com nome e prazo certos, todas apontando para
 * o mesmo usuario e com `escalacao_automatica=false` / `escalacao_para=null`:
 * 294 etapas venceram, 294 receberam lembrete e nenhuma subiu. A tela mostrava
 * a regra como ativa e nao avisava nada.
 *
 * Estas duas recusas sao o que o dado de producao prova que faltava. Regra
 * inativa continua podendo ser salva incompleta (e rascunho, nao alcada).
 */
export interface RegraDeAlcada {
  ativo?: boolean | null;
  aprovadores?: { user_id?: string | null }[] | null;
  escalacao_automatica?: boolean | null;
  escalacao_para?: string | null;
}

/** Motivo da recusa, ou `null` quando a regra pode ser gravada. */
export function regraDaAlcadaIncompleta(regra: RegraDeAlcada): string | null {
  if (regra.ativo === false) return null;

  const aprovadores = (regra.aprovadores ?? []).filter(
    (a) => typeof a?.user_id === 'string' && a.user_id.trim() !== '',
  );
  if (aprovadores.length === 0) {
    return 'Escolha pelo menos um aprovador: regra ativa sem aprovador nao aprova nada.';
  }

  if (regra.escalacao_automatica) {
    const destino = regra.escalacao_para;
    if (typeof destino !== 'string' || destino.trim() === '') {
      return 'Escalacao automatica ligada sem destino: escolha para quem a aprovacao sobe quando o prazo vence.';
    }
  }

  return null;
}

/**
 * Aviso (nao recusa): subir para quem ja aprova a faixa nao sobe nada — o
 * pedido volta para a mesma pessoa e vence de novo. E o caso de Joaquim como
 * aprovador interino das duas faixas (DD-135). A regra e salva; o operador e
 * avisado de que aquele pedido tera de ser aprovado por alguem, nao escalado.
 */
export function avisoEscalacaoParaMesmoAprovador(regra: RegraDeAlcada): string | null {
  if (!regra.escalacao_automatica) return null;
  const destino = regra.escalacao_para;
  if (typeof destino !== 'string' || destino.trim() === '') return null;
  const aprovadores = (regra.aprovadores ?? []).filter(
    (a) => typeof a?.user_id === 'string' && a.user_id.trim() !== '',
  );
  if (!aprovadores.some((a) => a.user_id === destino)) return null;
  return 'O destino escolhido ja aprova esta faixa: quando o prazo vencer o pedido sera avisado de novo em vez de subir. Escolha outra pessoa se ele precisa chegar a alguem acima.';
}
