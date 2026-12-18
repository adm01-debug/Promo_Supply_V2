/**
 * QA J5-07: o quadro de acompanhamento nao avancava NENHUM pedido.
 *
 * O banco so aceita `pendente -> aprovado` (`TRANSICOES_PEDIDO_BANCO`), e a coluna
 * que grava `aprovado` e a "Aguard. Pagamento". Mas `mapPedidoStatus('aprovado')`
 * devolvia `PEDIDO_GERADO`, da coluna anterior: o arraste gravava no banco, o toast
 * dizia "atualizado para Aguardando Pagamento", a releitura trazia o card de volta
 * para "Processamento", e a coluna de pagamento (e o filtro `AGUARDANDO_PAGAMENTO`
 * da lista) ficava vazia para sempre. O unico outro caminho, arrastar direto para
 * "Em Transito", o banco recusa a partir de `pendente`.
 *
 * Este teste percorre o ciclo inteiro pela regra real: para cada passo, o que a
 * coluna grava tem de ser aceito pelo banco E voltar para a MESMA coluna na
 * releitura.
 */
import { describe, it, expect } from 'vitest';
import { mapPedidoStatus, avaliarAlteracaoStatusKanban } from '../AcompanhamentoHelpers';

/** Passos do quadro: de que status do banco se parte, para que coluna se arrasta. */
const CAMINHO: ReadonlyArray<{ deDB: string; paraColuna: string; gravaDB: string }> = [
  { deDB: 'pendente', paraColuna: 'AGUARDANDO_PAGAMENTO', gravaDB: 'aprovado' },
  { deDB: 'aprovado', paraColuna: 'EM_TRANSITO', gravaDB: 'em_transito' },
];

describe('Kanban de acompanhamento — o pedido avanca e o card nao volta', () => {
  it.each(CAMINHO)('arrastar de $deDB para $paraColuna grava $gravaDB e o card fica la', (passo) => {
    const avaliacao = avaliarAlteracaoStatusKanban(passo.deDB, passo.paraColuna);

    expect(avaliacao.permitido).toBe(true);
    if (!avaliacao.permitido) return;
    expect(avaliacao.dbStatus).toBe(passo.gravaDB);
    // A volta: o status gravado tem de ser lido de novo como a MESMA coluna.
    expect(mapPedidoStatus(avaliacao.dbStatus)).toBe(passo.paraColuna);
  });

  it('o quadro nao e um beco sem saida: ha caminho de pendente ate em transito', () => {
    let statusDB = 'pendente';
    for (const passo of CAMINHO) {
      const avaliacao = avaliarAlteracaoStatusKanban(statusDB, passo.paraColuna);
      expect(avaliacao.permitido).toBe(true);
      if (!avaliacao.permitido) return;
      statusDB = avaliacao.dbStatus;
    }
    expect(statusDB).toBe('em_transito');
  });

  it('pendente direto para Em Transito continua recusado, como o banco recusa', () => {
    const avaliacao = avaliarAlteracaoStatusKanban('pendente', 'EM_TRANSITO');

    expect(avaliacao.permitido).toBe(false);
    if (avaliacao.permitido) return;
    expect(avaliacao.motivo).toBe('transicao-invalida');
  });

  it('nenhum status do banco e lido como PAGO — a coluna nao existe mais', () => {
    const statusDoBanco = ['pendente', 'aprovado', 'enviado', 'em_transito', 'entregue', 'parcial', 'cancelado'];

    expect(statusDoBanco.map(mapPedidoStatus)).not.toContain('PAGO');
  });
});
