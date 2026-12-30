/**
 * Acao em massa: a janela dizia "N atualizadas" com o N de tudo que foi enviado,
 * mesmo quando so parte mudava. Aqui o hook real fica ligado na janela real e o
 * teste cobra o numero que mudou, num aviso de sucesso so.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({
  linhas: [] as Array<{ id: string; status: string }>,
  gravadas: [] as Array<{ id: string }>,
  erroDeGravacao: null as { message: string } | null,
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
  decidir: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: { id: 'eu', email: 'eu@empresa.test' }, organizationId: 'org-1', tenantId: 'org-1' }),
}));
vi.mock('@/hooks/useApprovalWorkflow', () => ({ useApprovalWorkflow: () => ({ createWorkflow: vi.fn() }) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: h.toast }));
vi.mock('@/features/aprovacoes/decidirSolicitacao', () => ({ decidirSolicitacao: h.decidir }));
vi.mock('@/integrations/supabase/client', () => {
  const criarChain = () => {
    let gravando = false;
    const chain: Record<string, unknown> = {};
    for (const m of ['select', 'eq', 'in', 'order', 'range', 'limit', 'is']) chain[m] = () => chain;
    chain.update = () => { gravando = true; return chain; };
    chain.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve({
        data: gravando ? h.gravadas : h.linhas,
        error: gravando ? h.erroDeGravacao : null,
        count: h.linhas.length,
      }).then(ok);
    return chain;
  };
  return { supabase: { from: criarChain } };
});

import { BulkOperationsPreview } from '@/components/compras/BulkOperationsPreview';
import { useSolicitacoes } from '../useSolicitacoes';

function Janela({ destino }: { destino: string }) {
  const { solicitacoes, bulkUpdateStatus } = useSolicitacoes();
  if (solicitacoes.length === 0) return null;
  return (
    <BulkOperationsPreview
      entityType="solicitacoes"
      selectedItems={solicitacoes.map((s) => ({ id: s.id, title: s.id, status: s.status }))}
      availableActions={[{ id: 'approve', label: 'Aplicar', icon: () => null, targetStatus: destino }]}
      statusOptions={[]}
      onExecute={(_a, ids, o) => bulkUpdateStatus(ids, o?.targetStatus as 'aprovada')}
      onClose={() => {}}
    />
  );
}

const executar = async (destino: string) => {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Janela destino={destino} />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /aplicar/i }));
  fireEvent.click(screen.getByRole('button', { name: /confirmar/i }));
  await waitFor(() =>
    expect(h.toast.success.mock.calls.length + h.toast.error.mock.calls.length
      + h.toast.warning.mock.calls.length + h.toast.info.mock.calls.length).toBeGreaterThan(0));
  await act(async () => {});
};

const linhas = (...status: string[]) => status.map((s, i) => ({ id: `s${i + 1}`, status: s }));
const textos = (f: typeof h.toast.success) => f.mock.calls.map((c) => c[0] as string);
const decidida = { situacao: 'decidida', trilhaGravada: true };

beforeEach(() => {
  h.decidir.mockReset();
  h.gravadas = [];
  h.erroDeGravacao = null;
  Object.values(h.toast).forEach((f) => f.mockClear());
});

describe('acao em massa: o aviso conta o que mudou', () => {
  it('aprovacao parcial: um sucesso com o numero real e um aviso do que ficou', async () => {
    h.linhas = linhas('pendente', 'pendente', 'pendente', 'pendente');
    h.decidir
      .mockResolvedValueOnce(decidida)
      .mockResolvedValueOnce({ situacao: 'fluxo_aberto' })
      .mockResolvedValueOnce({ situacao: 'sem_permissao' })
      .mockResolvedValueOnce({ situacao: 'erro', mensagem: 'x' });
    await executar('aprovada');

    expect(textos(h.toast.success)).toEqual(['1 solicitações atualizado(s) com sucesso!']);
    expect(textos(h.toast.warning)).toEqual([
      '3 de 4 solicitação(ões) não atualizada(s): 1 com fluxo de aprovação aberto (decida em Aprovações); 1 sem permissão; 1 com erro.',
    ]);
  });

  it('aprovacao de tudo: um aviso so', async () => {
    h.linhas = linhas('pendente', 'pendente');
    h.decidir.mockResolvedValue(decidida);
    await executar('aprovada');

    expect(textos(h.toast.success)).toEqual(['2 solicitações atualizado(s) com sucesso!']);
    expect(h.toast.warning).not.toHaveBeenCalled();
  });

  it('quem ja esta aprovada nao e decidida de novo nem entra na conta', async () => {
    h.linhas = linhas('aprovada', 'pendente', 'pendente');
    h.decidir.mockResolvedValue(decidida);
    await executar('aprovada');

    expect(h.decidir.mock.calls.map((c) => c[0].solicitacaoId)).toEqual(['s2', 's3']);
    expect(textos(h.toast.success)).toEqual(['2 solicitações atualizado(s) com sucesso!']);
  });

  it('selecao toda ja no destino: nada e gravado nem comemorado', async () => {
    h.linhas = linhas('aprovada');
    await executar('aprovada');

    expect(h.decidir).not.toHaveBeenCalled();
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(textos(h.toast.info)).toEqual(['Os itens selecionados já estão neste status.']);
  });

  it('nada aprovado: so o erro', async () => {
    h.linhas = linhas('pendente');
    h.decidir.mockResolvedValue({ situacao: 'sem_permissao' });
    await executar('aprovada');

    expect(h.toast.success).not.toHaveBeenCalled();
    expect(textos(h.toast.error)).toEqual(['1 de 1 solicitação(ões) não atualizada(s): 1 sem permissão.']);
  });

  it('desfazer que volta so parte nao diz que desfez tudo', async () => {
    h.linhas = linhas('pendente', 'pendente');
    h.decidir.mockResolvedValue(decidida);
    await executar('rejeitada');

    h.gravadas = [{ id: 's1' }];
    await act(async () => { h.toast.success.mock.calls[0]?.[1].action.onClick(); });

    expect(textos(h.toast.error)).toEqual(['Falha ao desfazer parte da operacao']);
    expect(textos(h.toast.success)).toHaveLength(1);
  });

  it('transicao invalida e linha recusada pelo banco ficam fora da conta', async () => {
    h.linhas = linhas('pendente', 'pendente', 'concluida');
    h.gravadas = [{ id: 's1' }];
    await executar('cancelada');

    expect(textos(h.toast.success)).toEqual(['1 solicitações atualizado(s) com sucesso!']);
    expect(textos(h.toast.warning)).toEqual([
      '2 de 3 solicitação(ões) não atualizada(s): 1 com transição inválida a partir do status atual; 1 sem permissão.',
    ]);
  });

  it('aprovar ou rejeitar em lote nao manda o que o status atual nao permite', async () => {
    h.linhas = linhas('aprovada', 'pendente', 'concluida');
    h.decidir.mockResolvedValue(decidida);
    await executar('rejeitada');

    expect(h.decidir.mock.calls.map((c) => c[0].solicitacaoId)).toEqual(['s2']);
    expect(textos(h.toast.warning)).toEqual([
      '2 de 3 solicitação(ões) não atualizada(s): 2 com transição inválida a partir do status atual.',
    ]);
  });

  it('recusa do banco (objeto do PostgREST, nao Error) mostra o motivo', async () => {
    h.linhas = linhas('pendente');
    h.erroDeGravacao = { message: 'motivo vindo do banco' };
    await executar('cancelada');

    expect(textos(h.toast.error)).toEqual(['Erro ao atualizar: motivo vindo do banco']);
  });
});
