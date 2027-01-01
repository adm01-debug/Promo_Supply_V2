import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import React from 'react';

const h = vi.hoisted(() => ({
  rpc: vi.fn(),
  from: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() },
}));

vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: h.rpc, from: h.from } }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import { usePedidoOcorrencias } from '../usePedidoOcorrencias';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{children}</QueryClientProvider>
);

function consultaFalsa(linhas: unknown[] | { error: { message: string } }) {
  const order = vi.fn().mockResolvedValue(
    Array.isArray(linhas) ? { data: linhas, error: null } : { data: null, error: linhas.error },
  );
  const eq = vi.fn().mockReturnValue({ order });
  const select = vi.fn().mockReturnValue({ eq });
  h.from.mockReturnValue({ select });
  return { select, eq, order };
}

describe('RN-34 · usePedidoOcorrencias', () => {
  beforeEach(() => {
    h.rpc.mockReset();
    h.from.mockReset();
    Object.values(h.toast).forEach((f) => f.mockReset());
  });

  it('lê as ocorrências da OC, mais recentes primeiro', async () => {
    const q = consultaFalsa([{ id: 'oc1', motivo: 'reprovado' }]);
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await waitFor(() => expect(result.current.data).toHaveLength(1));
    expect(h.from).toHaveBeenCalledWith('pedido_ocorrencias');
    expect(q.eq).toHaveBeenCalledWith('pedido_id', 'ped1');
    expect(q.order).toHaveBeenCalledWith('aberta_em', { ascending: false });
    // O payload do Estoki e a identificacao do item divergente precisam vir na consulta:
    // sem eles a tela volta a mostrar so "divergencia no recebimento", sem o que foi apontado.
    const colunas = q.select.mock.calls[0][0] as string;
    ['detalhes', 'champions_item_id', 'champions_pedido_id', 'singu_fornecedor_id'].forEach((c) =>
      expect(colunas).toContain(c),
    );
  });

  it('não consulta sem pedido', () => {
    renderHook(() => usePedidoOcorrencias(undefined), { wrapper });
    expect(h.from).not.toHaveBeenCalled();
  });

  it('envia erro de leitura em vez de lista vazia silenciosa', async () => {
    consultaFalsa({ error: { message: 'permission denied' } });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.data).toBeUndefined();
  });

  it('encerra a ocorrência com a resolução e avisa que o saldo foi liberado', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({ data: { repetido: false, ocorrencias_abertas: 0, parcelas_liberadas: 1 }, error: null });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'reposicao', resolucao: '  reposição enviada  ' });
    });

    expect(h.rpc).toHaveBeenCalledWith('fechar_ocorrencia_fornecedor', {
      p_ocorrencia_id: 'oc1',
      p_resolucao: 'reposição enviada',
      p_desfecho: 'reposicao',
      p_valor_abatimento: null,
      p_ja_reprovadas: null,
    });
    expect(h.toast.success).toHaveBeenCalledWith(
      'Ocorrência encerrada: o saldo retido foi liberado para o pagamento.',
    );
    expect(result.current.encerrando).toBeNull();
  });

  it('mantém o saldo retido quando ainda há outra ocorrência aberta', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({ data: { repetido: false, ocorrencias_abertas: 1, parcelas_liberadas: 0 }, error: null });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'reposicao', resolucao: '' });
    });

    expect(h.rpc).toHaveBeenCalledWith('fechar_ocorrencia_fornecedor', {
      p_ocorrencia_id: 'oc1', p_resolucao: null, p_desfecho: 'reposicao', p_valor_abatimento: null,
      p_ja_reprovadas: null,
    });
    expect(h.toast.success).toHaveBeenCalledWith(
      'Ocorrência encerrada. Ainda há outra aberta nesta OC, então o saldo segue retido.',
    );
  });

  it('encerrar com peça reprovada diz por que o saldo segue retido', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({
      data: { repetido: false, ocorrencias_abertas: 0, parcelas_liberadas: 0, saldo_retido_por: 'peca_reprovada' }, error: null,
    });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'reposicao', resolucao: 'fornecedor vai repor' });
    });

    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.info).toHaveBeenCalledWith(expect.stringMatching(/segue retido: há peça reprovada/));
  });

  it('ocorrência já encerrada não altera nada', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({ data: { repetido: true }, error: null });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'reposicao', resolucao: 'x' });
    });

    expect(h.toast.info).toHaveBeenCalledWith('Esta ocorrência já estava encerrada. Nada foi alterado.');
  });

  it('erro do banco vira aviso de erro e não deixa a linha travada', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({ data: null, error: { message: 'ocorrencia_de_outro_tenant: sem acesso' } });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'reposicao', resolucao: 'x' });
    });

    expect(h.toast.error).toHaveBeenCalledWith('Não foi possível encerrar a ocorrência: sem acesso');
    expect(result.current.encerrando).toBeNull();
  });

  it('desconto que não vale nada em ordem encerrada é explicado', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({ data: { repetido: false, ocorrencias_abertas: 0, parcelas_liberadas: 0, desconto_aplicado: 0 }, error: null });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'abatimento', resolucao: '', valorAbatimento: 50 });
    });

    expect(h.toast.info).toHaveBeenCalledWith(expect.stringMatching(/vale R\$\s0,00: a ordem já foi encerrada/));
  });

  it('desconto por peça reprovada diz que falta o Estoque aprovar', async () => {
    consultaFalsa([]);
    h.rpc.mockResolvedValue({
      data: { repetido: false, ocorrencias_abertas: 0, parcelas_liberadas: 0, saldo_retido_por: 'aguarda_estoque_aprovar', aguarda_aprovacao_de: 10 }, error: null,
    });
    const { result } = renderHook(() => usePedidoOcorrencias('ped1'), { wrapper });

    await act(async () => {
      await result.current.encerrar('oc1', { desfecho: 'abatimento', resolucao: '', valorAbatimento: 50 });
    });

    expect(h.toast.info).toHaveBeenCalledWith(expect.stringMatching(/O desconto foi combinado; falta o Estoque aprovar as 10 peças/));
  });
});
