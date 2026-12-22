import { beforeEach, describe, expect, it, vi } from 'vitest';

// O anexo da solicitacao so existe no storage (nenhuma tabela registra), e a
// listagem vem da RPC `solicitacao_anexos`. Aqui a chamada e as funcoes de
// apresentacao sao exercitadas sem tocar no Supabase.
const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({ supabase: { rpc: (...a: unknown[]) => rpc(...a) } }));

import {
  buscarAnexosDaSolicitacao, envioLegivel, nomeLegivelDoAnexo, resumoDosAnexos, tamanhoLegivel,
} from '../anexos';

describe('buscarAnexosDaSolicitacao', () => {
  beforeEach(() => rpc.mockReset());

  it('chama a RPC com o id da solicitacao', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    await buscarAnexosDaSolicitacao('dddddddd-dddd-dddd-dddd-dddddddddddd');
    expect(rpc).toHaveBeenCalledWith('solicitacao_anexos', {
      p_solicitacao_id: 'dddddddd-dddd-dddd-dddd-dddddddddddd',
    });
  });

  it('devolve as linhas da RPC', async () => {
    rpc.mockResolvedValue({
      data: [{ caminho: 'a/b/solicitacoes/c/1700000000-arte.pdf', nome: '1700000000-arte.pdf', tamanho_bytes: 2048, enviado_em: '2026-12-17T00:00:00Z' }],
      error: null,
    });
    const anexos = await buscarAnexosDaSolicitacao('c');
    expect(anexos).toHaveLength(1);
    expect(anexos[0].nome).toBe('1700000000-arte.pdf');
  });

  it('erro da RPC vira excecao, nao lista vazia', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'permission denied' } });
    await expect(buscarAnexosDaSolicitacao('c')).rejects.toThrow('permission denied');
  });

  it('data nula com erro nulo vira lista vazia', async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(buscarAnexosDaSolicitacao('c')).resolves.toEqual([]);
  });
});

describe('nomeLegivelDoAnexo', () => {
  it('tira o carimbo de Date.now() que o upload prefixa', () => {
    expect(nomeLegivelDoAnexo('1700000000-arte final.pdf')).toBe('arte final.pdf');
    expect(nomeLegivelDoAnexo('1763512345678-brief.docx')).toBe('brief.docx');
  });

  it('nome sem carimbo fica como esta', () => {
    expect(nomeLegivelDoAnexo('arte.pdf')).toBe('arte.pdf');
    expect(nomeLegivelDoAnexo('2024-orcamento.pdf')).toBe('2024-orcamento.pdf');
  });
});

describe('tamanhoLegivel', () => {
  it('converte bytes para unidade legivel', () => {
    expect(tamanhoLegivel(512)).toBe('512 B');
    expect(tamanhoLegivel(2048)).toBe('2.0 KB');
    expect(tamanhoLegivel(1024 * 1024 * 3)).toBe('3.0 MB');
    expect(tamanhoLegivel(1024 * 1024 * 20)).toBe('20 MB');
  });

  it('metadado ausente vira traco, nao "NaN"', () => {
    expect(tamanhoLegivel(null)).toBe('—');
    expect(tamanhoLegivel(undefined)).toBe('—');
    expect(tamanhoLegivel(Number.NaN)).toBe('—');
    expect(tamanhoLegivel(-1)).toBe('—');
  });
});

describe('envioLegivel', () => {
  it('formata a data em pt-BR', () => {
    expect(envioLegivel('2026-12-17T10:00:00Z')).toMatch(/^\d{2}\/\d{2}\/2026$/);
  });

  it('valor invalido vira traco, nao "Invalid Date"', () => {
    expect(envioLegivel(null)).toBe('—');
    expect(envioLegivel('')).toBe('—');
    expect(envioLegivel('nao e data')).toBe('—');
  });
});

describe('resumoDosAnexos', () => {
  it('concorda em numero', () => {
    expect(resumoDosAnexos(0)).toBe('Nenhum anexo');
    expect(resumoDosAnexos(1)).toBe('1 anexo');
    expect(resumoDosAnexos(3)).toBe('3 anexos');
  });
});
