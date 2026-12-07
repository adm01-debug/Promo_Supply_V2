import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi } from 'vitest';
import { mensagemDeFalhaAoGravarValor } from '../NovaSolicitacaoModal';

// Auditoria 05/12 item #4, segunda metade: a 20261205120000 fechou o INSERT e
// deixou o UPDATE livre -- e informar o valor na triagem e um UPDATE. A
// 20261207040000 fecha o UPDATE checando o DELTA (o valor antigo ja esta em
// valor_comprometido). Aqui garantimos que a recusa do banco chega ao
// comprador com o motivo, nao como "tente novamente".
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({}), storage: { from: () => ({ upload: () => Promise.resolve({ error: null }) }) } },
}));

describe('mensagemDeFalhaAoGravarValor', () => {
  it('mostra o motivo do saldo quando o gatilho recusa com P0001', () => {
    const erro = new Error('orcamento_insuficiente: Saldo insuficiente no centro de custo Compras. Disponivel: 200');

    expect(mensagemDeFalhaAoGravarValor(erro)).toBe(
      'Saldo insuficiente no centro de custo Compras. Disponivel: 200',
    );
  });

  it('aceita o erro vindo do PostgrestError (objeto, nao Error)', () => {
    const erro = { code: 'P0001', message: 'orcamento_insuficiente: Saldo insuficiente. Disponivel: 0' };

    expect(mensagemDeFalhaAoGravarValor(erro as unknown)).toContain('Saldo insuficiente');
  });

  it('cai no texto genérico para falha que nao e de orcamento', () => {
    expect(mensagemDeFalhaAoGravarValor(new Error('network error'))).toContain('Tente novamente');
    expect(mensagemDeFalhaAoGravarValor(null)).toContain('Tente novamente');
  });
});

describe('a recusa esta ligada na tela', () => {
  const fonte = readFileSync(join(process.cwd(), 'src/components/compras/NovaSolicitacaoModal.tsx'), 'utf8');

  it('salvarValorDaCorrecao usa o helper no catch, em vez do texto fixo', () => {
    const trecho = fonte.slice(fonte.indexOf('const salvarValorDaCorrecao'));
    const corpo = trecho.slice(0, trecho.indexOf('\n  };'));

    expect(corpo).toContain('toast.error(mensagemDeFalhaAoGravarValor(err))');
  });
});
