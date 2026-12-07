import { describe, it, expect } from 'vitest';
import {
  acaoCarrinhoLabel, campoHistoricoLabel, filtrarCarrinhoLog, usuarioLogLabel, valorHistoricoLabel,
  type XbzCarrinhoLogRow,
} from '../xbzAuditoria';

const log = (over: Partial<XbzCarrinhoLogRow>): XbzCarrinhoLogRow => ({
  id: '1', user_id: '11111111-aaaa-bbbb-cccc-222222222222', action: 'gerarPedidos',
  payload: { pedido: 'P0053712' }, response_status: 200, success: true, error_message: null,
  created_at: '2026-12-06T12:00:00Z', ...over,
});

describe('valorHistoricoLabel', () => {
  it('traduz o codigo de pagamento gravado como texto', () => {
    expect(valorHistoricoLabel('idLoteDebitoStatus', '0')).toBe('Pendente (0)');
    expect(valorHistoricoLabel('idLoteDebitoStatus', '3')).toBe('Pago (3)');
    expect(valorHistoricoLabel('idLoteDebitoStatus', '9')).toBe('Código 9');
  });
  it('junta as linhas do status logistico e nao inventa valor para vazio', () => {
    expect(valorHistoricoLabel('statusLogistico', 'RETIRADO\nDATA: 03/12/26')).toBe('RETIRADO · DATA: 03/12/26');
    expect(valorHistoricoLabel('statusLogistico', null)).toBe('—');
    expect(valorHistoricoLabel('statusLogistico', '  ')).toBe('—');
  });
});

describe('rotulos', () => {
  it('usa o nome conhecido e mantem a chave desconhecida', () => {
    expect(campoHistoricoLabel('statusLogistico')).toBe('Status logístico');
    expect(campoHistoricoLabel('outro')).toBe('outro');
    expect(acaoCarrinhoLabel('cancelarPedido')).toBe('Pedido cancelado');
    expect(acaoCarrinhoLabel('novaAcao')).toBe('novaAcao');
  });
  it('mostra o nome do usuario, o id curto sem perfil ou Sistema sem usuario', () => {
    const id = '11111111-aaaa-bbbb-cccc-222222222222';
    expect(usuarioLogLabel(id, { [id]: 'Ana' })).toBe('Ana');
    expect(usuarioLogLabel(id, {})).toBe('11111111…');
    expect(usuarioLogLabel(null, {})).toBe('Sistema');
  });
});

describe('filtrarCarrinhoLog', () => {
  const id = '11111111-aaaa-bbbb-cccc-222222222222';
  const rows = [
    log({ id: 'a' }),
    log({ id: 'b', action: 'itemRemover', payload: { item: 7 }, success: false, error_message: 'Item não encontrado', user_id: null }),
  ];
  it('sem termo devolve tudo', () => {
    expect(filtrarCarrinhoLog(rows, '  ', {})).toHaveLength(2);
  });
  it('acha por nome, erro e numero de pedido no payload', () => {
    expect(filtrarCarrinhoLog(rows, 'ana', { [id]: 'Ana Souza' }).map((r) => r.id)).toEqual(['a']);
    expect(filtrarCarrinhoLog(rows, 'não encontrado', {}).map((r) => r.id)).toEqual(['b']);
    expect(filtrarCarrinhoLog(rows, 'p0053712', {}).map((r) => r.id)).toEqual(['a']);
    expect(filtrarCarrinhoLog(rows, 'inexistente', {})).toEqual([]);
  });
});
