import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  validarRFx,
  criarRFxComCompensacao,
  somaPesos,
  temEmail,
  type EtapaRFx,
  type FornecedorConvidavel,
} from '../RFxCreate';

/**
 * Pacote P3 do wizard de sourcing (`src/pages/sourcing/RFxCreate.tsx`):
 *
 * - J11-08: o convite gravava `email_contato: s.email || 'contato@fornecedor.com'`
 *   em `sourcing_invitations` (coluna NOT NULL), inventando endereco.
 * - J11-04: quatro INSERTs sequenciais sem transacao deixavam o evento em
 *   `status: 'published'` orfao quando lotes/criterios/convites falhavam.
 * - J11-05: depois da falha parcial o botao reabilitava e um novo clique criava
 *   um segundo evento.
 * - J11-06: `handleCreate` nao validava a soma dos pesos (so o badge era vermelho).
 * - J11-07: `closes_at` no passado criava evento publicado ja encerrado.
 */

// O modulo da tela importa o client do Supabase, que exige VITE_SUPABASE_URL.
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: () => ({}), rpc: () => Promise.resolve({ data: null, error: null }) },
}));

const AGORA = new Date('2026-12-02T10:00:00-03:00');

const fornecedor = (over: Partial<FornecedorConvidavel> = {}): FornecedorConvidavel => ({
  id: 'f1',
  razao_social: 'Brindes Alfa LTDA',
  nome_fantasia: 'Alfa',
  email: 'compras@alfa.com.br',
  ...over,
});

const base = {
  title: 'Aquisição de canetas 2027',
  closes_at: '2026-12-20T18:00',
  criteria: [{ weight: 60 }, { weight: 40 }],
  invitations: [] as string[],
};

describe('validarRFx', () => {
  it('aceita o lançamento completo e válido', () => {
    expect(validarRFx(base, [fornecedor()], AGORA)).toBeNull();
  });

  it('cobra título e data de fechamento', () => {
    expect(validarRFx({ ...base, title: '   ' }, [], AGORA)).toMatch(/título e a data/);
    expect(validarRFx({ ...base, closes_at: '' }, [], AGORA)).toMatch(/título e a data/);
  });

  // J11-07
  it('recusa data de fechamento no passado', () => {
    const erro = validarRFx({ ...base, closes_at: '2026-11-30T18:00' }, [], AGORA);
    expect(erro).toMatch(/futuro/);
  });

  it('recusa data de fechamento igual ao instante atual', () => {
    const erro = validarRFx({ ...base, closes_at: '2026-12-02T10:00' }, [], AGORA);
    expect(erro).toMatch(/futuro/);
  });

  it('recusa data de fechamento inválida', () => {
    expect(validarRFx({ ...base, closes_at: 'nao-e-data' }, [], AGORA)).toMatch(/data válida/);
  });

  // J11-06
  it('recusa pesos que não somam 100 e diz a soma atual', () => {
    const erro = validarRFx({ ...base, criteria: [{ weight: 20 }, { weight: 20 }] }, [], AGORA);
    expect(erro).toContain('100%');
    expect(erro).toContain('40%');
  });

  it('recusa pesos somando zero', () => {
    const erro = validarRFx({ ...base, criteria: [{ weight: 0 }] }, [], AGORA);
    expect(erro).toContain('0%');
  });

  it('não cobra soma quando não há critério', () => {
    expect(validarRFx({ ...base, criteria: [] }, [], AGORA)).toBeNull();
  });

  // J11-08
  it('bloqueia convite de fornecedor sem e-mail e nomeia quem está sem', () => {
    const semEmail = fornecedor({ id: 'f2', razao_social: 'Beta Promocionais', email: null });
    const erro = validarRFx(
      { ...base, invitations: ['f1', 'f2'] },
      [fornecedor(), semEmail],
      AGORA,
    );
    expect(erro).toContain('Beta Promocionais');
    expect(erro).not.toContain('Brindes Alfa');
  });

  it('trata e-mail só com espaços como ausente', () => {
    const erro = validarRFx(
      { ...base, invitations: ['f1'] },
      [fornecedor({ email: '   ' })],
      AGORA,
    );
    expect(erro).toContain('Brindes Alfa');
  });

  it('usa o nome fantasia quando não há razão social', () => {
    const erro = validarRFx(
      { ...base, invitations: ['f9'] },
      [fornecedor({ id: 'f9', razao_social: null, nome_fantasia: 'Gama', email: null })],
      AGORA,
    );
    expect(erro).toContain('Gama');
  });

  it('bloqueia quando o selecionado saiu da lista carregada (convite seria perdido em silêncio)', () => {
    const erro = validarRFx({ ...base, invitations: ['f1', 'sumiu'] }, [fornecedor()], AGORA);
    expect(erro).toMatch(/não estão mais na lista/);
  });
});

describe('somaPesos / temEmail', () => {
  it('soma pesos ignorando valores não finitos', () => {
    expect(somaPesos([{ weight: 60 }, { weight: Number.NaN }, { weight: 40 }])).toBe(100);
  });

  it('temEmail exige conteúdo', () => {
    expect(temEmail({ email: null })).toBe(false);
    expect(temEmail({ email: ' ' })).toBe(false);
    expect(temEmail({ email: 'a@b.com' })).toBe(true);
  });
});

const evento = { id: 'ev-1', numero: 'SRC-0042' };

describe('criarRFxComCompensacao', () => {
  it('executa as etapas na ordem e devolve o id do evento', async () => {
    const ordem: string[] = [];
    const etapas: EtapaRFx[] = [
      { nome: 'os lotes', executar: async () => { ordem.push('lotes'); } },
      { nome: 'os critérios', executar: async () => { ordem.push('criterios'); } },
    ];
    const apagar = vi.fn(async () => ({ apagado: true }));

    const r = await criarRFxComCompensacao(async () => evento, etapas, apagar);

    expect(r).toEqual({ ok: true, eventId: 'ev-1' });
    expect(ordem).toEqual(['lotes', 'criterios']);
    expect(apagar).not.toHaveBeenCalled();
  });

  it('avisa quando o evento nem foi criado', async () => {
    const apagar = vi.fn(async () => ({ apagado: true }));
    const r = await criarRFxComCompensacao(async () => null, [], apagar);
    expect(r.ok).toBe(false);
    expect(apagar).not.toHaveBeenCalled();
  });

  // J11-04
  it('apaga o evento quando uma etapa posterior falha e não deixa órfão', async () => {
    const terceira = vi.fn(async () => {});
    const etapas: EtapaRFx[] = [
      { nome: 'os lotes', executar: async () => {} },
      { nome: 'os critérios', executar: async () => { throw new Error('peso inválido'); } },
      { nome: 'os convites', executar: terceira },
    ];
    const apagar = vi.fn(async () => ({ apagado: true }));

    const r = await criarRFxComCompensacao(async () => evento, etapas, apagar);

    expect(r.ok).toBe(false);
    if (r.ok) throw new Error('deveria falhar');
    expect(apagar).toHaveBeenCalledWith('ev-1');
    expect(terceira).not.toHaveBeenCalled();
    expect(r.mensagem).toContain('os critérios');
    expect(r.mensagem).toContain('peso inválido');
    expect(r.mensagem).toMatch(/Nada foi criado/);
    expect(r.orfao).toBeUndefined();
  });

  // J11-05
  it('devolve o órfão com o número do evento quando a limpeza falha', async () => {
    const etapas: EtapaRFx[] = [
      { nome: 'os convites', executar: async () => { throw new Error('email_contato nulo'); } },
    ];
    const apagar = vi.fn(async () => ({ apagado: false, motivo: 'sem permissão para remover o evento' }));

    const r = await criarRFxComCompensacao(async () => evento, etapas, apagar);

    expect(r.ok).toBe(false);
    if (r.ok) throw new Error('deveria falhar');
    expect(r.orfao).toEqual({ id: 'ev-1', numero: 'SRC-0042' });
    expect(r.mensagem).toContain('SRC-0042');
    expect(r.mensagem).toContain('sem permissão para remover o evento');
  });

  it('trata exceção da própria limpeza como evento órfão', async () => {
    const etapas: EtapaRFx[] = [
      { nome: 'os lotes', executar: async () => { throw new Error('falhou') } },
    ];
    const apagar = vi.fn(async () => { throw new Error('rede caiu'); });

    const r = await criarRFxComCompensacao(async () => evento, etapas, apagar);

    expect(r.ok).toBe(false);
    if (r.ok) throw new Error('deveria falhar');
    expect(r.orfao).toEqual({ id: 'ev-1', numero: 'SRC-0042' });
    expect(r.mensagem).toContain('rede caiu');
  });
});

describe('RFxCreate.tsx (fonte)', () => {
  const fonte = readFileSync(resolve(__dirname, '../RFxCreate.tsx'), 'utf-8');

  // J11-08: o endereco inventado nao pode voltar.
  it('não contém e-mail de fornecedor cravado no código', () => {
    expect(fonte).not.toContain('contato@fornecedor.com');
  });

  // J11-05: o botao tem de ficar travado durante as quatro gravacoes, nao so
  // durante o primeiro INSERT (`createEvent.isPending`).
  it('trava o botão de lançar durante todo o envio e quando há evento órfão', () => {
    expect(fonte).toContain('disabled={enviando || createEvent.isPending || !!orfao}');
  });
});
