import { describe, it, expect } from 'vitest';
import { devolucaoAceitaRastreio, validarRastreioDevolucao } from '../devolucaoRastreio';

const vazio = { nf_devolucao: '', transportadora: '', codigo_rastreamento: '' };

describe('validarRastreioDevolucao', () => {
  it('campos vazios viram null e nao geram erro (todos opcionais)', () => {
    const { valores, erros } = validarRastreioDevolucao({ nf_devolucao: '  ', transportadora: '', codigo_rastreamento: ' ' });
    expect(erros).toEqual({});
    expect(valores).toEqual({ nf_devolucao: null, transportadora: null, codigo_rastreamento: null });
  });

  it('normaliza: trim na NF, espacos da transportadora e rastreio em maiuscula sem espaco', () => {
    const { valores, erros } = validarRastreioDevolucao({
      nf_devolucao: ' 123456/1 ',
      transportadora: '  Jadlog   Express ',
      codigo_rastreamento: 'aa 123456789 br',
    });
    expect(erros).toEqual({});
    expect(valores).toEqual({ nf_devolucao: '123456/1', transportadora: 'Jadlog Express', codigo_rastreamento: 'AA123456789BR' });
  });

  it('rejeita NF com caractere invalido ou acima de 30 caracteres', () => {
    expect(validarRastreioDevolucao({ ...vazio, nf_devolucao: '12 34;' }).erros.nf_devolucao).toBeDefined();
    expect(validarRastreioDevolucao({ ...vazio, nf_devolucao: '1'.repeat(31) }).erros.nf_devolucao).toBeDefined();
    expect(validarRastreioDevolucao({ ...vazio, nf_devolucao: '1'.repeat(30) }).erros.nf_devolucao).toBeUndefined();
  });

  it('rejeita rastreio curto demais ou com simbolo', () => {
    expect(validarRastreioDevolucao({ ...vazio, codigo_rastreamento: 'AB12' }).erros.codigo_rastreamento).toBeDefined();
    expect(validarRastreioDevolucao({ ...vazio, codigo_rastreamento: 'AB12#456' }).erros.codigo_rastreamento).toBeDefined();
    expect(validarRastreioDevolucao({ ...vazio, codigo_rastreamento: 'AB123' }).erros.codigo_rastreamento).toBeUndefined();
  });

  it('rejeita transportadora acima de 80 caracteres', () => {
    expect(validarRastreioDevolucao({ ...vazio, transportadora: 'x'.repeat(81) }).erros.transportadora).toBeDefined();
    expect(validarRastreioDevolucao({ ...vazio, transportadora: 'x'.repeat(80) }).erros.transportadora).toBeUndefined();
  });
});

describe('devolucaoAceitaRastreio', () => {
  it('so aceita edicao do envio de aprovada ate recebida_fornecedor', () => {
    for (const s of ['aprovada', 'em_transito', 'recebida_fornecedor']) expect(devolucaoAceitaRastreio(s)).toBe(true);
    for (const s of ['rascunho', 'solicitada', 'rejeitada', 'cancelada', 'concluida']) expect(devolucaoAceitaRastreio(s)).toBe(false);
  });
});
