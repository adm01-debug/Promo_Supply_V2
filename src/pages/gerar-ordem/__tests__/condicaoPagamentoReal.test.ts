import { describe, it, expect } from 'vitest';
import {
  rotuloCondicaoPagamento,
  buildWhatsAppMessage,
  buildEmailMessage,
} from '@/pages/gerar-ordem/gerarOrdemHelpers';

// QA J4-12: a condicao de pagamento ia CRAVADA como "A vista via PIX" nos dois
// documentos que saem para o fornecedor -- WhatsApp e e-mail -- como clausula
// comercial da ordem de compra. Medido em producao: as 61 cotacoes e os 34
// pedidos sao 30 DDL ou 28 DDL; nenhum e a vista. A OC afirmava ao fornecedor
// uma condicao que a empresa nao praticava.

const solicitacao = {
  produto: 'Caneca personalizada',
  quantidadeReal: 500,
  valorUnitario: 12.5,
  prazoEntrega: '2026-12-20T00:00:00.000Z',
  tipo: 'PE_LISO',
  titulo: 'Caneca',
} as unknown as Parameters<typeof buildWhatsAppMessage>[1];

const fornecedor = { nome_fantasia: 'XBZ', razao_social: 'XBZ Brindes LTDA' };

describe('rotuloCondicaoPagamento (QA J4-12)', () => {
  it('usa a condicao da cotacao quando existe', () => {
    expect(rotuloCondicaoPagamento('30 DDL')).toBe('30 DDL');
    expect(rotuloCondicaoPagamento('  28 DDL  ')).toBe('28 DDL');
  });

  it('sem condicao, diz que nao foi informada em vez de inventar uma', () => {
    for (const vazio of [null, undefined, '', '   ']) {
      expect(rotuloCondicaoPagamento(vazio)).toBe('nao informada na cotacao');
    }
  });
});

describe('documentos que vao ao fornecedor nao cravam a condicao (QA J4-12)', () => {
  it('o WhatsApp leva a condicao da cotacao, nao "A vista via PIX"', () => {
    const msg = buildWhatsAppMessage(fornecedor, solicitacao, 'OC-1', 6250, 0, 0, '', '30 DDL');

    expect(msg).toContain('30 DDL');
    expect(msg).not.toMatch(/vista via PIX/i);
  });

  it('o e-mail leva a condicao da cotacao, nao "A vista via PIX"', () => {
    const { corpo } = buildEmailMessage(solicitacao, 'OC-1', 6250, 6250, 0, 0, '', null, '28 DDL');

    expect(corpo).toContain('28 DDL');
    expect(corpo).not.toMatch(/vista via PIX/i);
  });

  it('sem condicao na cotacao, nenhum dos dois afirma uma condicao', () => {
    const msg = buildWhatsAppMessage(fornecedor, solicitacao, 'OC-1', 6250, 0, 0, '', null);
    const { corpo } = buildEmailMessage(solicitacao, 'OC-1', 6250, 6250, 0, 0, '', null, null);

    for (const texto of [msg, corpo]) {
      expect(texto).toContain('nao informada na cotacao');
      expect(texto).not.toMatch(/vista via PIX/i);
    }
  });
});
