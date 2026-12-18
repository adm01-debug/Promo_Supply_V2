import { describe, expect, it } from 'vitest';
import {
  TAMANHO_MAXIMO_BYTES,
  aplicacaoDoRequisito,
  caminhoDoDocumento,
  erroDoEnvio,
  erroDoMotivoDeRecusa,
  jaTemDocumento,
  requisitosPendentes,
  sanitizarNomeDoArquivo,
} from '@/pages/qualificacao/documentoQualificacao';

const arquivo = (over: Partial<{ name: string; size: number; type: string }> = {}) => ({
  name: 'certidao.pdf',
  size: 1024,
  type: 'application/pdf',
  ...over,
});

const envio = (over: Record<string, unknown> = {}) => ({
  fornecedorId: 'f1',
  requirementId: 'r1',
  arquivo: arquivo(),
  emissao: '',
  validade: '',
  ...over,
}) as Parameters<typeof erroDoEnvio>[0];

describe('documentoQualificacao - envio e parecer', () => {
  it('o caminho entra sob o prefixo qualificacao, que e o que a policy alcanca', () => {
    expect(caminhoDoDocumento('f1', 'r1', 'certidão fiscal.pdf', 1700000000)).toEqual([
      'qualificacao', 'f1', 'r1', '1700000000-certidao-fiscal.pdf',
    ]);
  });

  it('tira acento e caractere que o storage recusa do nome do arquivo', () => {
    expect(sanitizarNomeDoArquivo('Certidão (nº 3)/2026.pdf')).toBe('Certidao-n-3-2026.pdf');
    expect(sanitizarNomeDoArquivo('???')).toBe('documento');
  });

  it('exige fornecedor, requisito e arquivo', () => {
    expect(erroDoEnvio(envio({ fornecedorId: '' }))).toMatch(/fornecedor/i);
    expect(erroDoEnvio(envio({ requirementId: '' }))).toMatch(/requisito/i);
    expect(erroDoEnvio(envio({ arquivo: null }))).toMatch(/arquivo/i);
    expect(erroDoEnvio(envio())).toBeNull();
  });

  it('barra arquivo vazio e arquivo acima do limite do bucket', () => {
    expect(erroDoEnvio(envio({ arquivo: arquivo({ size: 0 }) }))).toMatch(/vazio/i);
    expect(erroDoEnvio(envio({ arquivo: arquivo({ size: TAMANHO_MAXIMO_BYTES + 1 }) }))).toMatch(/10 MB/);
    expect(erroDoEnvio(envio({ arquivo: arquivo({ size: TAMANHO_MAXIMO_BYTES }) }))).toBeNull();
  });

  it('aceita PDF e imagem, recusa o resto', () => {
    expect(erroDoEnvio(envio({ arquivo: arquivo({ type: 'image/png' }) }))).toBeNull();
    expect(erroDoEnvio(envio({ arquivo: arquivo({ type: 'application/x-msdownload' }) }))).toMatch(/Formato/);
    // navegador que nao sabe o mime manda string vazia: nao e motivo para barrar
    expect(erroDoEnvio(envio({ arquivo: arquivo({ type: '' }) }))).toBeNull();
  });

  it('validade anterior a emissao e erro', () => {
    expect(erroDoEnvio(envio({ emissao: '2026-05-01', validade: '2026-04-30' }))).toMatch(/validade/i);
    expect(erroDoEnvio(envio({ emissao: '2026-05-01', validade: '2026-05-01' }))).toBeNull();
    // so uma das duas datas preenchida nao tem o que comparar
    expect(erroDoEnvio(envio({ validade: '2026-04-30' }))).toBeNull();
  });

  it('a recusa exige motivo com tamanho util', () => {
    expect(erroDoMotivoDeRecusa('')).toMatch(/10 caracteres/);
    expect(erroDoMotivoDeRecusa('   curto  ')).toMatch(/10 caracteres/);
    expect(erroDoMotivoDeRecusa('Certidao vencida desde marco')).toBeNull();
    expect(erroDoMotivoDeRecusa('x'.repeat(501))).toMatch(/500/);
  });

  const requisitos = [
    { id: 'r1', name: 'Certidão Federal', is_mandatory: true },
    { id: 'r2', name: 'ISO 9001', is_mandatory: true },
    { id: 'r3', name: 'Carta de referência', is_mandatory: false },
  ];

  it('lista so o requisito obrigatorio sem documento do fornecedor escolhido', () => {
    const docs = [
      { fornecedor_id: 'f1', requirement_id: 'r1', status: 'approved' },
      { fornecedor_id: 'f2', requirement_id: 'r2', status: 'approved' },
    ];
    expect(requisitosPendentes(requisitos, docs, 'f1').map(r => r.id)).toEqual(['r2']);
    expect(requisitosPendentes(requisitos, docs, 'f2').map(r => r.id)).toEqual(['r1']);
    expect(requisitosPendentes(requisitos, docs, '')).toEqual([]);
  });

  it('documento recusado conta como requisito ainda pendente', () => {
    const docs = [{ fornecedor_id: 'f1', requirement_id: 'r1', status: 'rejected' }];
    expect(requisitosPendentes(requisitos, docs, 'f1').map(r => r.id)).toEqual(['r1', 'r2']);
  });

  it('avisa do par duplicado antes do 23505 da UNIQUE', () => {
    const docs = [{ fornecedor_id: 'f1', requirement_id: 'r1', status: 'rejected' }];
    expect(jaTemDocumento(docs, 'f1', 'r1')).toBe(true);
    expect(jaTemDocumento(docs, 'f1', 'r2')).toBe(false);
    expect(jaTemDocumento(docs, 'f2', 'r1')).toBe(false);
  });
});

/**
 * `calculate_supplier_qualification_score` soma o peso do requisito so quando
 * `v_supplier_type = ANY(applies_to_types)`. Ate 17/12/2026 o DEFAULT da coluna
 * trazia 'fabricante' e 'distribuidor' — que `fornecedores_tipo_check` nao
 * aceita — e nao trazia 'local', que e o DISTRIBUIDOR na tela. Resultado: o
 * distribuidor nunca somava peso nenhum e nunca se qualificava.
 */
describe('aplicacaoDoRequisito', () => {
  it('traduz os tres tipos reais para o rotulo da tela de fornecedores', () => {
    const r = aplicacaoDoRequisito(['nacional', 'internacional', 'local']);
    expect(r.rotulos).toEqual(['Fabricante', 'Importadora', 'Distribuidora']);
    expect(r.desconhecidos).toEqual([]);
    expect(r.valeParaAlguem).toBe(true);
  });

  it('separa o tipo que nao existe em fornecedores_tipo_check', () => {
    const r = aplicacaoDoRequisito(['nacional', 'fabricante', 'distribuidor']);
    expect(r.rotulos).toEqual(['Fabricante']);
    expect(r.desconhecidos).toEqual(['fabricante', 'distribuidor']);
    expect(r.valeParaAlguem).toBe(true);
  });

  it('so tipo inexistente = nao vale para ninguem', () => {
    const r = aplicacaoDoRequisito(['fabricante', 'distribuidor']);
    expect(r.rotulos).toEqual([]);
    expect(r.valeParaAlguem).toBe(false);
  });

  it('NULL, vazio e string em branco nao valem para ninguem', () => {
    expect(aplicacaoDoRequisito(null).valeParaAlguem).toBe(false);
    expect(aplicacaoDoRequisito(undefined).valeParaAlguem).toBe(false);
    expect(aplicacaoDoRequisito([]).valeParaAlguem).toBe(false);
    expect(aplicacaoDoRequisito(['  ']).valeParaAlguem).toBe(false);
  });

  it('os rotulos saem na ordem em que o banco gravou, sem inventar tipo', () => {
    expect(aplicacaoDoRequisito(['local', 'nacional']).rotulos).toEqual(['Distribuidora', 'Fabricante']);
  });
});
