import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Antes da migration 20261220140000 nenhuma tela lia o prefixo
// documentos/.../solicitacoes/<id>/: o anexo subia e nunca mais era visto.
const buscar = vi.fn();
const resolver = vi.fn();
const abrirJanela = vi.fn();

vi.mock('@/features/solicitacoes/anexos', async (original) => {
  const real = await original<typeof import('@/features/solicitacoes/anexos')>();
  return { ...real, buscarAnexosDaSolicitacao: (...a: unknown[]) => buscar(...a) };
});
vi.mock('@/lib/storageFiles', () => ({ resolveStoredFileUrl: (...a: unknown[]) => resolver(...a) }));
vi.mock('@/lib/feedbackToast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));
vi.mock('@/lib/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() } }));

import { SolicitacaoAnexos } from '../SolicitacaoAnexos';

const ANEXOS = [
  { caminho: 't/u/solicitacoes/s1/1700000000-arte final.pdf', nome: '1700000000-arte final.pdf', tamanho_bytes: 2048, enviado_em: '2026-12-17T10:00:00Z' },
  { caminho: 't/u/solicitacoes/s1/1700000001-brief.docx', nome: '1700000001-brief.docx', tamanho_bytes: null, enviado_em: '2026-12-17T11:00:00Z' },
];

const renderizar = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <SolicitacaoAnexos solicitacaoId="s1" />
    </QueryClientProvider>,
  );
};

describe('SolicitacaoAnexos', () => {
  beforeEach(() => {
    buscar.mockReset();
    resolver.mockReset();
    abrirJanela.mockReset();
    vi.stubGlobal('open', abrirJanela);
  });

  it('nao consulta nada antes de abrir: um cartao por solicitacao nao vira N consultas', () => {
    buscar.mockResolvedValue(ANEXOS);
    renderizar();
    expect(buscar).not.toHaveBeenCalled();
    expect(screen.getByTestId('alternar-anexos').getAttribute('aria-expanded')).toBe('false');
  });

  it('ao abrir, lista os anexos com nome sem carimbo, tamanho e data', async () => {
    buscar.mockResolvedValue(ANEXOS);
    renderizar();
    fireEvent.click(screen.getByTestId('alternar-anexos'));

    expect(await screen.findByText('arte final.pdf')).toBeTruthy();
    expect(screen.getByText('brief.docx')).toBeTruthy();
    expect(screen.getByText('2 anexos')).toBeTruthy();
    // metadado de tamanho ausente aparece como traco, nao "NaN"
    expect(screen.getByText(/—\s·/)).toBeTruthy();
    expect(buscar).toHaveBeenCalledWith('s1');
  });

  it('abrir o anexo assina a URL do bucket documentos e abre em outra aba', async () => {
    buscar.mockResolvedValue([ANEXOS[0]]);
    resolver.mockResolvedValue('https://exemplo/assinada');
    renderizar();
    fireEvent.click(screen.getByTestId('alternar-anexos'));
    fireEvent.click(await screen.findByRole('button', { name: /Abrir/ }));

    await waitFor(() => expect(resolver).toHaveBeenCalledWith('documentos', ANEXOS[0].caminho));
    await waitFor(() => expect(abrirJanela).toHaveBeenCalledWith('https://exemplo/assinada', '_blank', 'noopener,noreferrer'));
  });

  it('solicitacao sem anexo diz que nao ha, em vez de lista em branco', async () => {
    buscar.mockResolvedValue([]);
    renderizar();
    fireEvent.click(screen.getByTestId('alternar-anexos'));
    expect(await screen.findByTestId('anexos-vazio')).toBeTruthy();
  });

  it('falha de leitura nao vira "nenhum anexo": a tela diz que nao conseguiu ler', async () => {
    buscar.mockRejectedValue(new Error('permission denied'));
    renderizar();
    fireEvent.click(screen.getByTestId('alternar-anexos'));

    expect(await screen.findByTestId('anexos-erro')).toBeTruthy();
    expect(screen.queryByTestId('anexos-vazio')).toBeNull();
  });

  it('fechar esconde a lista', async () => {
    buscar.mockResolvedValue(ANEXOS);
    renderizar();
    fireEvent.click(screen.getByTestId('alternar-anexos'));
    expect(await screen.findByText('arte final.pdf')).toBeTruthy();

    fireEvent.click(screen.getByTestId('alternar-anexos'));
    await waitFor(() => expect(screen.queryByText('arte final.pdf')).toBeNull());
  });
});
