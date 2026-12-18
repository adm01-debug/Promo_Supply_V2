/**
 * Alcada da SOLICITACAO DE COMPRA (DD-135, decisao do dono, 08/12/2026; papeis
 * revisados pelo dono em 13/12/2026: "diretor" absorve o antigo teto "socio",
 * "coordenador" da alcada mapeia para o valor 'coordinator' ja existente no enum
 * app_role, e "assistente" sempre auxilia o Coordenador ate R$ 5.000, nunca
 * decide sozinho).
 *
 * Funcao pura que decide QUEM aprova uma solicitacao e, quando a regra manda subir
 * por falta de resposta, PARA QUEM e QUANDO sobe. Nao le banco, nao grava, nao agenda.
 *
 * Substitui a regra provisoria de 06/12 (papel unico "administrador" aprova qualquer
 * valor em 24 h, gravada como dado por `20261205140000_backfill_alcada_aprovacao.sql`).
 * A alcada do PAGAMENTO e outra (Finance) e nao passa por aqui.
 *
 * Faixas (valor total da solicitacao, limites INCLUSIVOS no teto de cada faixa):
 *   ate R$ 2.500,00            aprova sozinha, registra e avisa o Coordenador de Compras
 *   R$ 2.500,01 a R$ 5.000     Assistente + Coordenador de Compras; sem resposta em 4 h, sobe ao diretor
 *   R$ 5.000,01 a R$ 10.000    Coordenador de Compras; sem resposta em 4 h, sobe ao diretor
 *   R$ 10.000,01 a R$ 50.000   Coordenador + diretor (diretor e o teto; nao sobe mais)
 *   acima de R$ 50.000         Coordenador + diretor, com no minimo 3 cotacoes anexadas
 * Excecoes que aprovam sozinhas:
 *   compra de evento ate R$ 10.000 (com aviso ao Coordenador)
 *   pedido repetido (mesmo item e mesmo fornecedor) com preco variando MENOS de 5%
 *   sobre a ultima compra
 * Fornecedor nao homologado: segue a regra existente (DD-43) e nao e decidido aqui.
 */

export type PapelAprovadorCompra = 'assistente' | 'coordenador_compras' | 'diretor';

// DD-135 (decisao do dono, 08/12/2026; papeis revisados 13/12/2026): unico lugar dos
// valores da alcada de solicitacao.
export const ALCADA_SOLICITACAO_DD135 = {
  /** Ate este valor (inclusive) a solicitacao aprova sozinha. */
  limiteAutoAprovacao: 2500,
  /** Ate este valor (inclusive), o assistente auxilia o Coordenador de Compras. */
  limiteAssistente: 5000,
  /** Ate este valor (inclusive) decide so o Coordenador de Compras. */
  limiteCoordenador: 10000,
  /** Ate este valor (inclusive) decidem Coordenador + diretor; acima exige cotacoes. */
  limiteDiretor: 50000,
  /** Compra de evento ate este valor (inclusive) aprova sozinha. */
  limiteEventoAutoAprovacao: 10000,
  /** Variacao de preco ESTRITAMENTE menor que isto sobre a ultima compra aprova sozinho (5%). */
  variacaoMaximaPedidoRepetidoPercentual: 5,
  /** Sem resposta do Coordenador neste prazo, sobe ao diretor. */
  horasAteSubirAoDiretor: 4,
  /** Cotacoes anexadas exigidas acima de `limiteDiretor`. */
  cotacoesMinimasAcimaDoLimiteDiretor: 3,
} as const;

export interface ItemDoPedido {
  itemId: string;
  fornecedorId: string;
  precoUnitario: number;
}

export interface EntradaAlcadaSolicitacao {
  /** Valor total da solicitacao, em reais. */
  valorTotal: number;
  /** Compra de evento (limite proprio de auto-aprovacao). */
  evento?: boolean;
  /** Fornecedor homologado? Nao homologado segue a regra DD-43 (nao decidida aqui). */
  fornecedorHomologado: boolean;
  /** Quantas cotacoes estao anexadas a solicitacao. */
  cotacoesAnexadas?: number;
  /** Item e fornecedor do pedido atual (para detectar pedido repetido). */
  pedido?: ItemDoPedido | null;
  /** Ultima compra conhecida do mesmo item/fornecedor. */
  ultimaCompra?: ItemDoPedido | null;
}

export type MotivoDaAlcada =
  | 'ate_limite_auto_aprovacao'
  | 'evento_ate_limite'
  | 'pedido_repetido_preco_estavel'
  | 'faixa_assistente_e_coordenador'
  | 'faixa_coordenador'
  | 'faixa_coordenador_e_diretor'
  | 'acima_do_limite_do_diretor';

export interface EscalonamentoPorPrazo {
  paraPapel: PapelAprovadorCompra;
  aposHoras: number;
}

export type DecisaoAlcadaSolicitacao =
  | { modo: 'valor_invalido' }
  | { modo: 'regra_dd43_fornecedor_nao_homologado' }
  | {
      modo: 'auto_aprovada';
      motivo: MotivoDaAlcada;
      /** Registrar quem/quando/valor na trilha: sempre. */
      registrar: true;
      avisarCoordenador: boolean;
    }
  | {
      modo: 'aprovacao';
      motivo: MotivoDaAlcada;
      /** Em ordem: o primeiro decide primeiro. */
      aprovadores: PapelAprovadorCompra[];
      escalonamento: EscalonamentoPorPrazo | null;
      cotacoesMinimas: number;
      /** Cotacoes que ainda faltam anexar (0 = ok). Maior que 0 bloqueia a decisao. */
      cotacoesFaltantes: number;
    };

const emCentavos = (valor: number): number => Math.round(valor * 100);

const valorValido = (valor: number): boolean => Number.isFinite(valor) && valor > 0;

/**
 * Pedido repetido: mesmo item e mesmo fornecedor da ultima compra e preco variando
 * menos de 5% (para cima ou para baixo). Em centavos inteiros para 4,99% e 5% nao
 * dependerem de ponto flutuante: exatamente 5% NAO conta.
 */
export function ehPedidoRepetidoComPrecoEstavel(
  pedido: ItemDoPedido | null | undefined,
  ultimaCompra: ItemDoPedido | null | undefined,
): boolean {
  if (!pedido || !ultimaCompra) return false;
  if (pedido.itemId !== ultimaCompra.itemId || pedido.fornecedorId !== ultimaCompra.fornecedorId) return false;
  if (!valorValido(pedido.precoUnitario) || !valorValido(ultimaCompra.precoUnitario)) return false;
  const diferenca = Math.abs(emCentavos(pedido.precoUnitario) - emCentavos(ultimaCompra.precoUnitario));
  return (
    diferenca * 100 <
    emCentavos(ultimaCompra.precoUnitario) * ALCADA_SOLICITACAO_DD135.variacaoMaximaPedidoRepetidoPercentual
  );
}

export function decidirAlcadaSolicitacao(entrada: EntradaAlcadaSolicitacao): DecisaoAlcadaSolicitacao {
  const regra = ALCADA_SOLICITACAO_DD135;
  if (!valorValido(entrada.valorTotal)) return { modo: 'valor_invalido' };

  // Fornecedor nao homologado: nenhuma auto-aprovacao daqui vale; segue a DD-43.
  if (!entrada.fornecedorHomologado) return { modo: 'regra_dd43_fornecedor_nao_homologado' };

  const valor = emCentavos(entrada.valorTotal);

  if (valor <= emCentavos(regra.limiteAutoAprovacao)) {
    return { modo: 'auto_aprovada', motivo: 'ate_limite_auto_aprovacao', registrar: true, avisarCoordenador: true };
  }
  if (entrada.evento && valor <= emCentavos(regra.limiteEventoAutoAprovacao)) {
    return { modo: 'auto_aprovada', motivo: 'evento_ate_limite', registrar: true, avisarCoordenador: true };
  }
  if (ehPedidoRepetidoComPrecoEstavel(entrada.pedido, entrada.ultimaCompra)) {
    return { modo: 'auto_aprovada', motivo: 'pedido_repetido_preco_estavel', registrar: true, avisarCoordenador: false };
  }

  if (valor <= emCentavos(regra.limiteAssistente)) {
    return {
      modo: 'aprovacao',
      motivo: 'faixa_assistente_e_coordenador',
      // Assistente sempre atua, mas so como auxiliar do Coordenador (decisao do
      // dono, 13/12/2026): nunca decide sozinho, nem acima deste teto.
      aprovadores: ['assistente', 'coordenador_compras'],
      escalonamento: { paraPapel: 'diretor', aposHoras: regra.horasAteSubirAoDiretor },
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    };
  }

  if (valor <= emCentavos(regra.limiteCoordenador)) {
    return {
      modo: 'aprovacao',
      motivo: 'faixa_coordenador',
      aprovadores: ['coordenador_compras'],
      escalonamento: { paraPapel: 'diretor', aposHoras: regra.horasAteSubirAoDiretor },
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    };
  }

  if (valor <= emCentavos(regra.limiteDiretor)) {
    return {
      modo: 'aprovacao',
      motivo: 'faixa_coordenador_e_diretor',
      aprovadores: ['coordenador_compras', 'diretor'],
      // Diretor e o teto da alcada (absorveu "socio" na revisao do dono de 13/12/2026).
      escalonamento: null,
      cotacoesMinimas: 0,
      cotacoesFaltantes: 0,
    };
  }

  const minimas = regra.cotacoesMinimasAcimaDoLimiteDiretor;
  return {
    modo: 'aprovacao',
    motivo: 'acima_do_limite_do_diretor',
    aprovadores: ['coordenador_compras', 'diretor'],
    // DD-135 nao define subida por prazo acima de R$ 50.000.
    escalonamento: null,
    cotacoesMinimas: minimas,
    cotacoesFaltantes: Math.max(0, minimas - Math.max(0, Math.floor(entrada.cotacoesAnexadas ?? 0))),
  };
}

export interface ResultadoEscalonamento {
  /** A regra manda subir agora? */
  escalar: boolean;
  /** Para quem sobe (null se a decisao nao escala por prazo). */
  paraPapel: PapelAprovadorCompra | null;
  /** Instante em que a subida vence (null se nao escala por prazo). */
  venceEm: Date | null;
}

/**
 * Para quem sobe e quando, dado o instante em que o fluxo abriu. Pura: quem agenda
 * (cron/edge) chama isto e executa a subida. Sem resposta ate `venceEm` (inclusive)
 * `escalar` vira true; fluxo ja respondido nunca sobe.
 */
export function calcularEscalonamentoAlcada(
  decisao: DecisaoAlcadaSolicitacao,
  abertaEm: Date,
  agora: Date,
  jaRespondida = false,
): ResultadoEscalonamento {
  if (decisao.modo !== 'aprovacao' || !decisao.escalonamento) {
    return { escalar: false, paraPapel: null, venceEm: null };
  }
  const { paraPapel, aposHoras } = decisao.escalonamento;
  const venceEm = new Date(abertaEm.getTime() + aposHoras * 3_600_000);
  return { escalar: !jaRespondida && agora.getTime() >= venceEm.getTime(), paraPapel, venceEm };
}

const ROTULO_PAPEL_APROVADOR: Record<PapelAprovadorCompra, string> = {
  assistente: 'Assistente',
  coordenador_compras: 'Coordenador de Compras',
  diretor: 'Diretor',
};

/**
 * Rotulo informativo (NAO normativo) da decisao de alcada, para exibir na
 * tela de aprovacoes enquanto a ligacao real espera decisao do dono
 * (docs/pendencias/_indice.md:259-273): o papel 'diretor' ja existe no enum
 * `app_role` (migration 20261213180000) mas ainda ZERO usuario em `user_roles`
 * tem esse papel, e quem chama `decidirAlcadaSolicitacao` para
 * gerar este rotulo normalmente nao tem `fornecedorHomologado` nem
 * `cotacoesAnexadas` reais (ver o chamador para a suposicao exata). Este
 * rotulo e SO LEITURA: nunca usar para liberar ou bloquear um botao de
 * aprovacao, nem para decidir quem e o aprovador de fato.
 */
export function rotuloInformativoAlcada(decisao: DecisaoAlcadaSolicitacao): string {
  switch (decisao.modo) {
    case 'valor_invalido':
      return 'Alçada DD-135: valor inválido';
    case 'regra_dd43_fornecedor_nao_homologado':
      return 'Alçada DD-135: fornecedor não homologado (regra DD-43)';
    case 'auto_aprovada':
      return 'Alçada DD-135: auto-aprovável';
    case 'aprovacao': {
      const papeis = decisao.aprovadores.map((papel) => ROTULO_PAPEL_APROVADOR[papel]).join(' + ');
      const faltam = decisao.cotacoesFaltantes > 0
        ? ` · faltam ${decisao.cotacoesFaltantes} cotação(ões)`
        : '';
      return `Alçada DD-135: ${papeis}${faltam}`;
    }
  }
}
